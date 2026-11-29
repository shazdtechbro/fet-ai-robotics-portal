import { q } from "../db.js";
import { frontendUrl, sendMail } from "../mail.js";
import { normaliseCheckins, pickMessage, renderCheckin, type CheckinSettings } from "../checkin-email.js";
import type { CohortRow, UserRow } from "../views.js";
import { cohortContext } from "./context.js";
import { runWeeklyDigest } from "./weekly.js";

export async function checkinSettings(): Promise<CheckinSettings> {
  const r = await q<{ value: Partial<CheckinSettings> }>("select value from settings where key = 'checkins'");
  return normaliseCheckins(r.rows[0]?.value);
}

/**
 * Personal check-ins from the Bloc Head for active cohorts. Each student gets the message written for their
 * situation (not started, behind, on track, caught up) with their own name, progress, rank, distance to the next
 * place and next step. Scheduled runs send on every Nth day of a cohort (N = intervalDays), never on Mondays
 * (weekly email day), at most once per cohort per day. `force` (admin "Send now") sends immediately.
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
    const ctx = await cohortContext(c.id, s);
    if (!ctx.weeksPublished) { results.push({ cohort: c.name, sent: 0, failed: 0, skipped: "no weeks published yet" }); continue; }
    const [students, count] = await Promise.all([
      q<UserRow>("select * from users where role = 'student' and cohort_id = $1", [c.id]),
      q<{ n: number }>("select count(*)::int as n from emails where kind = 'checkin' and cohort_id = $1", [c.id]),
    ]);
    const turn = count.rows[0].n; // rotate messages within each group so they never feel repetitive

    const failed: { email: string; error: string }[] = [];
    const byAudience: Record<string, number> = {};
    const recipients: string[] = [];
    let sent = 0;
    for (let i = 0; i < students.rows.length; i += 3) {
      await Promise.all(students.rows.slice(i, i + 3).map(async (u) => {
        const sc = ctx.for(u);
        const mail = renderCheckin(pickMessage(s, sc.state.audience, turn), sc.vars);
        const caughtUp = sc.state.audience === "caught_up";
        try {
          await sendMail(u.email, mail.subject, mail.text, { label: caughtUp ? "See the leaderboard" : "Continue where I left off", url: frontendUrl(caughtUp ? "/app/leaderboard" : "/app") });
          sent++; recipients.push(u.id); byAudience[sc.state.audience] = (byAudience[sc.state.audience] ?? 0) + 1;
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
