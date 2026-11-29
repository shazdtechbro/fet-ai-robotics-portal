import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { auth } from "./routes/auth.js";
import { student } from "./routes/student.js";
import { admin } from "./routes/admin.js";
import { q } from "./db.js";

export const app = new Hono();

// Only the portal's own frontend (its production URL, its Vercel preview URLs, and local dev) may call the API.
function originAllowed(origin: string) {
  const front = (process.env.FRONTEND_URL ?? "").replace(/\/$/, "");
  if (origin === front || origin === "http://localhost:3000") return true;
  const m = front.match(/^https:\/\/([a-z0-9-]+)\.vercel\.app$/);
  return !!m && new RegExp(`^https://${m[1]}(-[a-z0-9-]+)?\\.vercel\\.app$`).test(origin);
}
app.use("*", cors({
  origin: (origin) => (originAllowed(origin) ? origin : null),
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  maxAge: 86400,
}));

app.get("/health", async (c) => {
  try { await q("select 1"); return c.json({ ok: true, db: "up" }); }
  catch { return c.json({ ok: false, db: "down" }, 503); }
});

app.route("/", auth);
app.route("/", admin);
app.route("/", student);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Something went wrong on our side. Please try again." }, 500);
});
