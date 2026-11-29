import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/*
  RDS TLS. The AWS RDS CA bundle (global-bundle.pem) is downloaded at build time from
  https://truststore.pki.rds.amazonaws.com and shipped next to the code, so the server certificate is fully verified.
  Local development without the bundle falls back to encrypted-but-unverified only when ALLOW_UNVERIFIED_DB_TLS=1.
*/
export async function sslConfig(url: string) {
  if (/sslmode=disable/.test(url)) return false;
  const here = dirname(fileURLToPath(import.meta.url));
  for (const p of [join(here, "global-bundle.pem"), join(here, "..", "global-bundle.pem"), join(process.cwd(), "global-bundle.pem")]) {
    try { return { ca: await readFile(p, "utf8"), rejectUnauthorized: true }; } catch { /* try next */ }
  }
  if (process.env.ALLOW_UNVERIFIED_DB_TLS === "1") return { rejectUnauthorized: false };
  throw new Error("RDS CA bundle (global-bundle.pem) not found. Download it or set ALLOW_UNVERIFIED_DB_TLS=1 for local dev.");
}
