import { Hono } from "hono";
import { z } from "zod";
import { q, tx } from "../db.js";
import { requireUser, type Env } from "../auth.js";
import { bad, parse, shuffle } from "../util.js";
import { attemptView, cohortView, oppView, publicUser, studentWeek, subView, userView, type AttemptRow, type CohortRow, type UserRow } from "../views.js";
import type { CertificateSettings, Trivia, WeekContent } from "../types.js";

export const DEFAULT_CERTIFICATE: CertificateSettings = {
  heading: "Certificate of Completion",
  programme: "AI & Robotics Bloc Learning Programme",
  body: "This certifies that {{name}} has successfully completed the eight-week {{programme}}, covering AI foundations, how AI systems work, robotics and sensors, and a practical build project.",
  cohort: "",
  issuer: "Forum for Emerging Technology, University of Lagos",
  signatories: [{ id: "sig_1", name: "Sanni Shazily Oladipupo", title: "Bloc Head, AI & Robotics" }],
  passWeeks: 6,
};

export async function certificateSettings(): Promise<CertificateSettings> {
  const r = await q<{ value: CertificateSettings }>("select value from settings where key = 'certificate'");
  return r.rows[0]?.value ?? DEFAULT_CERTIFICATE;
}

export function triviaPoints(correct: number, total: number, timeMs: number, secondsPerQ: number, pointsPerCorrect = 100, speedBonus = 50) {
  const speed = Math.max(0, 1 - timeMs / (total * secondsPerQ * 1000));
  return Math.round(correct * pointsPerCorrect + correct * speedBonus * speed);
}

/**
 * XP per student within their current cohort (same formula as web/src/lib/stats.ts).
 * $1 = cohort id to limit to one cohort, or null for every student.
 */
export const XP_SQL = `
  with r as (select user_id, cohort_id, sum(cardinality(readings_done)) * 10 + sum(cardinality(videos_done)) * 15 + sum(round(coalesce(assessment_score, 0) * 0.5)) as xp from progress group by user_id, cohort_id),
       s as (select user_id, cohort_id, count(*) * 50 + coalesce(sum(score), 0) * 5 as xp from submissions group by user_id, cohort_id),
       b as (select user_id, cohort_id, week, max(points) as best from trivia_attempts where finished_at is not null group by user_id, cohort_id, week),
       t as (select user_id, cohort_id, sum(round(best / 10.0)) as xp from b group by user_id, cohort_id)
  select u.id, u.name, u.avatar, u.department, u.level, u.cohort_id, (coalesce(r.xp, 0) + coalesce(s.xp, 0) + coalesce(t.xp, 0))::int as xp
  from users u
  left join r on r.user_id = u.id and r.cohort_id = u.cohort_id
  left join s on s.user_id = u.id and s.cohort_id = u.cohort_id
  left join t on t.user_id = u.id and t.cohort_id = u.cohort_id
  where u.cohort_id is not null and ($1::uuid is null or u.cohort_id = $1)`;

/** Best finished attempt per student, round and cohort. $1 = cohort id or null. */
export const BEST_ATTEMPTS_SQL = `
  select distinct on (cohort_id, user_id, week) cohort_id, user_id, week, correct, total, time_ms, points, finished_at
  from trivia_attempts where finished_at is not null and ($1::uuid is null or cohort_id = $1)
  order by cohort_id, user_id, week, points desc, time_ms asc`;

export const student = new Hono<Env>();

/* ---------- Public: cohorts open for enrolment (used by sign-up and the landing page) ---------- */
student.get("/public/cohorts", async (c) => {
  const code = c.req.query("code");
  const open = await q<CohortRow>("select * from cohorts where enrolment_open and not archived and (start_date is null or start_date + weeks * 7 > current_date) order by start_date nulls last");
  const list = open.rows.map((r) => ({ id: r.id, name: r.name, startDate: r.start_date }));
  if (code) {
    const v = (await q<CohortRow>("select * from cohorts where lower(code) = lower($1) and not archived and (start_date is null or start_date + weeks * 7 > current_date)", [code])).rows[0];
    if (v) return c.json({ cohorts: [{ id: v.id, name: v.name, startDate: v.start_date, invited: true }, ...list.filter((x) => x.id !== v.id)] });
  }
  return c.json({ cohorts: list });
});

student.use("*", requireUser);

