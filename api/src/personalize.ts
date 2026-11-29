/*
  One personalisation engine for every email (message library, check-ins, weekly email).
  Pure functions, shared by the admin preview (web) and the sender (api/src/personalize.ts is a copy).
*/

export type BoardRow = { id: string; xp: number };

export type RankInfo = { rank: number | null; size: number; xp: number; xpToNext: number; nextRank: number | null; xpToTop: number; lead: number };

/** Where a student sits on their cohort's leaderboard, and how far they are from moving up. */
export function rankInfo(board: BoardRow[], userId: string): RankInfo {
  const sorted = [...board].sort((a, b) => b.xp - a.xp);
  const i = sorted.findIndex((r) => r.id === userId);
  if (i < 0) return { rank: null, size: sorted.length, xp: 0, xpToNext: 0, nextRank: null, xpToTop: 0, lead: 0 };
  const xp = sorted[i].xp;
  const above = i > 0 ? sorted[i - 1] : null;
  return {
    rank: i + 1,
    size: sorted.length,
    xp,
    xpToNext: above ? Math.max(1, above.xp - xp + 1) : 0,
    nextRank: above ? i : null,
    xpToTop: i > 0 ? Math.max(1, sorted[0].xp - xp + 1) : 0,
    lead: i === 0 && sorted[1] ? xp - sorted[1].xp : 0,
  };
}

/** A sentence about their position that changes with where they are. */
export function rankLine(r: RankInfo, cohort: string): string {
  if (r.rank === null || r.size === 0) return "The leaderboard opens as soon as you complete your first step.";
  if (r.xp === 0) return "You're not on the board yet. Your first reading earns 10 XP and puts you straight into the race.";
  if (r.size === 1) return `You're the first name on the ${cohort} board with ${r.xp} XP. Set the pace.`;
  if (r.rank === 1) return r.lead > 0
    ? `You're #1 in ${cohort} with ${r.xp} XP, ${r.lead} XP ahead of second place. Everyone is chasing you now.`
    : `You're tied for #1 in ${cohort} with ${r.xp} XP. One more step and the top spot is yours alone.`;
  if (r.rank <= 3) return `You're #${r.rank} of ${r.size}, just ${r.xpToTop} XP from the top spot. One strong quiz could do it.`;
  if (r.rank <= Math.ceil(r.size / 4)) return `You're #${r.rank} of ${r.size} with ${r.xp} XP. Only ${r.xpToNext} XP gets you to #${r.nextRank}.`;
  return `You're #${r.rank} of ${r.size} right now with ${r.xp} XP. Just ${r.xpToNext} XP moves you up to #${r.nextRank}, and a single quiz can earn up to 50. You can be higher than this.`;
}

export const PERSONAL_VARS: { key: string; label: string }[] = [
  { key: "first_name", label: "First name" },
  { key: "rank_line", label: "Rank sentence" },
  { key: "rank", label: "Rank" },
  { key: "cohort_size", label: "Cohort size" },
  { key: "xp", label: "XP" },
  { key: "xp_to_next", label: "XP to move up" },
  { key: "xp_to_top", label: "XP to #1" },
  { key: "progress", label: "Progress %" },
  { key: "steps_left", label: "Steps left" },
  { key: "next_step", label: "Next step" },
  { key: "week", label: "Week" },
  { key: "week_title", label: "Week title" },
  { key: "due_date", label: "Due date" },
  { key: "cohort", label: "Cohort" },
  { key: "sender_name", label: "Your name" },
  { key: "signature", label: "Signature" },
];

export type PersonalInput = {
  firstName: string; name: string; department?: string; cohort: string;
  week: number | null; weekTitle?: string; dueDate?: string;
  progress: number; stepsLeft: number; nextStep: string;
  rank: RankInfo; senderName: string; senderTitle: string;
};

const dueLabel = (iso?: string) => (iso ? new Date(`${iso}T12:00:00+01:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" }) : "at the end of the week");

export function personalVars(i: PersonalInput): Record<string, string | number> {
  return {
    first_name: i.firstName, name: i.name, department: i.department ?? "", cohort: i.cohort,
    week: i.week ?? 1, week_title: i.weekTitle ?? "this week's topic", due_date: dueLabel(i.dueDate),
    progress: i.progress, steps_left: i.stepsLeft, next_step: i.nextStep,
    rank: i.rank.rank ?? "-", cohort_size: i.rank.size, xp: i.rank.xp,
    xp_to_next: i.rank.xpToNext, xp_to_top: i.rank.xpToTop, rank_line: rankLine(i.rank, i.cohort),
    // older templates used {{weeks_done}}; keep it working
    weeks_done: "",
    sender_name: i.senderName, signature: [i.senderName, i.senderTitle].filter(Boolean).join("\n"),
  };
}

export const fillTemplate = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k in vars ? String(vars[k]) : ""));
