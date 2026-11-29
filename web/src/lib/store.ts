"use client";

/*
  Phase 1 data layer: a local, persisted store (localStorage) seeded with realistic demo data.
  Every write goes through the `actions` object below. In phase 2 these become calls to the AWS API
  (see src/lib/api.ts), and the screens stay the same.
*/

import { useSyncExternalStore } from "react";
import type { CertificateSettings, Db, Opportunity, Role, Spotlight, Submission, Trivia, TriviaAttempt, User, WeekContent } from "./types";
import { seedDb } from "./mock";
import { toYoutubeId, type TriviaInput, type WeekContentInput } from "./schemas";

const KEY = "fet-db-v5";
const SESSION_KEY = "fet-session-v4";

interface State {
  db: Db;
  sessionId: string | null;
}

const SERVER_STATE: State = { db: seedDb(), sessionId: null };
let state: State = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    const db = raw ? ({ ...seedDb(), ...(JSON.parse(raw) as Partial<Db>) } as Db) : seedDb();
    state = { db, sessionId: localStorage.getItem(SESSION_KEY) };
  } catch {
    state = { db: seedDb(), sessionId: null };
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === SESSION_KEY) {
      loaded = false;
      load();
      listeners.forEach((l) => l());
    }
  });
}

function set(updater: (s: State) => State) {
  load();
  state = updater(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state.db));
    if (state.sessionId) localStorage.setItem(SESSION_KEY, state.sessionId);
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
  listeners.forEach((l) => l());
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
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return selector(state);
    },
    () => selector(SERVER_STATE),
  );
}

/** True once the browser store is hydrated (avoids flashing "logged out" UI). */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export const useDb = () => useStore((s) => s.db);
export const useMe = (): User | null => useStore((s) => s.db.users.find((u) => u.id === s.sessionId) ?? null);

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

