/* Quick request-level checks that don't need a database: routing, auth guards, validation, CORS. */
import { app } from "../src/app.js";

const show = async (m: string, p: string, body?: unknown, h: Record<string, string> = {}) => {
  const r = await app.request(p, { method: m, headers: { "content-type": "application/json", origin: "http://localhost:3000", ...h }, body: body ? JSON.stringify(body) : undefined });
  console.log(m.padEnd(7), p.padEnd(22), r.status, "cors:", r.headers.get("access-control-allow-origin") ?? "-", (await r.text()).slice(0, 110));
};

await show("GET", "/health");
await show("GET", "/bootstrap");
await show("GET", "/admin/bootstrap", undefined, { authorization: "Bearer not-a-token" });
await show("POST", "/auth/signup", { name: "A", email: "bad", password: "1", whatsapp: "1", department: "", level: "" });
await show("GET", "/nope");
await show("OPTIONS", "/auth/login", undefined, { "access-control-request-method": "POST" });
await show("OPTIONS", "/auth/login", undefined, { origin: "https://evil.example", "access-control-request-method": "POST" });
process.exit(0);