/** The signed-in participant's current cohort, regardless of their role. */
async function myCohort(uid: string) {
  const r = await q<{ cohort_id: string | null }>("select cohort_id from users where id = $1", [uid]);
  return r.rows[0]?.cohort_id ?? null;
}
async function requireCohort(uid: string) {
  const c = await myCohort(uid);
  if (!c) throw bad("You're not in a cohort yet. Ask the bloc team to add you.", 403);
  return c;
}

/* ---------- Everything the student app needs for their cohort, in the frontend's Db shape ---------- */
student.get("/bootstrap", async (c) => {
  const uid = c.get("user").id;
  const cid = await myCohort(uid);
  const [me, cohort, weeks, trivia, progress, subs, best, counts, opps, saved, spots, board, cert] = await Promise.all([
    q<UserRow>("select * from users where id = $1", [uid]),
    q<CohortRow>("select * from cohorts where id = $1", [cid]),
    q<{ content: WeekContent; updated_at: Date }>("select content, updated_at from weeks where cohort_id = $1 and published order by week", [cid]),
    q<{ data: Trivia }>("select data from trivia where cohort_id = $1 order by week", [cid]),
    q("select * from progress where user_id = $1 and cohort_id = $2", [uid, cid]),
    q("select * from submissions where user_id = $1 and cohort_id = $2", [uid, cid]),
    cid ? q<AttemptRow>(BEST_ATTEMPTS_SQL, [cid]) : Promise.resolve({ rows: [] as AttemptRow[] }),
    q<{ week: number; n: number }>("select week, count(*)::int as n from trivia_attempts where user_id = $1 and cohort_id = $2 group by week", [uid, cid]),
    q("select * from opportunities where cohort_ids = '{}' or $1::uuid = any(cohort_ids) order by posted_at desc", [cid]),
    q<{ opportunity_id: string }>("select opportunity_id from saved_opportunities where user_id = $1", [uid]),
    q("select s.*, u.name, u.avatar, u.department, u.level from spotlights s join users u on u.id = s.user_id where s.cohort_id = $1", [cid]),
    cid ? q<{ id: string; name: string; avatar: string; department: string; level: string; cohort_id: string; xp: number }>(XP_SQL, [cid]) : Promise.resolve({ rows: [] as { id: string; name: string; avatar: string; department: string; level: string; cohort_id: string; xp: number }[] }),
    certificateSettings(),
  ]);
  const meUser = userView(me.rows[0]);
  const others = board.rows.filter((u) => u.id !== uid).map(publicUser);
  const spotUsers = spots.rows.filter((s) => s.user_id !== uid && !board.rows.some((b) => b.id === s.user_id)).map((s) => publicUser({ id: s.user_id, name: s.name, avatar: s.avatar, department: s.department, level: s.level, cohort_id: cid }));
  return c.json({
    cohorts: cohort.rows.map(cohortView),
    users: [meUser, ...others, ...spotUsers],
    adminInvites: [],
    certificate: cert,
    weeks: weeks.rows.map((w) => ({ ...studentWeek(w.content), cohortId: cid, published: true, updatedAt: w.updated_at.toISOString() })),
    // Students never receive trivia questions up front; only metadata and a count.
    trivia: trivia.rows.map(({ data }) => ({ ...data, cohortId: cid, questions: data.questions.map((_, i) => ({ id: `t${data.week}_${i + 1}`, prompt: "", options: [], answer: -1 })) })),
    progress: { [uid]: Object.fromEntries(progress.rows.map((p) => [p.week, { readingsDone: p.readings_done, videosDone: p.videos_done, assessmentScore: p.assessment_score ?? undefined, assessmentAt: p.assessment_at?.toISOString() }])) },
    submissions: subs.rows.map(subView),
    attempts: best.rows.map(attemptView),
    attemptCounts: Object.fromEntries(counts.rows.map((r) => [`${uid}:${r.week}`, r.n])),
    opportunities: opps.rows.map(oppView),
    savedOpportunities: { [uid]: saved.rows.map((r) => r.opportunity_id) },
    spotlights: spots.rows.map((s) => ({ cohortId: s.cohort_id, week: s.week, userId: s.user_id, title: s.title, reason: s.reason })),
    emails: [],
    xp: Object.fromEntries(board.rows.map((b) => [b.id, b.xp])),
  });
});

/* ---------- Progress ---------- */
async function publishedWeek(cid: string, week: number) {
  const r = await q<{ content: WeekContent }>("select content from weeks where cohort_id = $1 and week = $2 and published", [cid, week]);
  if (!r.rows[0]) throw bad("This week isn't open.", 404);
  return r.rows[0].content;
}

