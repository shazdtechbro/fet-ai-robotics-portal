import { q } from "../db.js";
import { studentState } from "../checkin-email.js";
import { personalVars, rankInfo, type RankInfo } from "../personalize.js";
import { firstName } from "../util.js";
import { XP_SQL } from "../routes/student.js";
import type { WeekContent } from "../types.js";
import type { UserRow } from "../views.js";

export type StudentContext = {
  state: ReturnType<typeof studentState>;
  rank: RankInfo;
  vars: Record<string, string | number>;
};

/** Loads one cohort's data once, then personalises for any student in it. */
export async function cohortContext(cohortId: string | null, sender: { senderName: string; senderTitle: string }) {
  const cohort = cohortId
    ? (await q<{ name: string; week_now: number | null }>(
        `select name, case when start_date is not null and start_date <= current_date and current_date < start_date + weeks * 7
                then (floor((current_date - start_date) / 7) + 1)::int end as week_now from cohorts where id = $1`, [cohortId])).rows[0]
    : undefined;
  const [weeks, prog, subs, board] = cohortId
    ? await Promise.all([
        q<{ week: number; content: WeekContent }>("select week, content from weeks where cohort_id = $1 and published order by week", [cohortId]),
        q<{ user_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }>("select user_id, week, readings_done, videos_done, assessment_score from progress where cohort_id = $1", [cohortId]),
        q<{ user_id: string; week: number }>("select user_id, week from submissions where cohort_id = $1", [cohortId]),
        q<{ id: string; xp: number }>(XP_SQL, [cohortId]),
      ])
    : ([{ rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }] as unknown as [{ rows: { week: number; content: WeekContent }[] }, { rows: { user_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }[] }, { rows: { user_id: string; week: number }[] }, { rows: { id: string; xp: number }[] }]);
  const weekList = weeks.rows.map((w) => ({ ...w.content, week: w.week }));
  const weekNow = cohort?.week_now ?? null;
  const current = weeks.rows.find((w) => w.week === weekNow)?.content ?? weeks.rows.at(-1)?.content;

  return {
    cohortName: cohort?.name ?? "the bloc",
    weekNow,
    current,
    weeksPublished: weeks.rows.length,
    for(u: UserRow): StudentContext {
      const mine = prog.rows.filter((p) => p.user_id === u.id).map((p) => ({ week: p.week, readingsDone: p.readings_done, videosDone: p.videos_done, assessmentScore: p.assessment_score }));
      const state = studentState(weekList, mine, subs.rows.filter((x) => x.user_id === u.id).map((x) => x.week), weekNow);
      const rank = rankInfo(board.rows, u.id);
      const vars = personalVars({
        firstName: firstName(u.name), name: u.name, department: u.department, cohort: cohort?.name ?? "the bloc",
        week: weekNow, weekTitle: current?.title, dueDate: current?.assignment?.dueDate,
        progress: state.progress, stepsLeft: state.stepsLeft, nextStep: state.nextStep, rank,
        senderName: sender.senderName, senderTitle: sender.senderTitle,
      });
      return { state, rank, vars };
    },
  };
}
