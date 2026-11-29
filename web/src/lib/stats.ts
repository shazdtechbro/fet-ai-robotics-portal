import type { Db, User, WeekContent } from "./types";
import { PROGRAM } from "./mock";

export const XP = { reading: 10, video: 15, assessmentMax: 50, submission: 50, reviewPerPoint: 5, triviaDivisor: 10 };

export function weekCompletion(db: Db, userId: string, w: WeekContent) {
  const p = db.progress[userId]?.[w.week];
  const sub = db.submissions.find((s) => s.userId === userId && s.week === w.week);
  const steps = [
    ...w.readings.map((_, i) => p?.readingsDone.includes(i) ?? false),
    ...w.videos.map((_, i) => p?.videosDone.includes(i) ?? false),
    ...(w.assessment.length ? [(p?.assessmentScore ?? -1) >= 50] : []),
    ...(w.assignment ? [!!sub] : []),
  ];
  const done = steps.filter(Boolean).length;
  return { done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : 0, complete: steps.length > 0 && done === steps.length, submission: sub, progress: p };
}

export function userXp(db: Db, userId: string) {
  if (db.xp && db.xp[userId] != null) return db.xp[userId];
  let xp = 0;
  const prog = db.progress[userId] ?? {};
  for (const wk of Object.values(prog)) {
    xp += wk.readingsDone.length * XP.reading + wk.videosDone.length * XP.video;
    if (wk.assessmentScore != null) xp += Math.round((wk.assessmentScore / 100) * XP.assessmentMax);
  }
  for (const s of db.submissions) if (s.userId === userId) xp += XP.submission + (s.score ?? 0) * XP.reviewPerPoint;
  for (const a of db.attempts) if (a.userId === userId) xp += Math.round(a.points / XP.triviaDivisor);
  return xp;
}

export function level(xp: number) {
  const lvl = Math.floor(xp / 150) + 1;
  const into = xp % 150;
  return { lvl, into, next: 150, pct: Math.round((into / 150) * 100) };
}

export function triviaAttemptsUsed(db: Db, userId: string, week: number) {
  return db.attemptCounts?.[userId + ":" + week] ?? (db.attempts.some((a) => a.userId === userId && a.week === week) ? 1 : 0);
}

export function overallProgress(db: Db, userId: string) {
  const published = db.weeks.filter((w) => w.published);
  const per = published.map((w) => weekCompletion(db, userId, w));
  const completedWeeks = per.filter((x) => x.complete).length;
  const totalSteps = per.reduce((a, b) => a + b.total, 0);
  const doneSteps = per.reduce((a, b) => a + b.done, 0);
  // Certificate is measured against the full programme length
  const need = db.certificate?.passWeeks ?? Math.ceil((PROGRAM.certificatePassMark / 100) * PROGRAM.weeks);
  const certPct = Math.min(100, Math.round((completedWeeks / need) * 100));
  return { completedWeeks, publishedWeeks: published.length, pct: totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0, certPct, need, eligible: completedWeeks >= need };
}

export function lastActive(db: Db, userId: string): string | null {
  const dates: string[] = [];
  for (const wk of Object.values(db.progress[userId] ?? {})) if (wk.assessmentAt) dates.push(wk.assessmentAt);
  for (const s of db.submissions) if (s.userId === userId) dates.push(s.submittedAt);
  for (const a of db.attempts) if (a.userId === userId) dates.push(a.at);
  return dates.sort().at(-1) ?? null;
}

export type BoardRow = { user: User; xp: number; trivia: number; rank: number };

export function leaderboard(db: Db, mode: "overall" | { week: number }): BoardRow[] {
  const students = db.users.filter((u) => u.role === "student");
  let rows = students.map((u) => {
    const trivia = db.attempts.filter((a) => a.userId === u.id && (mode === "overall" || a.week === mode.week)).reduce((s, a) => s + a.points, 0);
    return { user: u, xp: userXp(db, u.id), trivia, rank: 0 };
  });
  rows = mode === "overall" ? rows.sort((a, b) => b.xp - a.xp) : rows.filter((r) => r.trivia > 0).sort((a, b) => b.trivia - a.trivia);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

export function currentWeekNumber(date = new Date()) {
  const start = new Date(PROGRAM.start + "T00:00:00+01:00");
  const diff = Math.floor((date.getTime() - start.getTime()) / (7 * 24 * 3600 * 1000));
  return Math.min(PROGRAM.weeks, Math.max(1, diff + 1));
}

export function riskLevel(db: Db, userId: string): "on-track" | "slipping" | "at-risk" {
  const { pct } = overallProgress(db, userId);
  if (pct >= 60) return "on-track";
  if (pct >= 25) return "slipping";
  return "at-risk";
}
