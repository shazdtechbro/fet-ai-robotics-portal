"use client";

/*
  Data layer with two modes, same screens on top:
  - LIVE (NEXT_PUBLIC_API_URL set): data comes from the AWS API; every write calls the API, then refreshes.
  - DEMO (no API URL): a local, persisted store seeded with realistic demo data.
  Actions are async in both modes. Failures show a snackbar and reject, so callers can stop on error.
*/

import { useSyncExternalStore } from "react";
import type { CertificateSettings, Cohort, Db, Opportunity, Role, Spotlight, Submission, Trivia, TriviaAttempt, User, WeekContent } from "./types";
import { cohortStatus, defaultCohort, makeCode, openCohorts, scopeDb, weekDate } from "./cohorts";

/** What sign-up and the landing page may know about a cohort. */
export type PublicCohort = { id: string; name: string; startDate: string | null; invited?: boolean };
import { seedDb } from "./mock";
import { toYoutubeId, type TriviaInput, type WeekContentInput } from "./schemas";
import { ApiError, LIVE, api, token } from "./api";
import { localSession, type AnswerResult, type ServedQuestion, type TriviaSession } from "./trivia";
import type { CheckinSettings } from "./checkin-email";
import { toast } from "@/components/ui/toast";

const KEY = "fet-db-v9";
const ADMIN_COHORT_KEY = "fet-admin-cohort";
const SESSION_KEY = "fet-session-v4";

interface State {
  db: Db;
  studentDb?: Db; // separate student bootstrap for the same signed-in admin
  sessionId: string | null;
  ready: boolean; // client store loaded (and, in live mode, the first API fetch finished)
  adminCohortId: string | null; // which cohort the admin console is looking at
}

function emptyDb(): Db {
  return { cohorts: [], users: [], adminInvites: [], certificate: seedDb().certificate, weeks: [], trivia: [], progress: {}, submissions: [], attempts: [], opportunities: [], spotlights: [], emails: [], savedOpportunities: {}, attemptCounts: {} };
}

const SERVER_STATE: State = { db: LIVE ? emptyDb() : seedDb(), sessionId: null, ready: false, adminCohortId: null };
let state: State = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  if (LIVE) {
    state = { db: emptyDb(), sessionId: null, ready: false, adminCohortId: localStorage.getItem(ADMIN_COHORT_KEY) };
    if (!token.get()) { state = { ...state, ready: true }; return; }
    refresh().finally(() => { state = { ...state, ready: true }; emit(); });
    return;
  }
  try {
    const raw = localStorage.getItem(KEY);
    const db = raw ? ({ ...seedDb(), ...(JSON.parse(raw) as Partial<Db>) } as Db) : seedDb();
    state = { db, sessionId: localStorage.getItem(SESSION_KEY), ready: true, adminCohortId: localStorage.getItem(ADMIN_COHORT_KEY) };
  } catch {
    state = { db: seedDb(), sessionId: null, ready: true, adminCohortId: null };
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === SESSION_KEY) { loaded = false; load(); emit(); }
  });
}

function set(updater: (s: State) => State) {
  load();
  state = updater(state);
  if (!LIVE) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.db));
      if (state.sessionId) localStorage.setItem(SESSION_KEY, state.sessionId);
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* storage full or blocked */ }
  }
  emit();
}

function updateDb(fn: (db: Db) => Db) {
  set((s) => ({ ...s, db: fn(s.db) }));
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => { load(); return selector(state); }, () => selector(SERVER_STATE));
}

/** True once data is ready (avoids flashing "logged out" UI). */
export const useHydrated = () => useStore((s) => s.ready);
export const useMe = (): User | null => useStore((s) => s.db.users.find((u) => u.id === s.sessionId) ?? null);
export const isLive = LIVE;

/** The cohort in context: a student's own cohort, or the one picked in the admin switcher. */
function contextCohortId(s: State): string | null {
  const me = s.db.users.find((u) => u.id === s.sessionId);
  if (me && me.role !== "admin") return me.cohortId ?? null;
  if (s.adminCohortId && s.db.cohorts.some((c) => c.id === s.adminCohortId)) return s.adminCohortId;
  return defaultCohort(s.db)?.id ?? null;
}

