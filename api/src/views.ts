import type { Cohort, WeekContent } from "./types.js";
import { toYoutubeId, type WeekContentInput } from "./schemas.js";

export type UserRow = {
  id: string; email: string; name: string; whatsapp: string; department: string; level: string;
  avatar: string; bio: string | null; role: "student" | "admin"; created_at: Date; cohort_id: string | null;
};

export const userView = (u: UserRow) => ({
  id: u.id, email: u.email, name: u.name, whatsapp: u.whatsapp, department: u.department, level: u.level,
  avatar: u.avatar, bio: u.bio ?? undefined, role: u.role, joinedAt: u.created_at.toISOString(), cohortId: u.cohort_id,
});

/** Public profile for leaderboards and spotlights: no email or phone. */
export const publicUser = (u: Pick<UserRow, "id" | "name" | "avatar" | "department" | "level"> & { cohort_id?: string | null }) => ({
  id: u.id, name: u.name, avatar: u.avatar, department: u.department, level: u.level,
  email: "", whatsapp: "", role: "student" as const, joinedAt: "", cohortId: u.cohort_id ?? null,
});

export type CohortRow = { id: string; name: string; start_date: string | null; weeks: number; enrolment_open: boolean; code: string; archived: boolean; created_at: Date };
export const cohortView = (c: CohortRow): Cohort => ({ id: c.id, name: c.name, startDate: c.start_date, weeks: c.weeks, enrolmentOpen: c.enrolment_open, code: c.code, archived: c.archived, createdAt: c.created_at.toISOString() });

/** Admin upload (validated) → stored week document, in the same shape the frontend renders. */
export function toWeekContent(input: WeekContentInput, cohortId: string): Omit<WeekContent, "published" | "updatedAt"> {
  return {
    cohortId,
    week: input.week,
    title: input.title,
    theme: input.theme,
    summary: input.summary,
    objectives: input.objectives ?? [],
    readings: input.readings ?? [],
    videos: (input.videos ?? []).map((v) => ({ title: v.title, youtubeId: toYoutubeId(v.youtube)!, duration: v.duration, description: v.description })),
    resources: input.resources ?? [],
    assessment: (input.assessment ?? []).map((q, i) => ({ ...q, id: `w${input.week}a${i + 1}` })),
    assignment: input.assignment,
  };
}

/** Students get the week without quiz answers or explanations (returned only after they submit). */
export function studentWeek(content: WeekContent) {
  return { ...content, assessment: content.assessment.map(({ id, prompt, options }) => ({ id, prompt, options, answer: -1 })) };
}

export const oppView = (o: Record<string, any>) => ({ id: o.id, title: o.title, org: o.org, type: o.type, location: o.location, deadline: o.deadline ?? undefined, link: o.link, description: o.description, tags: o.tags, featured: o.featured, postedAt: o.posted_at.toISOString(), cohortIds: o.cohort_ids ?? [] });
export const subView = (s: Record<string, any>) => ({ id: s.id, cohortId: s.cohort_id, userId: s.user_id, week: s.week, type: s.type, text: s.text ?? undefined, link: s.link ?? undefined, submittedAt: s.submitted_at.toISOString(), status: s.status, score: s.score ?? undefined, feedback: s.feedback ?? undefined });
export type AttemptRow = { cohort_id: string; user_id: string; week: number; correct: number; total: number; time_ms: number; points: number; finished_at: Date };
export const attemptView = (a: AttemptRow) => ({ cohortId: a.cohort_id, userId: a.user_id, week: a.week, correct: a.correct, total: a.total, timeMs: a.time_ms, points: a.points, at: a.finished_at.toISOString() });
