import { Hono } from "hono";
import { z } from "zod";
import { q, tx } from "../db.js";
import { requireAdmin, requireUser, type Env } from "../auth.js";
import { frontendUrl, sendMail } from "../mail.js";
import { triviaSchema, weekContentSchema } from "../schemas.js";
import { bad, fillTemplate, firstName, parse } from "../util.js";
import { toWeekContent, userView, type UserRow } from "../views.js";
import { BEST_ATTEMPTS_SQL, XP_SQL, certificateSettings } from "./student.js";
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

export const admin = new Hono<Env>();
admin.use("*", requireUser, requireAdmin);

const oppView = (o: Record<string, any>) => ({ id: o.id, title: o.title, org: o.org, type: o.type, location: o.location, deadline: o.deadline ?? undefined, link: o.link, description: o.description, tags: o.tags, featured: o.featured, postedAt: o.posted_at.toISOString() });
const subView = (s: Record<string, any>) => ({ id: s.id, userId: s.user_id, week: s.week, type: s.type, text: s.text ?? undefined, link: s.link ?? undefined, submittedAt: s.submitted_at.toISOString(), status: s.status, score: s.score ?? undefined, feedback: s.feedback ?? undefined });

/* ---------- Full dataset for the admin console, in the frontend's Db shape ---------- */
admin.get("/admin/bootstrap", async (c) => {
  const [users, invites, weeks, trivia, progress, subs, best, counts, opps, saved, spots, emails, board, cert] = await Promise.all([
    q<UserRow>("select * from users order by created_at"),
    q<{ email: string }>("select email from admin_invites order by created_at"),
    q<{ week: number; content: WeekContent; published: boolean; updated_at: Date }>("select * from weeks order by week"),
    q<{ data: Trivia; updated_at: Date }>("select data, updated_at from trivia order by week"),
    q("select * from progress"),
    q("select * from submissions"),
    q(BEST_ATTEMPTS_SQL),
    q<{ user_id: string; week: number; n: number }>("select user_id, week, count(*)::int as n from trivia_attempts group by user_id, week"),
    q("select * from opportunities order by posted_at desc"),
    q<{ user_id: string; opportunity_id: string }>("select * from saved_opportunities"),
    q("select * from spotlights"),
    q("select * from emails order by sent_at desc limit 50"),
    q<{ id: string; xp: number }>(XP_SQL),
    certificateSettings(),
  ]);
  const prog: Record<string, Record<number, unknown>> = {};
  for (const p of progress.rows) (prog[p.user_id] ??= {})[p.week] = { readingsDone: p.readings_done, videosDone: p.videos_done, assessmentScore: p.assessment_score ?? undefined, assessmentAt: p.assessment_at?.toISOString() };
  const savedMap: Record<string, string[]> = {};
  for (const s of saved.rows) (savedMap[s.user_id] ??= []).push(s.opportunity_id);
  return c.json({
    users: users.rows.map(userView),
    adminInvites: invites.rows.map((r) => r.email),
    certificate: cert,
    weeks: weeks.rows.map((w) => ({ ...w.content, published: w.published, updatedAt: w.updated_at.toISOString() })),
    trivia: trivia.rows.map((t) => ({ ...t.data, updatedAt: t.updated_at.toISOString() })),
    progress: prog,
    submissions: subs.rows.map(subView),
    attempts: best.rows.map((a) => ({ userId: a.user_id, week: a.week, correct: a.correct, total: a.total, timeMs: a.time_ms, points: a.points, at: a.finished_at.toISOString() })),
    attemptCounts: Object.fromEntries(counts.rows.map((r) => [`${r.user_id}:${r.week}`, r.n])),
    opportunities: opps.rows.map(oppView),
    savedOpportunities: savedMap,
    spotlights: spots.rows.map((s) => ({ week: s.week, userId: s.user_id, title: s.title, reason: s.reason })),
    emails: emails.rows.map((e) => ({ id: e.id, subject: e.subject, body: e.body, recipients: e.recipients, sentAt: e.sent_at.toISOString(), sent: e.sent, failed: e.failed })),
    xp: Object.fromEntries(board.rows.map((b) => [b.id, b.xp])),
  });
});

/* ---------- Week content ---------- */
admin.put("/admin/weeks/:week", async (c) => {
  const week = Number(c.req.param("week"));
  const body = await c.req.json();
  const input = parse(weekContentSchema, { ...body, week });
  const content = toWeekContent(input);
  await q(
    `insert into weeks (week, content, published, updated_at) values ($1, $2, $3, now())
     on conflict (week) do update set content = excluded.content, published = excluded.published, updated_at = now()`,
    [week, JSON.stringify(content), input.published ?? true],
  );
  return c.json({ ok: true });
});
admin.patch("/admin/weeks/:week", async (c) => {
  const { published } = parse(z.object({ published: z.boolean() }), await c.req.json());
  const r = await q("update weeks set published = $2, updated_at = now() where week = $1", [Number(c.req.param("week")), published]);
  if (!r.rowCount) throw bad("Week not found.", 404);
  return c.json({ ok: true });
});
admin.delete("/admin/weeks/:week", async (c) => {
  await q("delete from weeks where week = $1", [Number(c.req.param("week"))]);
  return c.json({ ok: true });
});

