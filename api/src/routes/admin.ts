import { Hono } from "hono";
import { z } from "zod";
import { q, tx } from "../db.js";
import { requireAdmin, requireUser, type Env } from "../auth.js";
import { frontendUrl, sendMail } from "../mail.js";
import { triviaSchema, weekContentSchema } from "../schemas.js";
import { bad, fillTemplate, firstName, parse } from "../util.js";
import { attemptView, cohortView, oppView, subView, toWeekContent, userView, type AttemptRow, type CohortRow, type UserRow } from "../views.js";
import { BEST_ATTEMPTS_SQL, XP_SQL, certificateSettings } from "./student.js";
import { runWeeklyDigest, weeklyEnabled } from "../jobs/weekly.js";
import { checkinSettings, runCheckins } from "../jobs/checkins.js";
import type { Trivia, WeekContent } from "../types.js";

/** Same rules as the frontend's weekCompletion/overallProgress (web/src/lib/stats.ts). */
function progressFor(
  weeks: { week: number; content: WeekContent }[],
  prog: { week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }[],
  subs: { week: number }[],
) {
  let done = 0, total = 0, completedWeeks = 0;
  for (const { week, content: w } of weeks) {
    const p = prog.find((x) => x.week === week);
    const steps = [
      ...w.readings.map((_, i) => p?.readings_done.includes(i) ?? false),
      ...w.videos.map((_, i) => p?.videos_done.includes(i) ?? false),
      ...(w.assessment.length ? [(p?.assessment_score ?? -1) >= 50] : []),
      ...(w.assignment ? [subs.some((s) => s.week === week)] : []),
    ];
    const d = steps.filter(Boolean).length;
    done += d; total += steps.length;
    if (steps.length && d === steps.length) completedWeeks++;
  }
  return { pct: total ? Math.round((done / total) * 100) : 0, completedWeeks };
}

