import type pg from "pg";
import { MIGRATIONS } from "./migrations.generated.js";

/*
  Applies migrations/*.sql (bundled at build time) the first time a Lambda instance connects.
  A Postgres advisory lock makes concurrent cold starts safe: only one applies, the rest wait.
  This removes the need for a separate deploy step that talks to the database.
*/
let done: Promise<void> | null = null;

export function ensureMigrated(pool: pg.Pool) {
  if (!done) done = run(pool).catch((e) => { done = null; throw e; });
  return done;
}

async function run(pool: pg.Pool) {
  const c = await pool.connect();
  try {
    await c.query("select pg_advisory_lock(727274)");
    await c.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const applied = new Set((await c.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name));
    for (const m of MIGRATIONS) {
      if (applied.has(m.name)) continue;
      await c.query("begin");
      try {
        await c.query(m.sql);
        await c.query("insert into schema_migrations (name) values ($1)", [m.name]);
        await c.query("commit");
        console.log("migration applied", m.name);
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    }
  } finally {
    await c.query("select pg_advisory_unlock(727274)").catch(() => {});
    c.release();
  }
}