/* ---------- Trivia ---------- */
admin.put("/admin/trivia/:week", async (c) => {
  const week = Number(c.req.param("week"));
  const t = parse(triviaSchema, { ...(await c.req.json()), week });
  if (new Date(t.closesAt) <= new Date(t.opensAt)) throw bad("closesAt must be after opensAt.");
  const data = { ...t, questions: t.questions.map((qq, i) => ({ ...qq, id: `t${week}_${i + 1}` })) };
  await q("insert into trivia (week, data, updated_at) values ($1, $2, now()) on conflict (week) do update set data = excluded.data, updated_at = now()", [week, JSON.stringify(data)]);
  return c.json({ ok: true });
});
admin.delete("/admin/trivia/:week", async (c) => {
  const week = Number(c.req.param("week"));
  await tx(async (cx) => {
    await cx.query("delete from trivia_attempts where week = $1", [week]);
    await cx.query("delete from trivia where week = $1", [week]);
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

/* ---------- Opportunities ---------- */
const oppSchema = z.object({
  title: z.string().trim().min(4).max(160), org: z.string().trim().min(1).max(120),
  type: z.enum(["Internship", "Hackathon", "Scholarship", "Event", "Course", "Job", "Competition"]),
  location: z.string().trim().max(120).default("Remote"), deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  link: z.url().max(1000), description: z.string().trim().min(20).max(4000), tags: z.array(z.string().trim().max(40)).max(10).default([]), featured: z.boolean().default(false),
});
admin.post("/admin/opportunities", async (c) => {
  const o = parse(oppSchema, await c.req.json());
  const r = await q("insert into opportunities (title, org, type, location, deadline, link, description, tags, featured) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *",
    [o.title, o.org, o.type, o.location || "Remote", o.deadline ?? null, o.link, o.description, o.tags, o.featured]);
  return c.json({ opportunity: oppView(r.rows[0]) }, 201);
});
admin.put("/admin/opportunities/:id", async (c) => {
  const o = parse(oppSchema, await c.req.json());
  const r = await q("update opportunities set title=$2, org=$3, type=$4, location=$5, deadline=$6, link=$7, description=$8, tags=$9, featured=$10 where id = $1 returning *",
    [c.req.param("id"), o.title, o.org, o.type, o.location || "Remote", o.deadline ?? null, o.link, o.description, o.tags, o.featured]);
  if (!r.rows[0]) throw bad("Opportunity not found.", 404);
  return c.json({ opportunity: oppView(r.rows[0]) });
});
admin.delete("/admin/opportunities/:id", async (c) => {
  await q("delete from opportunities where id = $1", [c.req.param("id")]);
  return c.json({ ok: true });
});

/* ---------- Spotlight ---------- */
admin.put("/admin/spotlights", async (c) => {
  const s = parse(z.object({ week: z.number().int().min(1).max(8), title: z.string().trim().min(3).max(80), userId: z.uuid(), reason: z.string().trim().min(10).max(400) }), await c.req.json());
  await q("insert into spotlights (week, title, user_id, reason) values ($1,$2,$3,$4) on conflict (week, title) do update set user_id = excluded.user_id, reason = excluded.reason", [s.week, s.title, s.userId, s.reason]);
  return c.json({ ok: true });
});
admin.delete("/admin/spotlights", async (c) => {
  await q("delete from spotlights where week = $1 and title = $2", [Number(c.req.query("week")), c.req.query("title") ?? ""]);
  return c.json({ ok: true });
});

/* ---------- Personalised email (sent from the connected Gmail) ---------- */
admin.post("/admin/emails", async (c) => {
  const b = parse(z.object({ subject: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(20000), recipients: z.array(z.uuid()).min(1).max(500) }), await c.req.json());
  const [usersR, weeksR, progR, subsR] = await Promise.all([
    q<UserRow>("select * from users where id = any($1)", [b.recipients]),
    q<{ week: number; content: WeekContent }>("select week, content from weeks where published"),
    q<{ user_id: string; week: number; readings_done: number[]; videos_done: number[]; assessment_score: number | null }>("select * from progress where user_id = any($1)", [b.recipients]),
    q<{ user_id: string; week: number }>("select user_id, week from submissions where user_id = any($1)", [b.recipients]),
  ]);
  const progressOf = (uid: string) => progressFor(weeksR.rows, progR.rows.filter((p) => p.user_id === uid), subsR.rows.filter((s) => s.user_id === uid));
  const users = usersR.rows;
  const failed: { email: string; error: string }[] = [];
  let sent = 0;
  // Small batches in parallel over the pooled Gmail connection.
  for (let i = 0; i < users.length; i += 3) {
    await Promise.all(users.slice(i, i + 3).map(async (u) => {
      const p = progressOf(u.id);
      const vars = { first_name: firstName(u.name), name: u.name, progress: p.pct, weeks_done: p.completedWeeks, department: u.department };
      try { await sendMail(u.email, fillTemplate(b.subject, vars), fillTemplate(b.body, vars)); sent++; }
      catch (e) { failed.push({ email: u.email, error: (e as Error).message.slice(0, 200) }); }
    }));
  }
  const r = await q("insert into emails (subject, body, recipients, sent, failed, sent_by) values ($1,$2,$3,$4,$5,$6) returning id, sent_at", [b.subject, b.body, b.recipients, sent, JSON.stringify(failed), c.get("user").id]);
  return c.json({ id: r.rows[0].id, sent, failed });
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
  await q("insert into admin_invites (email) values ($1) on conflict do nothing", [email]);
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

/* ---------- Certificate ---------- */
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
