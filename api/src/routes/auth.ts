import { Hono } from "hono";
import { z } from "zod";
import { createHash, randomBytes } from "node:crypto";
import { q, tx } from "../db.js";
import { checkPassword, hashPassword, isBootstrapAdmin, requireUser, signToken, type Env } from "../auth.js";
import { frontendUrl, sendMail } from "../mail.js";
import { bad, firstName, normalisePhone, parse } from "../util.js";
import { userView, type UserRow } from "../views.js";

const AVATAR = /^(initials|robot|braids|hijab|glasses|cap|locs|natural|cornrows|owl|alien|fox|cat)$/;

const signupSchema = z.object({
  name: z.string().trim().min(3).max(80).refine((n) => n.split(/\s+/).length >= 2, "Enter your first and last name"),
  email: z.email().max(160).transform((e) => e.toLowerCase().trim()),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  whatsapp: z.string().transform((v, ctx) => { const n = normalisePhone(v); if (!n) { ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian WhatsApp number" }); return z.NEVER; } return n; }),
  department: z.string().trim().min(2).max(80),
  level: z.string().trim().min(2).max(20),
  avatar: z.string().regex(AVATAR).default("initials"),
  cohortId: z.uuid().optional(),
  cohortCode: z.string().trim().max(40).optional(),
});

const profileSchema = z.object({
  name: z.string().trim().min(3).max(80).optional(),
  whatsapp: z.string().optional().transform((v, ctx) => { if (v === undefined) return undefined; const n = normalisePhone(v); if (!n) { ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian WhatsApp number" }); return z.NEVER; } return n; }),
  department: z.string().trim().min(2).max(80).optional(),
  level: z.string().trim().min(2).max(20).optional(),
  avatar: z.string().regex(AVATAR).optional(),
  bio: z.string().trim().max(160).nullable().optional(),
});

export const auth = new Hono<Env>();

auth.post("/auth/signup", async (c) => {
  const b = parse(signupSchema, await c.req.json());
  const user = await tx(async (cx) => {
    const exists = await cx.query("select 1 from users where email = $1", [b.email]);
    if (exists.rowCount) throw bad("An account with that email already exists. Try logging in.", 409);
    const invited = (await cx.query("delete from admin_invites where email = $1 returning email", [b.email])).rowCount;
    const role = invited || isBootstrapAdmin(b.email) ? "admin" : "student";
    // Admin permissions are independent of cohort membership. Only admin setup may omit a cohort.
    let cohortId: string | null = null;
    if (b.cohortCode || b.cohortId || role === "student") {
      const viaCode = b.cohortCode
        ? (await cx.query<{ id: string }>("select id from cohorts where lower(code) = lower($1) and not archived and (start_date is null or start_date + weeks * 7 > current_date)", [b.cohortCode])).rows[0]
        : undefined;
      const viaId = !viaCode && b.cohortId
        ? (await cx.query<{ id: string }>("select id from cohorts where id = $1 and enrolment_open and not archived and (start_date is null or start_date + weeks * 7 > current_date)", [b.cohortId])).rows[0]
        : undefined;
      cohortId = viaCode?.id ?? viaId?.id ?? null;
      if (!cohortId) throw bad("Choose a cohort that's open for enrolment, or use the join link from the bloc team.");
    }
    const r = await cx.query<UserRow>(
      `insert into users (email, name, password_hash, whatsapp, department, level, avatar, role, cohort_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [b.email, b.name, await hashPassword(b.password), b.whatsapp, b.department, b.level, b.avatar, role, cohortId],
    );
    return r.rows[0];
  });
  sendMail(user.email, "Welcome to the AI & Robotics Bloc", `Hi ${firstName(user.name)},\n\nYou're in. Your learning portal is ready: weekly lessons, a short quiz, one practical task, and timed trivia.\n\nShow up curious and keep building.\n\nThe AI & Robotics Bloc team`, { label: "Open the portal", url: frontendUrl("/app") }).catch(() => {});
  return c.json({ token: await signToken(user), user: userView(user) }, 201);
});

auth.post("/auth/login", async (c) => {
  const b = parse(z.object({ email: z.string().transform((e) => e.toLowerCase().trim()), password: z.string() }), await c.req.json());
  const r = await q<UserRow & { password_hash: string }>("select * from users where email = $1", [b.email]);
  const u = r.rows[0];
  if (!u || !(await checkPassword(b.password, u.password_hash))) throw bad("Email or password is incorrect.", 400);
  return c.json({ token: await signToken(u), user: userView(u) });
});

auth.post("/auth/forgot", async (c) => {
  const { email } = parse(z.object({ email: z.string().transform((e) => e.toLowerCase().trim()) }), await c.req.json());
  const u = (await q<UserRow>("select * from users where email = $1", [email])).rows[0];
  if (u) {
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    await q("insert into password_resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [hash, u.id]);
    await sendMail(u.email, "Reset your password", `Hi ${firstName(u.name)},\n\nSomeone asked to reset the password for your AI & Robotics Bloc account. The link below works for one hour. If it wasn't you, ignore this email.`, { label: "Choose a new password", url: frontendUrl(`/reset?token=${token}`) });
  }
  // Same response either way, so the endpoint can't be used to discover accounts.
  return c.json({ ok: true });
});

auth.post("/auth/reset", async (c) => {
  const b = parse(z.object({ token: z.string().min(20), password: z.string().min(8, "Use at least 8 characters").max(200) }), await c.req.json());
  const hash = createHash("sha256").update(b.token).digest("hex");
  const ok = await tx(async (cx) => {
    const r = await cx.query<{ user_id: string }>("update password_resets set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning user_id", [hash]);
    if (!r.rows[0]) return false;
    await cx.query("update users set password_hash = $1 where id = $2", [await hashPassword(b.password), r.rows[0].user_id]);
    return true;
  });
  if (!ok) throw bad("This reset link has expired or was already used. Request a new one.");
  return c.json({ ok: true });
});

auth.get("/me", requireUser, async (c) => {
  const u = (await q<UserRow>("select * from users where id = $1", [c.get("user").id])).rows[0];
  return c.json({ user: userView(u) });
});

auth.patch("/me", requireUser, async (c) => {
  const b = parse(profileSchema, await c.req.json());
  const fields = Object.entries(b).filter(([, v]) => v !== undefined);
  if (!fields.length) throw bad("Nothing to update.");
  const sets = fields.map(([k], i) => `${k} = $${i + 2}`).join(", ");
  const r = await q<UserRow>(`update users set ${sets} where id = $1 returning *`, [c.get("user").id, ...fields.map(([, v]) => v)]);
  return c.json({ user: userView(r.rows[0]) });
});