student.post("/progress/:week/:kind", async (c) => {
  const uid = c.get("user").id, cid = await requireCohort(uid);
  const week = Number(c.req.param("week"));
  const kind = c.req.param("kind");
  if (kind !== "reading" && kind !== "video") throw bad("Unknown progress type.", 404);
  const { index } = parse(z.object({ index: z.number().int().min(0) }), await c.req.json());
  const w = await publishedWeek(cid, week);
  if (index >= (kind === "reading" ? w.readings.length : w.videos.length)) throw bad("That item doesn't exist.");
  const col = kind === "reading" ? "readings_done" : "videos_done";
  await q(
    `insert into progress (user_id, cohort_id, week, ${col}) values ($1, $2, $3, array[$4::int])
     on conflict (user_id, cohort_id, week) do update set ${col} = case when $4 = any(progress.${col}) then progress.${col} else array_append(progress.${col}, $4) end`,
    [uid, cid, week, index],
  );
  return c.json({ ok: true });
});

/* ---------- Weekly quiz: graded on the server ---------- */
student.post("/weeks/:week/assessment", async (c) => {
  const uid = c.get("user").id, cid = await requireCohort(uid);
  const week = Number(c.req.param("week"));
  const { answers } = parse(z.object({ answers: z.array(z.number().int().nullable()) }), await c.req.json());
  const w = await publishedWeek(cid, week);
  if (!w.assessment.length) throw bad("This week has no quiz.");
  const correct = w.assessment.filter((qq, i) => answers[i] === qq.answer).length;
  const score = Math.round((correct / w.assessment.length) * 100);
  await q(
    `insert into progress (user_id, cohort_id, week, assessment_score, assessment_at) values ($1, $2, $3, $4, now())
     on conflict (user_id, cohort_id, week) do update set assessment_score = greatest(coalesce(progress.assessment_score, 0), $4), assessment_at = now()`,
    [uid, cid, week, score],
  );
  return c.json({ score, correct, total: w.assessment.length, answers: w.assessment.map((qq) => qq.answer), explanations: w.assessment.map((qq) => qq.explanation ?? null) });
});

/* ---------- Assignment ---------- */
student.put("/weeks/:week/submission", async (c) => {
  const uid = c.get("user").id, cid = await requireCohort(uid);
  const week = Number(c.req.param("week"));
  const b = parse(z.object({ text: z.string().max(10000).optional(), link: z.url().max(1000).optional() }), await c.req.json());
  const w = await publishedWeek(cid, week);
  if (!w.assignment) throw bad("This week has no assignment.");
  if (w.assignment.submission !== "link" && (!b.text || b.text.trim().split(/\s+/).length < 10)) throw bad("Write at least 10 words.");
  if (w.assignment.submission === "link" && !b.link) throw bad("Add the link to your work.");
  const r = await q(
    `insert into submissions (user_id, cohort_id, week, type, text, link) values ($1, $2, $3, $4, $5, $6)
     on conflict (user_id, cohort_id, week) do update set text = excluded.text, link = excluded.link, submitted_at = now()
     where submissions.status = 'pending' returning *`,
    [uid, cid, week, w.assignment.type, b.text ?? null, b.link ?? null],
  );
  if (!r.rows[0]) throw bad("This submission has already been reviewed and can't be changed.", 409);
  return c.json({ submission: subView(r.rows[0]) });
});

/* ---------- Saved opportunities ---------- */
student.post("/opportunities/:id/save", async (c) => {
  const uid = c.get("user").id, id = c.req.param("id");
  const del = await q("delete from saved_opportunities where user_id = $1 and opportunity_id = $2", [uid, id]);
  if (!del.rowCount) await q("insert into saved_opportunities (user_id, opportunity_id) values ($1, $2) on conflict do nothing", [uid, id]);
  return c.json({ saved: !del.rowCount });
});

/* ---------- Timed trivia: one question at a time, timed on the server ---------- */
type Plan = { q: number; order: number[] }[];
type Ans = { picked: number | null; correct: boolean; ms: number };
const GRACE_MS = 2500; // network allowance

function serve(t: Trivia, plan: Plan, k: number) {
  const item = plan[k];
  const qq = t.questions[item.q];
  return { index: k, total: plan.length, prompt: qq.prompt, options: item.order.map((i) => qq.options[i]), seconds: t.secondsPerQuestion };
}