// Memoised so useSyncExternalStore gets a stable snapshot.
let scopedCache: { db: Db; id: string | null; out: Db } | null = null;
function scoped(s: State) {
  const id = contextCohortId(s);
  if (!scopedCache || scopedCache.db !== s.db || scopedCache.id !== id) scopedCache = { db: s.db, id, out: scopeDb(s.db, id) };
  return scopedCache.out;
}

/** Data for the cohort in context (what almost every screen should use). */
export const useDb = () => useStore(scoped);
/** Student screens use the user's membership, never the admin console's selected cohort. */
let demoStudentCache: { db: Db; id: string; out: Db } | null = null;
function studentViewDb(s: State) {
  if (LIVE) return s.studentDb ?? s.db;
  const id = s.db.users.find((u) => u.id === s.sessionId)?.cohortId;
  if (!id) return s.db;
  if (!demoStudentCache || demoStudentCache.db !== s.db || demoStudentCache.id !== id) {
    demoStudentCache = { db: s.db, id, out: scopeDb(s.db, id) };
  }
  return demoStudentCache.out;
}
export const useStudentDb = () => useStore(studentViewDb);
export const useStudentCohort = () => useStore((s) => {
  const db = studentViewDb(s);
  const id = db.users.find((u) => u.id === s.sessionId)?.cohortId;
  return db.cohorts.find((c) => c.id === id) ?? null;
});
/** Everything across cohorts (Cohorts, Admins, Opportunities, Certificate pages). */
export const useRawDb = () => useStore((s) => s.db);
export const useCohort = (): Cohort | null => useStore((s) => { const id = contextCohortId(s); return s.db.cohorts.find((c) => c.id === id) ?? null; });
const ctxCohort = () => { load(); return contextCohortId(state); };

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

/* ---------- live helpers ---------- */
async function refresh() {
  try {
    const { user } = await api<{ user: User }>("GET", "/me");
    const studentRequest = api<Db>("GET", "/bootstrap");
    const [db, studentDb] = await Promise.all([
      user.role === "admin" ? api<Db>("GET", "/admin/bootstrap") : studentRequest,
      studentRequest,
    ]);
    const defaults = emptyDb();
    set((s) => ({ ...s, db: { ...defaults, ...db }, studentDb: { ...defaults, ...studentDb }, sessionId: user.id }));
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) set((s) => ({ ...s, db: emptyDb(), studentDb: undefined, sessionId: null }));
    else throw e;
  }
}

/** Run an API call: show a snackbar on failure and re-throw so the caller can stop. */
async function call<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) {
    toast(e instanceof Error ? e.message : "Something went wrong", "error");
    throw e;
  }
}
async function liveWrite<T>(p: Promise<T>) { const r = await call(p); await refresh().catch(() => {}); return r; }

function updateLearningDb(fn: (db: Db) => Db) {
  set((s) => ({ ...s, db: fn(s.db), studentDb: s.studentDb ? fn(s.studentDb) : undefined }));
}

function demoProgress(userId: string, week: number, fn: (p: { readingsDone: number[]; videosDone: number[]; assessmentScore?: number; assessmentAt?: string }) => object) {
  updateLearningDb((db) => {
    const p = db.progress[userId]?.[week] ?? { readingsDone: [], videosDone: [] };
    return { ...db, progress: { ...db.progress, [userId]: { ...db.progress[userId], [week]: { ...p, ...fn(p) } } } };
  });
}

export type GradeResult = { score: number; correct: number; total: number; answers: number[]; explanations: (string | null)[] };

