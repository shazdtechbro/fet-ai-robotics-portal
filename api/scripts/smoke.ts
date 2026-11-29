/* Request-level checks without a database: routing, auth guards, admin scoping, validation, CORS. */
import { SignJWT } from "jose";
import { app } from "../src/app.js";

process.env.FRONTEND_URL = "https://web-y2wk.vercel.app";
const studentToken = await new SignJWT({ role: "student" }).setProtectedHeader({ alg: "HS256" }).setSubject("00000000-0000-4000-8000-0000000000aa").setExpirationTime("1h").sign(new TextEncoder().encode(process.env.JWT_SECRET!));

const show = async (m: string, p: string, body?: unknown, h: Record<string, string> = {}) => {
  const r = await app.request(p, { method: m, headers: { "content-type": "application/json", origin: "https://web-y2wk.vercel.app", ...h }, body: body ? JSON.stringify(body) : undefined });
  console.log(m.padEnd(7), p.padEnd(32), r.status, (await r.text()).slice(0, 100));
};

await show("GET", "/health");
await show("GET", "/public/cohorts");                       // public: reaches the DB (no DB here, so 500 is expected; NOT 401/403)
await show("GET", "/bootstrap");                            // needs login
await show("GET", "/admin/bootstrap", undefined, { authorization: "Bearer not-a-token" });
// A valid student token must get past the admin guard on student routes (DB lookup then fails here, so 500, NOT 403)
await show("GET", "/bootstrap", undefined, { authorization: `Bearer ${studentToken}` });
await show("POST", "/auth/signup", { name: "A", email: "bad", password: "1", whatsapp: "1", department: "", level: "" });
await show("OPTIONS", "/auth/login", undefined, { "access-control-request-method": "POST" });
process.exit(0);
