import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import { formatIssues } from "./schemas.js";

/** Normalise Nigerian numbers: 0803… / 803… / +234803… → +234803… */
export function normalisePhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0") && d.length === 11) d = "234" + d.slice(1);
  if (d.length === 10 && /^[789]/.test(d)) d = "234" + d;
  return /^234[789]\d{9}$/.test(d) ? "+" + d : null;
}

export function fillTemplate(tpl: string, vars: Record<string, string | number>) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k in vars ? String(vars[k]) : `{{${k}}}`));
}

export const firstName = (n: string) => n.trim().split(/\s+/)[0];

/** Parse a request body with zod; 400 with readable messages on failure. */
export function parse<S extends z.ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HTTPException(400, { message: formatIssues(r.error).join("; ") });
  return r.data;
}

export const bad = (message: string, status: 400 | 403 | 404 | 409 | 429 = 400) => new HTTPException(status, { message });

export function shuffle<T>(a: T[]) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