export const actions = {
  /* ---------- auth (mock) ---------- */
  login(email: string): User | null {
    load();
    const u = state.db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) return null;
    set((s) => ({ ...s, sessionId: u.id }));
    return u;
  },
  loginAs(id: string) {
    set((s) => ({ ...s, sessionId: id }));
  },
  signup(data: Omit<User, "id" | "role" | "joinedAt">): User {
    load();
    const email = data.email.toLowerCase();
    const invited = state.db.adminInvites.includes(email);
    const user: User = { ...data, id: uid("u"), role: invited ? "admin" : "student", joinedAt: now() };
    set((s) => ({ db: { ...s.db, users: [...s.db.users, user], adminInvites: s.db.adminInvites.filter((e) => e !== email) }, sessionId: user.id }));
    return user;
  },
  logout() {
    set((s) => ({ ...s, sessionId: null }));
  },
  updateProfile(id: string, patch: Partial<User>) {
    updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
  },
  resetDemo() {
    set(() => ({ db: seedDb(), sessionId: null }));
  },

  /* ---------- learning ---------- */
  markReading(userId: string, week: number, index: number) {
    updateDb((db) => {
      const p = db.progress[userId]?.[week] ?? { readingsDone: [], videosDone: [] };
      if (p.readingsDone.includes(index)) return db;
      return { ...db, progress: { ...db.progress, [userId]: { ...db.progress[userId], [week]: { ...p, readingsDone: [...p.readingsDone, index] } } } };
    });
  },
  markVideo(userId: string, week: number, index: number) {
    updateDb((db) => {
      const p = db.progress[userId]?.[week] ?? { readingsDone: [], videosDone: [] };
      if (p.videosDone.includes(index)) return db;
      return { ...db, progress: { ...db.progress, [userId]: { ...db.progress[userId], [week]: { ...p, videosDone: [...p.videosDone, index] } } } };
    });
  },
  submitAssessment(userId: string, week: number, score: number) {
    updateDb((db) => {
      const p = db.progress[userId]?.[week] ?? { readingsDone: [], videosDone: [] };
      const best = Math.max(score, p.assessmentScore ?? 0);
      return { ...db, progress: { ...db.progress, [userId]: { ...db.progress[userId], [week]: { ...p, assessmentScore: best, assessmentAt: now() } } } };
    });
  },
  submitAssignment(userId: string, week: number, type: Submission["type"], text?: string, link?: string) {
    updateDb((db) => {
      const existing = db.submissions.find((s) => s.userId === userId && s.week === week);
      const sub: Submission = { id: existing?.id ?? uid("s"), userId, week, type, text, link, submittedAt: now(), status: "pending" };
      return { ...db, submissions: [...db.submissions.filter((s) => s.id !== sub.id), sub] };
    });
  },
  /** One record per student per round (the best by points); attempts used are counted separately. */
  saveTriviaAttempt(a: TriviaAttempt) {
    updateDb((db) => {
      const key = a.userId + ":" + a.week;
      const prev = db.attempts.find((x) => x.userId === a.userId && x.week === a.week);
      const used = (db.attemptCounts?.[key] ?? (prev ? 1 : 0)) + 1;
      const keep = !prev || a.points > prev.points ? a : prev;
      return {
        ...db,
        attempts: [...db.attempts.filter((x) => !(x.userId === a.userId && x.week === a.week)), keep],
        attemptCounts: { ...(db.attemptCounts ?? {}), [key]: used },
      };
    });
  },
  toggleSaveOpportunity(userId: string, oppId: string) {
    updateDb((db) => {
      const cur = db.savedOpportunities[userId] ?? [];
      const next = cur.includes(oppId) ? cur.filter((x) => x !== oppId) : [...cur, oppId];
      return { ...db, savedOpportunities: { ...db.savedOpportunities, [userId]: next } };
    });
  },

  /* ---------- admin ---------- */
  upsertWeek(input: WeekContentInput) {
    const week: WeekContent = {
      ...input,
      objectives: input.objectives ?? [],
      readings: input.readings ?? [],
      resources: input.resources ?? [],
      videos: (input.videos ?? []).map((v) => ({ title: v.title, youtubeId: toYoutubeId(v.youtube)!, duration: v.duration, description: v.description })),
      assessment: (input.assessment ?? []).map((x, i) => ({ ...x, id: `w${input.week}a${i + 1}` })),
      published: input.published ?? true,
      updatedAt: now(),
    };
    updateDb((db) => ({ ...db, weeks: [...db.weeks.filter((w) => w.week !== week.week), week].sort((a, b) => a.week - b.week) }));
  },
  setWeekPublished(week: number, published: boolean) {
    updateDb((db) => ({ ...db, weeks: db.weeks.map((w) => (w.week === week ? { ...w, published, updatedAt: now() } : w)) }));
  },
  deleteWeek(week: number) {
    updateDb((db) => ({ ...db, weeks: db.weeks.filter((w) => w.week !== week) }));
  },
  setRole(userId: string, role: Role) {
    updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === userId ? { ...u, role } : u)) }));
  },
  /** Promotes an existing account, or remembers the email so it becomes admin on sign-up. */
  inviteAdmin(email: string): "promoted" | "invited" | "exists" {
    load();
    const e = email.trim().toLowerCase();
    const existing = state.db.users.find((u) => u.email.toLowerCase() === e);
    if (existing?.role === "admin" || state.db.adminInvites.includes(e)) return "exists";
    if (existing) {
      updateDb((db) => ({ ...db, users: db.users.map((u) => (u.id === existing.id ? { ...u, role: "admin" } : u)) }));
      return "promoted";
    }
    updateDb((db) => ({ ...db, adminInvites: [...db.adminInvites, e] }));
    return "invited";
  },
  revokeInvite(email: string) {
    updateDb((db) => ({ ...db, adminInvites: db.adminInvites.filter((x) => x !== email) }));
  },
  updateCertificate(patch: Partial<CertificateSettings>) {
    updateDb((db) => ({ ...db, certificate: { ...db.certificate, ...patch } }));
  },
  upsertTrivia(input: TriviaInput) {
    const t: Trivia = { ...input, questions: input.questions.map((x, i) => ({ ...x, id: `t${input.week}_${i + 1}` })), updatedAt: now() };
    updateDb((db) => ({ ...db, trivia: [...db.trivia.filter((x) => x.week !== t.week), t].sort((a, b) => a.week - b.week) }));
  },
  deleteTrivia(week: number) {
    updateDb((db) => ({ ...db, trivia: db.trivia.filter((t) => t.week !== week), attempts: db.attempts.filter((a) => a.week !== week) }));
  },
  reviewSubmission(id: string, score: number, feedback: string) {
    updateDb((db) => ({ ...db, submissions: db.submissions.map((s) => (s.id === id ? { ...s, score, feedback, status: "reviewed" } : s)) }));
  },
  upsertOpportunity(o: Omit<Opportunity, "id" | "postedAt"> & { id?: string }) {
    updateDb((db) => {
      const existing = o.id ? db.opportunities.find((x) => x.id === o.id) : undefined;
      const opp: Opportunity = { ...o, id: o.id ?? uid("o"), postedAt: existing?.postedAt ?? now() };
      return { ...db, opportunities: [opp, ...db.opportunities.filter((x) => x.id !== opp.id)] };
    });
  },
  deleteOpportunity(id: string) {
    updateDb((db) => ({ ...db, opportunities: db.opportunities.filter((x) => x.id !== id) }));
  },
  setSpotlight(sp: Spotlight) {
    updateDb((db) => ({ ...db, spotlights: [...db.spotlights.filter((x) => !(x.week === sp.week && x.title === sp.title)), sp] }));
  },
  removeSpotlight(week: number, title: string) {
    updateDb((db) => ({ ...db, spotlights: db.spotlights.filter((x) => !(x.week === week && x.title === title)) }));
  },
  logEmail(subject: string, body: string, recipients: string[]) {
    updateDb((db) => ({ ...db, emails: [{ id: uid("e"), subject, body, recipients, sentAt: now() }, ...db.emails] }));
  },
};
