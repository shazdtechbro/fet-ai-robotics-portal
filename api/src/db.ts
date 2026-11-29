import pg from "pg";
import { sslConfig } from "./ssl.js";

// Return DATE columns as plain YYYY-MM-DD strings.
pg.types.setTypeParser(1082, (v) => v);

let pool: pg.Pool | null = null;

/** One small pool per Lambda instance (reused across invocations). */
export async function db() {
  if (pool) return pool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  pool = new pg.Pool({
    connectionString: url.replace(/[?&]sslmode=[^&]+/, ""),
    ssl: await sslConfig(url),
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
  });
  return pool;
}

export async function q<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  return (await db()).query<T>(text, params);
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>) {
  const c = await (await db()).connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
