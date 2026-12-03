import type { Cohort, Db } from "./types";

export type CohortStatus = "unscheduled" | "upcoming" | "active" | "completed" | "archived";
const DAY = 86400000;

/** The admin sets every start date; a cohort without one is "Date not set". */
const startMs = (c: Cohort) => (c.startDate ? new Date(`${c.startDate}T00:00:00+01:00`).getTime() : null);
export const endMs = (c: Cohort) => { const s = startMs(c); return s === null ? null : s + c.weeks * 7 * DAY; };

/** Derived from dates, so nobody has to remember to flip a status. */
export function cohortStatus(c: Cohort, now = Date.now()): CohortStatus {
  if (c.archived) return "archived";
  const s = startMs(c);
  if (s === null) return "unscheduled";
  if (now < s) return "upcoming";
  if (now < s + c.weeks * 7 * DAY) return "active";
  return "completed";
}

export const STATUS_LABEL: Record<CohortStatus, string> = { unscheduled: "Date not set", upcoming: "Upcoming", active: "Active", completed: "Completed", archived: "Archived" };

/** Planned opening date of a week (Monday of that week), or null if the cohort has no start date yet. */
export function weekDate(c: Cohort, week: number) {
  const s = startMs(c);
  return s === null ? null : new Date(s + (week - 1) * 7 * DAY).toISOString();
}

/** Week number the cohort is in today (1..weeks), or null before start / after end / unscheduled. */
export function currentWeek(c: Cohort, now = Date.now()) {
  const s = startMs(c);
  if (s === null || now < s || now >= s + c.weeks * 7 * DAY) return null;
  return Math.floor((now - s) / (7 * DAY)) + 1;
}

const byStart = (a: Cohort, b: Cohort) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999");

export const openCohorts = (db: Pick<Db, "cohorts">) => db.cohorts.filter((c) => c.enrolmentOpen && !c.archived && cohortStatus(c) !== "completed").sort(byStart);

/** Best default for the admin switcher: an active cohort, else the next upcoming, else unscheduled, else the most recent. */
export function defaultCohort(db: Pick<Db, "cohorts">, now = Date.now()) {
  const list = db.cohorts.filter((c) => !c.archived);
  const by = (s: CohortStatus) => list.filter((c) => cohortStatus(c, now) === s);
  return by("active").sort(byStart).at(-1)
    ?? by("upcoming").sort(byStart)[0]
    ?? by("unscheduled")[0]
    ?? [...db.cohorts].sort(byStart).at(-1)
    ?? null;
}

/** Newest first, cohorts without a date at the top (they need attention). */
export const sortCohorts = (list: Cohort[]) => [...list].sort((a, b) => Number(a.archived) - Number(b.archived) || (b.startDate ?? "9999").localeCompare(a.startDate ?? "9999"));

/**
 * A view of the database limited to one cohort. Screens and stats keep working unchanged:
 * weeks, trivia, submissions, attempts, spotlights, leaderboards and emails all become per-cohort.
 * Admin accounts stay visible everywhere.
 */
export function scopeDb(db: Db, cohortId: string | null | undefined): Db {
  if (!cohortId) return db;
  const inCohort = <T extends { cohortId?: string | null }>(x: T) => x.cohortId === cohortId;
  return {
    ...db,
    cohorts: db.cohorts.filter((c) => c.id === cohortId),
    users: db.users.filter((u) => u.role === "admin" || u.cohortId === cohortId),
    weeks: db.weeks.filter(inCohort),
    trivia: db.trivia.filter(inCohort),
    submissions: db.submissions.filter(inCohort),
    attempts: db.attempts.filter(inCohort),
    spotlights: db.spotlights.filter(inCohort),
    emails: db.emails.filter((e) => !e.cohortId || e.cohortId === cohortId),
    opportunities: db.opportunities.filter((o) => !o.cohortIds?.length || o.cohortIds.includes(cohortId)),
  };
}

/** Admins are participants only when assigned to a cohort in this view. */
export const participants = (db: Pick<Db, "cohorts" | "users">) =>
  db.users.filter((u) => u.cohortId && db.cohorts.some((c) => c.id === u.cohortId));

export function makeCode(name: string) {
  const base = name.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6) || "COHORT";
  return `${base}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/** "Monday, 12 January" or "date to be announced". */
export function startLabel(startDate: string | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) {
  return startDate ? new Date(`${startDate}T09:00:00+01:00`).toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", ...opts }) : null;
}