export const actions = {
  /* ---------- auth ---------- */
  async login(email: string, password: string): Promise<User | null> {
    if (!LIVE) {
      load();
      const u = state.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!u) return null;
      set((s) => ({ ...s, sessionId: u.id }));
      return u;
    }
    const r = await api<{ token: string; user: User }>("POST", "/auth/login", { email, password });
    token.set(r.token);
    await refresh();
    return r.user;
  },
  /** Demo only: jump in as a seeded user. */
  loginAs(id: string) {
    set((s) => ({ ...s, sessionId: id }));
  },
  /** Cohorts open for enrolment (plus the one a join-link code points to, even if enrolment is closed). */
  async openCohorts(code?: string): Promise<PublicCohort[]> {
    if (LIVE) return (await api<{ cohorts: PublicCohort[] }>("GET", `/public/cohorts${code ? `?code=${encodeURIComponent(code)}` : ""}`)).cohorts;
    load();
    const list: PublicCohort[] = openCohorts(state.db).map((c) => ({ id: c.id, name: c.name, startDate: c.startDate }));
    const viaCode = code ? state.db.cohorts.find((c) => c.code.toLowerCase() === code.toLowerCase() && !c.archived && cohortStatus(c) !== "completed") : undefined;
    if (viaCode) return [{ id: viaCode.id, name: viaCode.name, startDate: viaCode.startDate, invited: true }, ...list.filter((c) => c.id !== viaCode.id)];
    return list;
  },
  async signup(data: Omit<User, "id" | "role" | "joinedAt"> & { password: string; cohortCode?: string }): Promise<User> {
    if (LIVE) {
      const r = await api<{ token: string; user: User }>("POST", "/auth/signup", data);
      token.set(r.token);
      await refresh();
      return r.user;
    }
    load();
    const email = data.email.toLowerCase();
    const invited = state.db.adminInvites.includes(email);
    const { password: _pw, cohortCode: _code, ...rest } = data;
    void _pw; void _code;
    const user: User = { ...rest, id: uid("u"), role: invited ? "admin" : "student", joinedAt: now() };
    set((s) => ({ ...s, db: { ...s.db, users: [...s.db.users, user], adminInvites: s.db.adminInvites.filter((e) => e !== email) }, sessionId: user.id }));
    return user;
  },
  async forgotPassword(email: string) {
    if (!LIVE) return;
    await call(api("POST", "/auth/forgot", { email }));
  },
  async resetPassword(resetToken: string, password: string) {
    await call(api("POST", "/auth/reset", { token: resetToken, password }));
  },
  logout() {
    if (LIVE) { token.clear(); set((s) => ({ ...s, db: emptyDb(), studentDb: undefined, sessionId: null })); return; }
    set((s) => ({ ...s, sessionId: null }));
  },
  async updateProfile(id: string, patch: Partial<User>) {
    if (LIVE) {
      const { name, whatsapp, department, level, avatar, bio } = patch;
      await liveWrite(api("PATCH", "/me", { name, whatsapp, department, level, avatar, bio: bio ?? (patch.hasOwnProperty("bio") ? null : undefined) }));
      return;
    }
    updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
  },
  resetDemo() {
    set(() => ({ db: seedDb(), sessionId: null, ready: true, adminCohortId: null }));
  },

  /* ---------- learning ---------- */
  async markReading(userId: string, week: number, index: number) {
    demoProgress(userId, week, (p) => ({ readingsDone: p.readingsDone.includes(index) ? p.readingsDone : [...p.readingsDone, index] })); // optimistic
    if (LIVE) await call(api("POST", `/progress/${week}/reading`, { index }));
  },
  async markVideo(userId: string, week: number, index: number) {
    demoProgress(userId, week, (p) => ({ videosDone: p.videosDone.includes(index) ? p.videosDone : [...p.videosDone, index] }));
    if (LIVE) await call(api("POST", `/progress/${week}/video`, { index }));
  },
  /** Grades the weekly quiz (on the server in live mode) and records the best score. */
  async submitAssessment(userId: string, week: WeekContent, answers: (number | null)[]): Promise<GradeResult> {
    let r: GradeResult;
    if (LIVE) r = await call(api<GradeResult>("POST", `/weeks/${week.week}/assessment`, { answers }));
    else {
      const correct = week.assessment.filter((q, i) => answers[i] === q.answer).length;
      r = { score: Math.round((correct / week.assessment.length) * 100), correct, total: week.assessment.length, answers: week.assessment.map((q) => q.answer), explanations: week.assessment.map((q) => q.explanation ?? null) };
    }
    demoProgress(userId, week.week, (p) => ({ assessmentScore: Math.max(r.score, p.assessmentScore ?? 0), assessmentAt: now() }));
    return r;
  },
  async submitAssignment(userId: string, week: number, type: Submission["type"], text?: string, link?: string) {
    if (LIVE) { await liveWrite(api("PUT", `/weeks/${week}/submission`, { text, link })); return; }
    updateDb((db) => {
      const existing = db.submissions.find((s) => s.userId === userId && s.week === week);
      const sub: Submission = { id: existing?.id ?? uid("s"), cohortId: db.users.find((u) => u.id === userId)?.cohortId ?? "", userId, week, type, text, link, submittedAt: now(), status: "pending" };
      return { ...db, submissions: [...db.submissions.filter((s) => s.id !== sub.id), sub] };
    });
  },
  async toggleSaveOpportunity(userId: string, oppId: string) {
    updateLearningDb((db) => {
      const cur = db.savedOpportunities[userId] ?? [];
      return { ...db, savedOpportunities: { ...db.savedOpportunities, [userId]: cur.includes(oppId) ? cur.filter((x) => x !== oppId) : [...cur, oppId] } };
    });
    if (LIVE) await call(api("POST", `/opportunities/${oppId}/save`));
  },

  /* ---------- trivia ---------- */
  async startTrivia(userId: string, t: Trivia, attemptsLeft: number): Promise<TriviaSession> {
    if (!LIVE) {
      return localSession(t, attemptsLeft - 1, (r) => actions._saveDemoAttempt({ cohortId: t.cohortId, userId, week: t.week, ...r, at: now() }));
    }
    const s = await call(api<{ attemptId: string; attemptsLeft: number; question: ServedQuestion }>("POST", `/trivia/${t.week}/start`));
    return {
      first: s.question,
      attemptsLeft: s.attemptsLeft,
      answer: async (choice) => {
        const r = await call(api<AnswerResult>("POST", `/trivia/attempts/${s.attemptId}/answer`, { choice }));
        if (r.result) refresh().catch(() => {});
        return r;
      },
    };
  },
  _saveDemoAttempt(a: TriviaAttempt) {
    updateDb((db) => {
      const key = a.userId + ":" + a.week;
      const prev = db.attempts.find((x) => x.userId === a.userId && x.week === a.week);
      const used = (db.attemptCounts?.[key] ?? (prev ? 1 : 0)) + 1;
      const keep = !prev || a.points > prev.points ? a : prev;
      return { ...db, attempts: [...db.attempts.filter((x) => !(x.userId === a.userId && x.week === a.week)), keep], attemptCounts: { ...(db.attemptCounts ?? {}), [key]: used } };
    });
  },

  /* ---------- admin ---------- */
  async upsertWeek(input: WeekContentInput) {
    const cohortId = ctxCohort();
    if (!cohortId) { toast("Create a cohort first", "error"); throw new Error("no cohort"); }
    if (LIVE) { await liveWrite(api("PUT", `/admin/cohorts/${cohortId}/weeks/${input.week}`, input)); return; }
    const week: WeekContent = {
      ...input,
      cohortId,
      objectives: input.objectives ?? [], readings: input.readings ?? [], resources: input.resources ?? [],
      videos: (input.videos ?? []).map((v) => ({ title: v.title, youtubeId: toYoutubeId(v.youtube)!, duration: v.duration, description: v.description })),
      assessment: (input.assessment ?? []).map((x, i) => ({ ...x, id: `w${input.week}a${i + 1}` })),
      published: input.published ?? true, updatedAt: now(),
    };
    updateDb((db) => ({ ...db, weeks: [...db.weeks.filter((w) => !(w.cohortId === cohortId && w.week === week.week)), week].sort((a, b) => a.week - b.week) }));
  },
  async setWeekPublished(week: number, published: boolean) {
    const c = ctxCohort();
    if (LIVE) { await liveWrite(api("PATCH", `/admin/cohorts/${c}/weeks/${week}`, { published })); return; }
    updateDb((db) => ({ ...db, weeks: db.weeks.map((w) => (w.cohortId === c && w.week === week ? { ...w, published, updatedAt: now() } : w)) }));
  },
  async deleteWeek(week: number) {
    const c = ctxCohort();
    if (LIVE) { await liveWrite(api("DELETE", `/admin/cohorts/${c}/weeks/${week}`)); return; }
    updateDb((db) => ({ ...db, weeks: db.weeks.filter((w) => !(w.cohortId === c && w.week === week)) }));
  },
  async upsertTrivia(input: TriviaInput) {
    const c = ctxCohort();
    if (!c) { toast("Create a cohort first", "error"); throw new Error("no cohort"); }
    if (LIVE) { await liveWrite(api("PUT", `/admin/cohorts/${c}/trivia/${input.week}`, input)); return; }
    const t: Trivia = { ...input, cohortId: c, questions: input.questions.map((x, i) => ({ ...x, id: `t${input.week}_${i + 1}` })), updatedAt: now() };
    updateDb((db) => ({ ...db, trivia: [...db.trivia.filter((x) => !(x.cohortId === c && x.week === t.week)), t].sort((a, b) => a.week - b.week) }));
  },
  async deleteTrivia(week: number) {
    const c = ctxCohort();
    if (LIVE) { await liveWrite(api("DELETE", `/admin/cohorts/${c}/trivia/${week}`)); return; }
    updateDb((db) => ({ ...db, trivia: db.trivia.filter((t) => !(t.cohortId === c && t.week === week)), attempts: db.attempts.filter((a) => !(a.cohortId === c && a.week === week)) }));
  },
  async reviewSubmission(id: string, score: number, feedback: string) {
    if (LIVE) { await liveWrite(api("PATCH", `/admin/submissions/${id}`, { score, feedback })); return; }
    updateDb((db) => ({ ...db, submissions: db.submissions.map((s) => (s.id === id ? { ...s, score, feedback, status: "reviewed" } : s)) }));
  },
  async upsertOpportunity(o: Omit<Opportunity, "id" | "postedAt"> & { id?: string }) {
    if (LIVE) {
      const body = { title: o.title, org: o.org, type: o.type, location: o.location, deadline: o.deadline ?? null, link: o.link, description: o.description, tags: o.tags, featured: !!o.featured, cohortIds: o.cohortIds ?? [] };
      await liveWrite(o.id ? api("PUT", `/admin/opportunities/${o.id}`, body) : api("POST", "/admin/opportunities", body));
      return;
    }
    updateDb((db) => {
      const existing = o.id ? db.opportunities.find((x) => x.id === o.id) : undefined;
      const opp: Opportunity = { ...o, id: o.id ?? uid("o"), postedAt: existing?.postedAt ?? now() };
      return { ...db, opportunities: [opp, ...db.opportunities.filter((x) => x.id !== opp.id)] };
    });
  },
  async deleteOpportunity(id: string) {
    if (LIVE) { await liveWrite(api("DELETE", `/admin/opportunities/${id}`)); return; }
    updateDb((db) => ({ ...db, opportunities: db.opportunities.filter((x) => x.id !== id) }));
  },
  async setSpotlight(sp: Omit<Spotlight, "cohortId">) {
    const c = ctxCohort() ?? "";
    if (LIVE) { await liveWrite(api("PUT", `/admin/cohorts/${c}/spotlights`, sp)); return; }
    updateDb((db) => ({ ...db, spotlights: [...db.spotlights.filter((x) => !(x.cohortId === c && x.week === sp.week && x.title === sp.title)), { ...sp, cohortId: c }] }));
  },
  async removeSpotlight(week: number, title: string) {
    const c = ctxCohort();
    if (LIVE) { await liveWrite(api("DELETE", `/admin/cohorts/${c}/spotlights?week=${week}&title=${encodeURIComponent(title)}`)); return; }
    updateDb((db) => ({ ...db, spotlights: db.spotlights.filter((x) => !(x.cohortId === c && x.week === week && x.title === title)) }));
  },
  /** Sends personalised emails (live: through the connected Gmail). Returns how many went out. */
  async sendEmail(subject: string, body: string, recipients: string[]): Promise<{ sent: number; failed: { email: string; error: string }[] }> {
    const c = ctxCohort();
    if (LIVE) return liveWrite(api("POST", "/admin/emails", { subject, body, recipients, cohortId: c }));
    updateDb((db) => ({ ...db, emails: [{ id: uid("e"), cohortId: c, subject, body, recipients, sentAt: now() }, ...db.emails] }));
    return { sent: recipients.length, failed: [] };
  },
  /* ---------- automated emails ---------- */
  async setWeeklyEmails(enabled: boolean) {
    if (LIVE) { await liveWrite(api("PUT", "/admin/weekly-emails", { enabled })); return; }
    updateDb((db) => ({ ...db, weeklyEmails: { enabled } }));
  },
  async sendWeeklyNow(): Promise<{ sent: number; failed: number }> {
    const c = ctxCohort();
    if (LIVE) return liveWrite(api<{ sent: number; failed: number }>("POST", "/admin/weekly-emails/send", { cohortId: c }));
    load();
    const students = state.db.users.filter((u) => u.cohortId === c).map((u) => u.id);
    updateDb((db) => ({ ...db, emails: [{ id: uid("e"), cohortId: c, subject: "Weekly email", body: "(weekly email, personalised per student)", recipients: students, sentAt: now(), sent: students.length, kind: "weekly" }, ...db.emails] }));
    return { sent: students.length, failed: 0 };
  },
  async saveEmailTemplates(list: import("./message-library").LibraryMessage[]) {
    if (LIVE) { await liveWrite(api("PUT", "/admin/email-templates", list)); return; }
    updateDb((db) => ({ ...db, emailTemplates: list }));
  },
  async saveCheckins(s: CheckinSettings) {
    if (LIVE) { await liveWrite(api("PUT", "/admin/checkins", s)); return; }
    updateDb((db) => ({ ...db, checkins: s }));
  },
  async sendCheckinNow(): Promise<{ sent: number; failed: number }> {
    const c = ctxCohort();
    if (LIVE) return liveWrite(api<{ sent: number; failed: number }>("POST", "/admin/checkins/send", { cohortId: c }));
    load();
    const students = state.db.users.filter((u) => u.cohortId === c).map((u) => u.id);
    updateDb((db) => ({ ...db, emails: [{ id: uid("e"), cohortId: c, subject: "Check-in (preview mode, not actually sent)", body: "(personalised per student)", recipients: students, sentAt: now(), sent: students.length, kind: "checkin" }, ...db.emails] }));
    return { sent: students.length, failed: 0 };
  },

  /* ---------- cohorts ---------- */
  setAdminCohort(id: string) {
    try { localStorage.setItem(ADMIN_COHORT_KEY, id); } catch { /* ignore */ }
    set((s) => ({ ...s, adminCohortId: id }));
  },
  /** Creates a cohort; optionally copies weeks (as drafts) and trivia (dates shifted) from another cohort. */
  async createCohort(input: { name: string; startDate: string | null; enrolmentOpen: boolean; copyFrom?: string | null }): Promise<Cohort> {
    if (LIVE) {
      const r = await liveWrite(api<{ cohort: Cohort }>("POST", "/admin/cohorts", input));
      actions.setAdminCohort(r.cohort.id);
      return r.cohort;
    }
    load();
    const cohort: Cohort = { id: uid("c"), name: input.name.trim(), startDate: input.startDate, weeks: 8, enrolmentOpen: input.enrolmentOpen, code: makeCode(input.name), archived: false, createdAt: now() };
    const src = input.copyFrom ? state.db.cohorts.find((c) => c.id === input.copyFrom) : null;
    updateDb((db) => {
      const a = weekDate(cohort, 1), b = src ? weekDate(src, 1) : null;
      const shift = a && b ? new Date(a).getTime() - new Date(b).getTime() : 0; // both dated: move trivia windows by the gap
      const weeks = src ? db.weeks.filter((w) => w.cohortId === src.id).map((w) => ({ ...w, cohortId: cohort.id, published: false, updatedAt: now() })) : [];
      const trivia = src ? db.trivia.filter((t) => t.cohortId === src.id).map((t) => ({ ...t, cohortId: cohort.id, opensAt: new Date(new Date(t.opensAt).getTime() + shift).toISOString(), closesAt: new Date(new Date(t.closesAt).getTime() + shift).toISOString(), updatedAt: now() })) : [];
      return { ...db, cohorts: [...db.cohorts, cohort], weeks: [...db.weeks, ...weeks], trivia: [...db.trivia, ...trivia] };
    });
    actions.setAdminCohort(cohort.id);
    return cohort;
  },
  async updateCohort(id: string, patch: Partial<Pick<Cohort, "name" | "startDate" | "enrolmentOpen" | "archived">>) {
    if (LIVE) { await liveWrite(api("PATCH", `/admin/cohorts/${id}`, patch)); return; }
    updateDb((db) => ({ ...db, cohorts: db.cohorts.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  },
  /** Moves a student to another cohort. Their record in the old cohort is kept; progress starts fresh. */
  async moveStudent(userId: string, cohortId: string) {
    if (LIVE) { await liveWrite(api("PATCH", `/admin/students/${userId}/cohort`, { cohortId })); return; }
    updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === userId ? { ...u, cohortId } : u)), progress: { ...db.progress, [userId]: {} } }));
  },
  async setAdminMembership(userId: string, cohortId: string) {
    if (LIVE) { await liveWrite(api("PATCH", `/admin/admins/${userId}/cohort`, { cohortId })); return; }
    await actions.moveStudent(userId, cohortId);
  },
  setRoleLocal(userId: string, role: Role) {
    updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === userId ? { ...u, role } : u)) }));
  },
  async removeAdmin(userId: string) {
    if (LIVE) { await liveWrite(api("DELETE", `/admin/admins/${userId}`)); return; }
    actions.setRoleLocal(userId, "student");
  },
  /** Promotes an existing account, or remembers the email so it becomes admin on sign-up. */
  async inviteAdmin(email: string): Promise<"promoted" | "invited" | "exists"> {
    const e = email.trim().toLowerCase();
    if (LIVE) {
      try { return (await liveWrite(api<{ result: "promoted" | "invited" }>("POST", "/admin/admins", { email: e }))).result; }
      catch (err) { if (err instanceof ApiError && err.status === 409) return "exists"; throw err; }
    }
    load();
    const existing = state.db.users.find((u) => u.email.toLowerCase() === e);
    if (existing?.role === "admin" || state.db.adminInvites.includes(e)) return "exists";
    if (existing) { actions.setRoleLocal(existing.id, "admin"); return "promoted"; }
    updateDb((db) => ({ ...db, adminInvites: [...db.adminInvites, e] }));
    return "invited";
  },
  async revokeInvite(email: string) {
    if (LIVE) { await liveWrite(api("DELETE", `/admin/invites/${encodeURIComponent(email)}`)); return; }
    updateDb((db) => ({ ...db, adminInvites: db.adminInvites.filter((x) => x !== email) }));
  },
  async updateCertificate(patch: CertificateSettings) {
    if (LIVE) { await liveWrite(api("PUT", "/admin/certificate", patch)); return; }
    updateDb((db) => ({ ...db, certificate: { ...db.certificate, ...patch } }));
  },
};