const code = (name: string) => `${(name.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6) || "COHORT")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const admin = new Hono<Env>();
// Only /admin/* requires an admin (the router is mounted at the root).
admin.use("/admin/*", requireUser, requireAdmin);

async function cohortOr404(id: string) {
  const r = await q<CohortRow>("select * from cohorts where id = $1", [id]);
  if (!r.rows[0]) throw bad("Cohort not found.", 404);
  return r.rows[0];
}

/* ---------- Full dataset across cohorts (the console scopes it with the cohort switcher) ---------- */
admin.get("/admin/bootstrap", async (c) => {
  const [cohorts, users, invites, weeks, trivia, progress, subs, best, counts, opps, saved, spots, emails, board, cert] = await Promise.all([
    q<CohortRow>("select * from cohorts order by start_date desc nulls first"),
    q<UserRow>("select * from users order by created_at"),
    q<{ email: string }>("select email from admin_invites order by created_at"),
    q<{ cohort_id: string; week: number; content: WeekContent; published: boolean; updated_at: Date }>("select * from weeks order by week"),
    q<{ cohort_id: string; data: Trivia; updated_at: Date }>("select cohort_id, data, updated_at from trivia order by week"),
    q("select p.* from progress p join users u on u.id = p.user_id and u.cohort_id = p.cohort_id"),
    q("select * from submissions"),
    q<AttemptRow>(BEST_ATTEMPTS_SQL, [null]),
    q<{ user_id: string; week: number; n: number }>("select a.user_id, a.week, count(*)::int as n from trivia_attempts a join users u on u.id = a.user_id and u.cohort_id = a.cohort_id group by a.user_id, a.week"),
    q("select * from opportunities order by posted_at desc"),
    q<{ user_id: string; opportunity_id: string }>("select * from saved_opportunities"),
    q("select * from spotlights"),
    q("select * from emails order by sent_at desc limit 100"),
    q<{ id: string; xp: number }>(XP_SQL, [null]),
    certificateSettings(),
  ]);
  const [weekly, checkins] = await Promise.all([weeklyEnabled(), checkinSettings()]);
  // Progress is keyed by user for their *current* cohort (old cohorts' records stay in the database).
  const prog: Record<string, Record<number, unknown>> = {};
  for (const p of progress.rows) (prog[p.user_id] ??= {})[p.week] = { readingsDone: p.readings_done, videosDone: p.videos_done, assessmentScore: p.assessment_score ?? undefined, assessmentAt: p.assessment_at?.toISOString() };
  const savedMap: Record<string, string[]> = {};
  for (const s of saved.rows) (savedMap[s.user_id] ??= []).push(s.opportunity_id);
  return c.json({
    cohorts: cohorts.rows.map(cohortView),
    users: users.rows.map(userView),
    adminInvites: invites.rows.map((r) => r.email),
    certificate: cert,
    weeks: weeks.rows.map((w) => ({ ...w.content, cohortId: w.cohort_id, published: w.published, updatedAt: w.updated_at.toISOString() })),
    trivia: trivia.rows.map((t) => ({ ...t.data, cohortId: t.cohort_id, updatedAt: t.updated_at.toISOString() })),
    progress: prog,
    submissions: subs.rows.map(subView),
    attempts: best.rows.map(attemptView),
    attemptCounts: Object.fromEntries(counts.rows.map((r) => [`${r.user_id}:${r.week}`, r.n])),
    opportunities: opps.rows.map(oppView),
    savedOpportunities: savedMap,
    spotlights: spots.rows.map((s) => ({ cohortId: s.cohort_id, week: s.week, userId: s.user_id, title: s.title, reason: s.reason })),
    emails: emails.rows.map((e) => ({ id: e.id, cohortId: e.cohort_id, subject: e.subject, body: e.body, recipients: e.recipients, sentAt: e.sent_at.toISOString(), sent: e.sent, failed: e.failed, kind: e.kind, week: e.week ?? undefined })),
    weeklyEmails: { enabled: weekly },
    checkins,
    xp: Object.fromEntries(board.rows.map((b) => [b.id, b.xp])),
  });
});

/* ---------- Cohorts ---------- */
admin.post("/admin/cohorts", async (c) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), startDate: date, enrolmentOpen: z.boolean().default(true), copyFrom: z.uuid().nullable().optional() }), await c.req.json());
  const cohort = await tx(async (cx) => {
    const r = await cx.query<CohortRow>("insert into cohorts (name, start_date, enrolment_open, code) values ($1, $2, $3, $4) returning *", [b.name, b.startDate, b.enrolmentOpen, code(b.name)]);
    const created = r.rows[0];
    if (b.copyFrom) {
      const src = (await cx.query<CohortRow>("select * from cohorts where id = $1", [b.copyFrom])).rows[0];
      if (!src) throw bad("The cohort to copy from wasn't found.", 404);
      // Weeks come across as drafts; trivia windows move by the gap between start dates.
      await cx.query(
        `insert into weeks (cohort_id, week, content, published, updated_at)
         select $1::uuid, week, jsonb_set(content, '{cohortId}', to_jsonb($1::uuid::text)), false, now() from weeks where cohort_id = $2`,
        [created.id, src.id],
      );
      // Both dated: move trivia windows by the gap between start dates. Otherwise keep them as they were.
      const shiftDays = src.start_date ? (new Date(b.startDate).getTime() - new Date(src.start_date).getTime()) / 86400000 : 0;
      const rows = (await cx.query<{ week: number; data: Trivia }>("select week, data from trivia where cohort_id = $1", [src.id])).rows;
      for (const t of rows) {
        const shift = (iso: string) => new Date(new Date(iso).getTime() + shiftDays * 86400000).toISOString();
        const data = { ...t.data, cohortId: created.id, opensAt: shift(t.data.opensAt), closesAt: shift(t.data.closesAt) };
        await cx.query("insert into trivia (cohort_id, week, data, updated_at) values ($1, $2, $3, now())", [created.id, t.week, JSON.stringify(data)]);
      }
    }
    return created;
  });
  return c.json({ cohort: cohortView(cohort) }, 201);
});

admin.patch("/admin/cohorts/:id", async (c) => {
  const id = c.req.param("id");
  const b = parse(z.object({ name: z.string().trim().min(2).max(60).optional(), startDate: date.optional(), enrolmentOpen: z.boolean().optional(), archived: z.boolean().optional() }), await c.req.json());
  const map = { name: "name", startDate: "start_date", enrolmentOpen: "enrolment_open", archived: "archived" } as const;
  const fields = (Object.keys(map) as (keyof typeof map)[]).filter((k) => b[k] !== undefined);
  if (!fields.length) throw bad("Nothing to update.");
  const r = await q<CohortRow>(`update cohorts set ${fields.map((k, i) => `${map[k]} = $${i + 2}`).join(", ")} where id = $1 returning *`, [id, ...fields.map((k) => b[k])]);
  if (!r.rows[0]) throw bad("Cohort not found.", 404);
  return c.json({ cohort: cohortView(r.rows[0]) });
});

admin.patch("/admin/students/:id/cohort", async (c) => {
  const { cohortId } = parse(z.object({ cohortId: z.uuid() }), await c.req.json());
  const to = await cohortOr404(cohortId);
  if (to.archived) throw bad("That cohort is archived.");
  const r = await q("update users set cohort_id = $2 where id = $1 and role = 'student'", [c.req.param("id"), cohortId]);
  if (!r.rowCount) throw bad("Student not found.", 404);
  return c.json({ ok: true });
});

/* ---------- Week content (per cohort) ---------- */
admin.put("/admin/cohorts/:cid/weeks/:week", async (c) => {
  const cid = c.req.param("cid"), week = Number(c.req.param("week"));
  await cohortOr404(cid);
  const input = parse(weekContentSchema, { ...(await c.req.json()), week });
  await q(
    `insert into weeks (cohort_id, week, content, published, updated_at) values ($1, $2, $3, $4, now())
     on conflict (cohort_id, week) do update set content = excluded.content, published = excluded.published, updated_at = now()`,
    [cid, week, JSON.stringify(toWeekContent(input, cid)), input.published ?? true],
  );
  return c.json({ ok: true });
});
admin.patch("/admin/cohorts/:cid/weeks/:week", async (c) => {
  const { published } = parse(z.object({ published: z.boolean() }), await c.req.json());
  const r = await q("update weeks set published = $3, updated_at = now() where cohort_id = $1 and week = $2", [c.req.param("cid"), Number(c.req.param("week")), published]);
  if (!r.rowCount) throw bad("Week not found.", 404);
  return c.json({ ok: true });
});
admin.delete("/admin/cohorts/:cid/weeks/:week", async (c) => {
  await q("delete from weeks where cohort_id = $1 and week = $2", [c.req.param("cid"), Number(c.req.param("week"))]);
  return c.json({ ok: true });
});

/* ---------- Trivia (per cohort) ---------- */
admin.put("/admin/cohorts/:cid/trivia/:week", async (c) => {
  const cid = c.req.param("cid"), week = Number(c.req.param("week"));
  await cohortOr404(cid);
  const t = parse(triviaSchema, { ...(await c.req.json()), week });
  if (new Date(t.closesAt) <= new Date(t.opensAt)) throw bad("closesAt must be after opensAt.");
  const data = { ...t, cohortId: cid, questions: t.questions.map((qq, i) => ({ ...qq, id: `t${week}_${i + 1}` })) };
  await q("insert into trivia (cohort_id, week, data, updated_at) values ($1, $2, $3, now()) on conflict (cohort_id, week) do update set data = excluded.data, updated_at = now()", [cid, week, JSON.stringify(data)]);
  return c.json({ ok: true });
});
admin.delete("/admin/cohorts/:cid/trivia/:week", async (c) => {
  const cid = c.req.param("cid"), week = Number(c.req.param("week"));
  await tx(async (cx) => {
    await cx.query("delete from trivia_attempts where cohort_id = $1 and week = $2", [cid, week]);
    await cx.query("delete from trivia where cohort_id = $1 and week = $2", [cid, week]);
  });
  return c.json({ ok: true });
});

/* ---------- Reviews (the student is emailed) ---------- */
admin.patch("/admin/submissions/:id", async (c) => {
  const b = parse(z.object({ score: z.number().int().min(0).max(10), feedback: z.string().max(4000) }), await c.req.json());
  const r = await q("update submissions set score = $2, feedback = $3, status = 'reviewed', reviewed_at = now() where id = $1 returning *", [c.req.param("id"), b.score, b.feedback]);
  const s = r.rows[0];
  if (!s) throw bad("Submission not found.", 404);
  const u = (await q<UserRow>("select * from users where id = $1", [s.user_id])).rows[0];
  if (u) sendMail(u.email, `Your week ${s.week} assignment has been reviewed`, `Hi ${firstName(u.name)},\n\nThe bloc team reviewed your week ${s.week} assignment. You scored ${b.score}/10.${b.feedback ? `\n\nFeedback: ${b.feedback}` : ""}\n\nKeep building,\nThe AI & Robotics Bloc team`, { label: "See it on the portal", url: frontendUrl(`/app/weeks/${s.week}`) }).catch(() => {});
  return c.json({ submission: subView(s) });
});

/* ---------- Opportunities (global, with an audience) ---------- */
const oppSchema = z.object({
  title: z.string().trim().min(4).max(160), org: z.string().trim().min(1).max(120),
  type: z.enum(["Internship", "Hackathon", "Scholarship", "Event", "Course", "Job", "Competition"]),
  location: z.string().trim().max(120).default("Remote"), deadline: date.optional().nullable(),
  link: z.url().max(1000), description: z.string().trim().min(20).max(4000), tags: z.array(z.string().trim().max(40)).max(10).default([]), featured: z.boolean().default(false),
  cohortIds: z.array(z.uuid()).max(50).default([]),
});
admin.post("/admin/opportunities", async (c) => {
  const o = parse(oppSchema, await c.req.json());
  const r = await q("insert into opportunities (title, org, type, location, deadline, link, description, tags, featured, cohort_ids) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *",
    [o.title, o.org, o.type, o.location || "Remote", o.deadline ?? null, o.link, o.description, o.tags, o.featured, o.cohortIds]);
  return c.json({ opportunity: oppView(r.rows[0]) }, 201);
});
admin.put("/admin/opportunities/:id", async (c) => {
  const o = parse(oppSchema, await c.req.json());
  const r = await q("update opportunities set title=$2, org=$3, type=$4, location=$5, deadline=$6, link=$7, description=$8, tags=$9, featured=$10, cohort_ids=$11 where id = $1 returning *",
    [c.req.param("id"), o.title, o.org, o.type, o.location || "Remote", o.deadline ?? null, o.link, o.description, o.tags, o.featured, o.cohortIds]);
  if (!r.rows[0]) throw bad("Opportunity not found.", 404);
  return c.json({ opportunity: oppView(r.rows[0]) });
});
admin.delete("/admin/opportunities/:id", async (c) => {
  await q("delete from opportunities where id = $1", [c.req.param("id")]);
  return c.json({ ok: true });
});

/* ---------- Spotlight (per cohort) ---------- */
admin.put("/admin/cohorts/:cid/spotlights", async (c) => {
  const cid = c.req.param("cid");
  const s = parse(z.object({ week: z.number().int().min(1).max(8), title: z.string().trim().min(3).max(80), userId: z.uuid(), reason: z.string().trim().min(10).max(400) }), await c.req.json());
  const member = await q("select 1 from users where id = $1 and cohort_id = $2", [s.userId, cid]);
  if (!member.rowCount) throw bad("That student isn't in this cohort.");
  await q("insert into spotlights (cohort_id, week, title, user_id, reason) values ($1,$2,$3,$4,$5) on conflict (cohort_id, week, title) do update set user_id = excluded.user_id, reason = excluded.reason", [cid, s.week, s.title, s.userId, s.reason]);
  return c.json({ ok: true });
});
admin.delete("/admin/cohorts/:cid/spotlights", async (c) => {
  await q("delete from spotlights where cohort_id = $1 and week = $2 and title = $3", [c.req.param("cid"), Number(c.req.query("week")), c.req.query("title") ?? ""]);
  return c.json({ ok: true });
});

/* ---------- Personalised email (sent from the connected Gmail) ---------- */
admin.post("/admin/emails", async (c) => {
  const b = parse(z.object({ subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(20000), recipients: z.array(z.uuid()).min(1).max(500), cohortId: z.uuid().nullable().optional() }), await c.req.json());
  const [usersR, weeksR, progR, subsR] = await Promise.all([
    q<UserRow>("select * from users where id = any($1)", [b.recipients]),
    q<{ cohort_id: string; week: number; content: WeekContent }>("select cohort_id, week, content from weeks where published"),
    q<{ user_id: string; cohort_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }>("select * from progress where user_id = any($1)", [b.recipients]),
    q<{ user_id: string; cohort_id: string; week: number }>("select user_id, cohort_id, week from submissions where user_id = any($1)", [b.recipients]),
  ]);
  const progressOf = (u: UserRow) => progressFor(
    weeksR.rows.filter((w) => w.cohort_id === u.cohort_id),
    progR.rows.filter((p) => p.user_id === u.id && p.cohort_id === u.cohort_id),
    subsR.rows.filter((s) => s.user_id === u.id && s.cohort_id === u.cohort_id),
  );
  const failed: { email: string; error: string }[] = [];
  let sent = 0;
  // Small batches in parallel over the pooled Gmail connection.
  for (let i = 0; i < usersR.rows.length; i += 3) {
    await Promise.all(usersR.rows.slice(i, i + 3).map(async (u) => {
      const p = progressOf(u);
      const vars = { first_name: firstName(u.name), name: u.name, progress: p.pct, weeks_done: p.completedWeeks, department: u.department };
      try { await sendMail(u.email, fillTemplate(b.subject, vars), fillTemplate(b.body, vars)); sent++; }
      catch (e) { failed.push({ email: u.email, error: (e as Error).message.slice(0, 200) }); }
    }));
  }
  const r = await q("insert into emails (subject, body, recipients, sent, failed, sent_by, cohort_id) values ($1,$2,$3,$4,$5,$6,$7) returning id", [b.subject, b.body, b.recipients, sent, JSON.stringify(failed), c.get("user").id, b.cohortId ?? null]);
  return c.json({ id: r.rows[0].id, sent, failed });
});

/* ---------- Weekly emails ---------- */
admin.put("/admin/weekly-emails", async (c) => {
  const { enabled } = parse(z.object({ enabled: z.boolean() }), await c.req.json());
  await q("insert into settings (key, value) values ('weekly_emails', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify({ enabled })]);
  return c.json({ enabled });
});
/** Send this week's email to one cohort now (even if already sent this week). */
admin.post("/admin/weekly-emails/send", async (c) => {
  const { cohortId } = parse(z.object({ cohortId: z.uuid() }), await c.req.json());
  const r = await runWeeklyDigest({ cohortId, force: true, sentBy: c.get("user").id });
  if (!r.results.length) throw bad("That cohort isn't running right now, so there's no current week to email about.");
  return c.json(r.results[0]);
});

/* ---------- Check-in emails ---------- */
admin.put("/admin/checkins", async (c) => {
  const s = parse(z.object({
    enabled: z.boolean(),
    intervalDays: z.number().int().min(1).max(7),
    senderName: z.string().trim().min(1).max(60),
    senderTitle: z.string().trim().max(120),
    messages: z.array(z.object({ id: z.string().max(40), audience: z.enum(["not_started", "behind", "on_track", "caught_up"]), subject: z.string().trim().min(3).max(160), body: z.string().trim().min(20).max(5000) })).min(1).max(24),
  }), await c.req.json());
  await q("insert into settings (key, value) values ('checkins', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify(s)]);
  return c.json(s);
});
/** Send a check-in to one cohort now (uses the next message in rotation). */
admin.post("/admin/checkins/send", async (c) => {
  const { cohortId } = parse(z.object({ cohortId: z.uuid() }), await c.req.json());
  const r = await runCheckins({ cohortId, force: true, sentBy: c.get("user").id });
  if (!r.results.length) throw bad("That cohort isn't running right now.");
  if ("skipped" in r.results[0] && r.results[0].skipped) throw bad(`Not sent: ${r.results[0].skipped}.`);
  return c.json(r.results[0]);
});

/* ---------- Admins ---------- */
admin.post("/admin/admins", async (c) => {
  const { email } = parse(z.object({ email: z.email().transform((e) => e.toLowerCase().trim()) }), await c.req.json());
  const u = (await q<UserRow>("select * from users where email = $1", [email])).rows[0];
  if (u?.role === "admin") throw bad("That person is already an admin.", 409);
  if (u) {
    await q("update users set role = 'admin' where id = $1", [u.id]);
    sendMail(u.email, "You're now an admin on the AI & Robotics Bloc portal", `Hi ${firstName(u.name)},\n\nYou've been given admin access to the AI & Robotics Bloc learning portal.`, { label: "Open the admin console", url: frontendUrl("/admin") }).catch(() => {});
    return c.json({ result: "promoted" });
  }
  const exists = await q("insert into admin_invites (email) values ($1) on conflict do nothing", [email]);
  if (!exists.rowCount) throw bad("That email is already invited.", 409);
  sendMail(email, "You're invited to help run the AI & Robotics Bloc portal", "Hi,\n\nYou've been invited as an admin on the AI & Robotics Bloc learning portal. Create your account with this email address and you'll get admin access automatically.", { label: "Create your account", url: frontendUrl("/signup") }).catch(() => {});
  return c.json({ result: "invited" });
});
admin.delete("/admin/admins/:id", async (c) => {
  const id = c.req.param("id");
  if (id === c.get("user").id) throw bad("You can't remove your own admin access.");
  const n = (await q<{ n: number }>("select count(*)::int as n from users where role = 'admin'")).rows[0].n;
  if (n <= 1) throw bad("There must be at least one admin.");
  await q("update users set role = 'student' where id = $1", [id]);
  return c.json({ ok: true });
});
admin.delete("/admin/invites/:email", async (c) => {
  await q("delete from admin_invites where email = $1", [decodeURIComponent(c.req.param("email")).toLowerCase()]);
  return c.json({ ok: true });
});

/* ---------- Certificate (global design; each certificate shows the student's cohort) ---------- */
const img = z.string().max(1_500_000).refine((s) => /^data:image\/(png|webp|svg\+xml);base64,/.test(s) || /^https:\/\//.test(s), "Must be a PNG, WebP or SVG image").optional();
admin.put("/admin/certificate", async (c) => {
  const s = parse(z.object({
    heading: z.string().trim().min(2).max(80), programme: z.string().trim().min(2).max(160), body: z.string().trim().min(10).max(800),
    cohort: z.string().trim().max(80), issuer: z.string().trim().max(160), logo: img, passWeeks: z.number().int().min(1).max(8),
    signatories: z.array(z.object({ id: z.string().max(40), name: z.string().trim().min(2).max(80), title: z.string().trim().min(2).max(120), signature: img })).min(1).max(3),
  }), await c.req.json());
  await q("insert into settings (key, value) values ('certificate', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify(s)]);
  return c.json({ ok: true });
});
