import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { q } from "./db.js";

export type Role = "student" | "admin";
export type AuthUser = { id: string; role: Role };
export type Env = { Variables: { user: AuthUser } };

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
};

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function signToken(u: AuthUser) {
  return new SignJWT({ role: u.role }).setProtectedHeader({ alg: "HS256" }).setSubject(u.id).setIssuedAt().setExpirationTime("30d").sign(secret());
}

/** Verifies the bearer token and re-reads the role from the database (so revoked admins lose access immediately). */
export const requireUser = createMiddleware<Env>(async (c, next) => {
  const h = c.req.header("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) throw new HTTPException(401, { message: "Please log in." });
  let sub: string;
  try {
    const { payload } = await jwtVerify(token, secret());
    sub = String(payload.sub);
  } catch {
    throw new HTTPException(401, { message: "Your session has expired. Please log in again." });
  }
  const r = await q<{ id: string; role: Role }>("select id, role from users where id = $1", [sub]);
  if (!r.rows[0]) throw new HTTPException(401, { message: "Account not found." });
  c.set("user", r.rows[0]);
  await next();
});

export const requireAdmin = createMiddleware<Env>(async (c, next) => {
  if (c.get("user")?.role !== "admin") throw new HTTPException(403, { message: "Admins only." });
  await next();
});

/** Emails listed in ADMIN_EMAILS become admins when they sign up (bootstraps the first admin). */
export function isBootstrapAdmin(email: string) {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
}
