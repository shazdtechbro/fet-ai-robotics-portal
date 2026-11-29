import { q } from "../db.js";
import { frontendUrl, sendMail } from "../mail.js";
import { weeklyEmail } from "../weekly-email.js";
import { firstName } from "../util.js";
import type { Trivia, WeekContent } from "../types.js";
import type { CohortRow, UserRow } from "../views.js";
import { rankInfo, rankLine } from "../personalize.js";
import { XP_SQL } from "../routes/student.js";

type Prog = { user_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null };

function stepsFor(w: WeekContent, p: Prog | undefined, submitted: boolean) {
  const steps = [
    ...w.readings.map((_, i) => p?.readings_done.includes(i) ?? false),
    ...w.videos.map((_, i) => p?.videos_done.includes(i) ?? false),
    ...(w.assessment.length ? [(p?.assessment_score ?? -1) >= 50] : []),
    ...(w.assignment ? [submitted] : []),
  ];
  return { done: steps.filter(Boolean).length, total: steps.length };
}

export async function weeklyEnabled() {
  const r = await q<{ value: { enabled: boolean } }>("select value from settings where key = 'weekly_emails'");
  return r.rows[0]?.value.enabled ?? true;
}

/**
 * Sends each student in an active cohort their weekly email.
 * Scheduled runs skip a cohort+week already sent; `force` (admin "Send now") sends again.
 */
export async function runWeeklyDigest(opts: { cohortId?: string; force?: boolean; sentBy?: string } = {}) {
  if (!opts.force && !(await weeklyEnabled())) return { skipped: "weekly emails are switched off", results: [] };
  const cohorts = (await q<CohortRow & { week_now: number }>(
    `select *, (floor((current_date - start_date) / 7) + 1)::int as week_now from cohorts
     where not archived and start_date is not null and start_date <= current_date and current_date < start_date + weeks * 7
     ${opts.cohortId ? "and id = $1" : ""}`,
    opts.cohortId ? [opts.cohortId] : [],
  )).rows;

  const results: { cohort: string; week: number; sent: number; failed: number; skipped?: string }[] = [];
  for (const c of cohorts) {
    const week = c.week_now;
    if (!opts.force) {
      const already = await q("select 1 from emails where kind = 'weekly' and cohort_id = $1 and week = $2", [c.id, week]);
      if (already.rowCount) { results.push({ cohort: c.name, week, sent: 0, failed: 0, skipped: "already sent" }); continue; }
    }
    const [students, weeks, trivia, prog, subs, board] = await Promise.all([
      q<UserRow>("select * from users where role = 'student' and cohort_id = $1", [c.id]),
      q<{ week: number; content: WeekContent }>("select week, content from weeks where cohort_id = $1 and published", [c.id]),
      q<{ data: Trivia }>("select data from trivia where cohort_id = $1 and week = $2", [c.id, week]),
      q<Prog>("select user_id, week, readings_done, videos_done, assessment_score from progress where cohort_id = $1", [c.id]),
      q<{ user_id: string; week: number }>("select user_id, week from submissions where cohort_id = $1", [c.id]),
      q<{ id: string; xp: number }>(XP_SQL, [c.id]),
    ]);
    const current = weeks.rows.find((w) => w.week === week)?.content ?? null;
    const failed: { email: string; error: string }[] = [];
    let sent = 0;
    for (let i = 0; i < students.rows.length; i += 3) {
      await Promise.all(students.rows.slice(i, i + 3).map(async (u) => {
        let done = 0, total = 0, weeksDone = 0, stepsLeftLastWeek = 0;
        for (const w of weeks.rows) {
          const s = stepsFor(w.content, prog.rows.find((p) => p.user_id === u.id && p.week === w.week), subs.rows.some((x) => x.user_id === u.id && x.week === w.week));
          done += s.done; total += s.total;
          if (s.total && s.done === s.total) weeksDone++;
          if (w.week === week - 1) stepsLeftLastWeek = s.total - s.done;
        }
        const mail = weeklyEmail({
          firstName: firstName(u.name), cohortName: c.name, week, content: current, trivia: trivia.rows[0]?.data ?? null,
          weeksDone, weeksReleased: weeks.rows.length, progressPct: total ? Math.round((done / total) * 100) : 0, stepsLeftLastWeek,
          rankLine: rankLine(rankInfo(board.rows, u.id), c.name),
        });
        try { await sendMail(u.email, mail.subject, mail.text, { label: mail.cta.label, url: frontendUrl(mail.cta.path) }); sent++; }
        catch (e) { failed.push({ email: u.email, error: (e as Error).message.slice(0, 200) }); }
      }));
    }
    const subject = current ? `Week ${week}: ${current.title}` : `Week ${week} of ${c.name}`;
    await q(
      "insert into emails (subject, body, recipients, sent, failed, sent_by, cohort_id, kind, week) values ($1, $2, $3, $4, $5, $6, $7, 'weekly', $8)",
      [subject, "(weekly email, personalised per student)", students.rows.map((s) => s.id), sent, JSON.stringify(failed), opts.sentBy ?? null, c.id, week],
    );
    results.push({ cohort: c.name, week, sent, failed: failed.length });
  }
  return { results };
}
