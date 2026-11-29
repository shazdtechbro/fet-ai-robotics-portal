import type { WeekContent } from "./types.js";
import { toYoutubeId, type WeekContentInput } from "./schemas.js";

export type UserRow = {
  id: string; email: string; name: string; whatsapp: string; department: string; level: string;
  avatar: string; bio: string | null; role: "student" | "admin"; created_at: Date;
};

export const userView = (u: UserRow) => ({
  id: u.id, email: u.email, name: u.name, whatsapp: u.whatsapp, department: u.department, level: u.level,
  avatar: u.avatar, bio: u.bio ?? undefined, role: u.role, joinedAt: u.created_at.toISOString(),
});

/** Public profile for leaderboards and spotlights: no email or phone. */
export const publicUser = (u: Pick<UserRow, "id" | "name" | "avatar" | "department" | "level">) => ({
  id: u.id, name: u.name, avatar: u.avatar, department: u.department, level: u.level,
  email: "", whatsapp: "", role: "student" as const, joinedAt: "",
});

/** Admin upload (validated) → stored week document, in the same shape the frontend renders. */
export function toWeekContent(input: WeekContentInput): Omit<WeekContent, "published" | "updatedAt"> {
  return {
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