student.post("/trivia/:week/start", async (c) => {
  const uid = c.get("user").id, cid = await requireCohort(uid), week = Number(c.req.param("week"));
  const r = await q<{ data: Trivia }>("select data from trivia where cohort_id = $1 and week = $2", [cid, week]);
  const t = r.rows[0]?.data;
  if (!t) throw bad("Round not found.", 404);
  const now = Date.now();
  if (new Date(t.opensAt).getTime() > now) throw bad("This round hasn't opened yet.", 403);
  if (new Date(t.closesAt).getTime() <= now) throw bad("This round has closed.", 403);

  return c.json(await tx(async (cx) => {
    // Leaving mid-round ends that attempt (as the rules say): finalise any unfinished one.
    await cx.query("update trivia_attempts set finished_at = now() where user_id = $1 and cohort_id = $2 and week = $3 and finished_at is null", [uid, cid, week]);
    const used = (await cx.query<{ n: number }>("select count(*)::int as n from trivia_attempts where user_id = $1 and cohort_id = $2 and week = $3", [uid, cid, week])).rows[0].n;
    if (used >= t.attemptsAllowed) throw bad("You've used all your attempts for this round.", 403);
    const idx = t.questions.map((_, i) => i);
    const plan: Plan = (t.shuffleQuestions ? shuffle(idx) : idx).map((qi) => {
      const o = t.questions[qi].options.map((_, i) => i);
      return { q: qi, order: t.shuffleOptions ? shuffle(o) : o };
    });
    const a = await cx.query<{ id: string }>("insert into trivia_attempts (user_id, cohort_id, week, plan, total, served_at) values ($1, $2, $3, $4, $5, now()) returning id", [uid, cid, week, JSON.stringify(plan), plan.length]);
    return { attemptId: a.rows[0].id, attemptsLeft: t.attemptsAllowed - used - 1, question: serve(t, plan, 0) };
  }));
});

student.post("/trivia/attempts/:id/answer", async (c) => {
  const uid = c.get("user").id, id = c.req.param("id");
  const { choice } = parse(z.object({ choice: z.number().int().min(0).nullable() }), await c.req.json());
  return c.json(await tx(async (cx) => {
    const r = await cx.query<{ cohort_id: string; week: number; plan: Plan; answers: Ans[]; current: number; served_at: Date; finished_at: Date | null; correct: number; time_ms: number }>(
      "select * from trivia_attempts where id = $1 and user_id = $2 for update", [id, uid]);
    const a = r.rows[0];
    if (!a) throw bad("Attempt not found.", 404);
    if (a.finished_at) throw bad("This attempt has ended.", 409);
    const t = (await cx.query<{ data: Trivia }>("select data from trivia where cohort_id = $1 and week = $2", [a.cohort_id, a.week])).rows[0]?.data;
    if (!t) throw bad("Round not found.", 404);

    const limit = t.secondsPerQuestion * 1000;
    const ms = Date.now() - a.served_at.getTime();
    const item = a.plan[a.current];
    const qq = t.questions[item.q];
    const picked = ms > limit + GRACE_MS || choice === null || choice >= item.order.length ? null : choice;
    const isRight = picked !== null && item.order[picked] === qq.answer;
    const answers = [...a.answers, { picked, correct: isRight, ms: Math.min(ms, limit) }];
    const correct = a.correct + (isRight ? 1 : 0);
    const timeMs = a.time_ms + Math.min(ms, limit);
    const next = a.current + 1;
    const done = next >= a.plan.length;
    const points = done ? triviaPoints(correct, a.plan.length, timeMs, t.secondsPerQuestion, t.pointsPerCorrect, t.speedBonus) : 0;

    await cx.query(
      `update trivia_attempts set answers = $2, correct = $3, time_ms = $4, current = $5, served_at = now(),
       finished_at = case when $6 then now() else null end, points = $7 where id = $1`,
      [id, JSON.stringify(answers), correct, timeMs, next, done, points],
    );
    return {
      correct: isRight,
      timedOut: picked === null && choice !== null,
      answer: t.revealAnswers ? item.order.indexOf(qq.answer) : null,
      explanation: t.revealAnswers ? qq.explanation ?? null : null,
      next: done ? null : serve(t, a.plan, next),
      result: done ? { correct, total: a.plan.length, timeMs, points } : null,
    };
  }));
});
