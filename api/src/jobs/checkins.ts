import { q } from "../db.js";
import { frontendUrl, sendMail } from "../mail.js";
import { normaliseCheckins, pickMessage, renderCheckin, studentState, type CheckinSettings } from "../checkin-email.js";
import { firstName } from "../util.js";
import type { WeekContent } from "../types.js";
import type { CohortRow, UserRow } from "../views.js";
import { XP_SQL } from "../routes/student.js";
import { runWeeklyDigest } from "./weekly.js";

export async function checkinSettings(): Promise<CheckinSettings> {
  const r = await q<{ value: Partial<CheckinSettings> }>("select value from settings where key = 'checkins'");
  return normaliseCheckins(r.rows[0]?.value);
}

/**
 * Personal check-ins from the Bloc Head for active cohorts. Each student gets the message written for their
 * situation (not started, behind, on track, caught up) with their own progress, rank, XP and next step.
 * Scheduled runs send on every Nth day of a cohort (N = intervalDays), never on Mondays (weekly email day),
 * at most once per cohort per day. `force` (admin "Send now") sends immediately.
 */
export async function runCheckins(opts: { cohortId?: string; force?: boolean; sentBy?: string } = {}) {
  const s = await checkinSettings();
  if (!opts.force && !s.enabled) return { skipped: "check-ins are switched off", results: [] };
  if (!s.messages.length) return { skipped: "no check-in messages saved", results: [] };

  const cohorts = (await q<CohortRow & { days_in: number; week_now: number }>(
    `select *, (current_date - start_date)::int as days_in, (floor((current_date - start_date) / 7) + 1)::int as week_now from cohorts
     where not archived and start_date is not null and start_date <= current_date and current_date < start_date + weeks * 7
     ${opts.cohortId ? "and id = $1" : ""}`,
    opts.cohortId ? [opts.cohortId] : [],
  )).rows;

  const results: { cohort: string; sent: number; failed: number; byAudience?: Record<string, number>; skipped?: string }[] = [];
  for (const c of cohorts) {
    if (!opts.force) {
      if (c.days_in === 0 || c.days_in % Math.max(1, s.intervalDays) !== 0) { results.push({ cohort: c.name, sent: 0, failed: 0, skipped: "not a check-in day" }); continue; }
      const already = await q("select 1 from emails where kind = 'checkin' and cohort_id = $1 and sent_on = current_date", [c.id]);
      if (already.rowCount) { results.push({ cohort: c.name, sent: 0, failed: 0, skipped: "already sent today" }); continue; }
    }
    const [students, weeks, prog, subs, count, board] = await Promise.all([
      q<UserRow>("select * from users where role = 'student' and cohort_id = $1", [c.id]),
      q<{ week: number; content: WeekContent }>("select week, content from weeks where cohort_id = $1 and published order by week", [c.id]),
      q<{ user_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }>("select user_id, week, readings_done, videos_done, assessment_score from progress where cohort_id = $1", [c.id]),
      q<{ user_id: string; week: number }>("select user_id, week from submissions where cohort_id = $1", [c.id]),
      q<{ n: number }>("select count(*)::int as n from emails where kind = 'checkin' and cohort_id = $1", [c.id]),
      q<{ id: string; xp: number }>(XP_SQL, [c.id]),
    ]);
    if (!weeks.rows.length) { results.push({ cohort: c.name, sent: 0, failed: 0, skipped: "no weeks published yet" }); continue; }
    const turn = count.rows[0].n; // rotate messages within each group so they never feel repetitive
    const current = weeks.rows.find((w) => w.week === c.week_now)?.content ?? weeks.rows.at(-1)!.content;
    const weekList = weeks.rows.map((w) => ({ ...w.content, week: w.week }));
    const ranked = [...board.rows].sort((a, b) => b.xp - a.xp);

    const failed: { email: string; error: string }[] = [];
    const byAudience: Record<string, number> = {};
    const recipients: string[] = [];
    let sent = 0;
    for (let i = 0; i < students.rows.length; i += 3) {
      await Promise.all(students.rows.slice(i, i + 3).map(async (u) => {
        const mine = prog.rows.filter((p) => p.user_id === u.id).map((p) => ({ week: p.week, readingsDone: p.readings_done, videosDone: p.videos_done, assessmentScore: p.assessment_score }));
        const st = studentState(weekList, mine, subs.rows.filter((x) => x.user_id === u.id).map((x) => x.week), c.week_now);
        const idx = ranked.findIndex((r) => r.id === u.id);
        const msg = pickMessage(s, st.audience, turn);
        const mail = renderCheckin(msg, s, {
          firstName: firstName(u.name), cohort: c.name, week: c.week_now, weekTitle: current.title, dueDate: current.assignment?.dueDate,
          progress: st.progress, nextStep: st.nextStep, stepsLeft: st.stepsLeft, rank: idx >= 0 ? idx + 1 : null, cohortSize: ranked.length, xp: idx >= 0 ? ranked[idx].xp : 0,
        });
        try {
          await sendMail(u.email, mail.subject, mail.text, { label: st.audience === "caught_up" ? "See the leaderboard" : "Continue where I left off", url: frontendUrl(st.audience === "caught_up" ? "/app/leaderboard" : "/app") });
          sent++; recipients.push(u.id); byAudience[st.audience] = (byAudience[st.audience] ?? 0) + 1;
        } catch (e) { failed.push({ email: u.email, error: (e as Error).message.slice(0, 200) }); }
      }));
    }
    await q(
      "insert into emails (subject, body, recipients, sent, failed, sent_by, cohort_id, kind, week, sent_on) values ($1, $2, $3, $4, $5, $6, $7, 'checkin', $8, current_date)",
      [`Check-in (${Object.entries(byAudience).map(([k, n]) => `${n} ${k.replace("_", " ")}`).join(", ") || "no recipients"})`, "(personalised per student)", recipients, sent, JSON.stringify(failed), opts.sentBy ?? null, c.id, c.week_now],
    );
    results.push({ cohort: c.name, sent, failed: failed.length, byAudience });
  }
  return { results };
}

/** One daily schedule drives everything: Mondays send the weekly email, other days the check-ins. */
export async function runDaily() {
  const weekday = new Date().toLocaleDateString("en-GB", { weekday: "long", timeZone: "Africa/Lagos" });
  return weekday === "Monday" ? { job: "weekly", ...(await runWeeklyDigest()) } : { job: "checkins", ...(await runCheckins()) };
}
