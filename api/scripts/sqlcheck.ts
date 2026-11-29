/* Runs the real migrations and the API's main SQL against an embedded Postgres (PGlite). */
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { BEST_ATTEMPTS_SQL, XP_SQL } from "../src/routes/student.js";

const files = (await readdir("migrations")).filter((f) => f.endsWith(".sql")).sort();
const load = async (f: string) => (await readFile(`migrations/${f}`, "utf8")).replace(/create extension if not exists pgcrypto;/, ""); // gen_random_uuid() is core

// 1) Fresh database: no cohort and no date may be invented.
const fresh = new PGlite();
for (const f of files) await fresh.exec(await load(f));
const freshCohorts = (await fresh.query<{ n: number }>("select count(*)::int as n from cohorts")).rows[0].n;
console.log("fresh database cohorts:", freshCohorts, freshCohorts === 0 ? "OK" : "UNEXPECTED");

// 2) Existing data before 002: it's kept and attached to an unscheduled cohort.
const legacy = new PGlite();
await legacy.exec(await load(files[0]));
await legacy.query("insert into users (email, name, password_hash, whatsapp, department, level) values ('old@x.ng','Old Student','x','+2348030000000','CS','200L')");
for (const f of files.slice(1)) await legacy.exec(await load(f));
const lc = (await legacy.query<{ start_date: string | null; enrolment_open: boolean }>("select start_date, enrolment_open from cohorts")).rows;
const attached = (await legacy.query<{ n: number }>("select count(*)::int as n from users where cohort_id is not null")).rows[0].n;
console.log("legacy data -> cohorts:", lc.length, "start_date:", lc[0]?.start_date, "enrolment open:", lc[0]?.enrolment_open, "| students attached:", attached);

// 3) Main scenario on the fresh database
const db = fresh;
const C1 = (await db.query<{ id: string }>("insert into cohorts (name, start_date, code) values ('Cohort 1', current_date - 10, 'C1-TEST') returning id")).rows[0].id;
const c2 = (await db.query<{ id: string }>("insert into cohorts (name, start_date, code) values ('Cohort 2', current_date + 30, 'C2-TEST') returning id")).rows[0].id;
const u = async (email: string, cohort: string | null, role = "student") => (await db.query<{ id: string }>("insert into users (email, name, password_hash, whatsapp, department, level, role, cohort_id) values ($1,'Test User','x','+2348030000000','CS','200L',$2,$3) returning id", [email, role, cohort])).rows[0].id;
const a = await u("a@x.ng", C1), b = await u("b@x.ng", C1), c = await u("c@x.ng", c2); await u("admin@x.ng", null, "admin");
await db.query("insert into weeks (cohort_id, week, content, published) values ($1, 1, $2, true)", [C1, JSON.stringify({ readings: [{}], videos: [{}], assessment: [{}], assignment: {} })]);
await db.query("insert into progress (user_id, cohort_id, week, readings_done, videos_done, assessment_score) values ($1,$2,1,'{0}','{0}',100)", [a, C1]);
await db.query("insert into submissions (user_id, cohort_id, week, type, text, score, status) values ($1,$2,1,'explain','hi',8,'reviewed')", [a, C1]);
await db.query("insert into trivia_attempts (user_id, cohort_id, week, plan, total, finished_at, correct, points, time_ms) values ($1,$2,1,'[]',8,now(),7,845,90000),($1,$2,1,'[]',8,now(),5,600,80000)", [a, C1]);
// Upsert paths used by the API
await db.query(`insert into progress (user_id, cohort_id, week, readings_done) values ($1, $2, 1, array[1::int])
  on conflict (user_id, cohort_id, week) do update set readings_done = case when 1 = any(progress.readings_done) then progress.readings_done else array_append(progress.readings_done, 1) end`, [a, C1]);
await db.query(`insert into submissions (user_id, cohort_id, week, type, text) values ($1,$2,1,'explain','new')
  on conflict (user_id, cohort_id, week) do update set text = excluded.text where submissions.status = 'pending'`, [b, C1]);
await db.query("insert into weeks (cohort_id, week, content, published) select $1::uuid, week, jsonb_set(content, '{cohortId}', to_jsonb($1::uuid::text)), false from weeks where cohort_id = $2", [c2, C1]);

const xpAll = (await db.query<{ email?: string; id: string; xp: number }>(XP_SQL, [null])).rows;
const xpC1 = (await db.query(XP_SQL, [C1])).rows;
const best = (await db.query<{ points: number }>(BEST_ATTEMPTS_SQL, [C1])).rows;
const opps = await db.query("select * from opportunities where cohort_ids = '{}' or $1::uuid = any(cohort_ids)", [c2]);
const copied = (await db.query<{ n: number }>("select count(*)::int as n from weeks where cohort_id = $1 and not published", [c2])).rows[0].n;
const open = (await db.query("select * from cohorts where enrolment_open and not archived")).rows.length;
const viaCode = (await db.query("select id from cohorts where lower(code) = lower($1) and not archived and start_date + weeks * 7 > current_date", ["c2-test"])).rows.length;

console.log("XP all students:", xpAll.map((r) => r.xp).join(","), "| C1 only:", xpC1.length, "students");
console.log("best attempt points (C1):", best.map((r) => r.points).join(","));
console.log("weeks copied to C2 as drafts:", copied, "| open cohorts:", open, "| join code match:", viaCode, "| opps query ok:", opps.rows.length >= 0);
const expectA = 10 + 15 + 50 + 50 + 8 * 5 + Math.round(845 / 10) + 10; // 2 readings(10 each) + video + quiz + submission + review + best trivia
console.log("student A XP =", xpAll.find((r) => r.id === a)?.xp, "expected", expectA, xpAll.find((r) => r.id === a)?.xp === expectA ? "OK" : "MISMATCH");
console.log("student C (cohort 2, no activity) XP =", xpAll.find((r) => r.id === c)?.xp);
