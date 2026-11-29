/*
  Check-in emails, sent automatically every few days from the Bloc Head.
  Each student gets the message written for their situation (not started, behind, on track, all caught up),
  personalised with their name, progress, rank and next step. Messages are saved on the site and editable.
  Pure functions, shared by the admin preview (web) and the sender (api/src/checkin-email.ts is a copy).
*/

import { PERSONAL_VARS, fillTemplate } from "./personalize.js";

export type Audience = "not_started" | "behind" | "on_track" | "caught_up";
export type CheckinMessage = { id: string; audience: Audience; subject: string; body: string };
export type CheckinSettings = {
  enabled: boolean;
  intervalDays: number;
  senderName: string;   // "Sanni"
  senderTitle: string;  // "Bloc Head, AI & Robotics Bloc"
  messages: CheckinMessage[];
};

export const AUDIENCES: { key: Audience; label: string; when: string }[] = [
  { key: "not_started", label: "Not started yet", when: "Hasn't completed any step so far" },
  { key: "behind", label: "Behind", when: "Has unfinished steps from an earlier week" },
  { key: "on_track", label: "On track", when: "Working through the current week" },
  { key: "caught_up", label: "All caught up", when: "Finished everything released so far" },
];

export const CHECKIN_VARS = PERSONAL_VARS;

export const DEFAULT_CHECKINS: CheckinSettings = {
  enabled: true,
  intervalDays: 2,
  senderName: "Sanni",
  senderTitle: "Bloc Head, AI & Robotics Bloc",
  messages: [
    {
      id: "ns1", audience: "not_started",
      subject: "{{first_name}}, your first step takes 5 minutes",
      body: "Hi {{first_name}},\n\nIt's {{sender_name}}, your Bloc Head. I noticed you haven't started yet, and honestly, that's fine. Everyone starts somewhere, and the first step is the smallest one.\n\nYour first step is to {{next_step}}. It takes about five minutes, and you can do it on your phone right now, even on the bus.\n\nEverything you do on the portal is saved, so you can stop anytime and pick up exactly where you left off. I'd love to see your name on the leaderboard this week.\n\n{{signature}}",
    },
    {
      id: "bh1", audience: "behind",
      subject: "No stress, {{first_name}}. Let's catch up together",
      body: "Hey {{first_name}},\n\n{{sender_name}} here, just checking in. Student life is a lot right now: lectures, tests, group work, and the light going off right when you finally sit down to read. I get it.\n\nYou're {{progress}}% through what's been released so far, with {{steps_left}} steps to go. Your next step is to {{next_step}}.\n\n{{rank_line}}\n\nThe good news? Your progress is saved, so you're not starting over. Knock out one step today and you're back in the race.\n\n{{signature}}",
    },
    {
      id: "bh2", audience: "behind",
      subject: "{{first_name}}, 15 minutes could change your week",
      body: "Hi {{first_name}},\n\nIt's {{sender_name}}. Small steps add up: one reading between lectures, one video on the way home, and the week is done before you know it.\n\nWhere you are: {{progress}}% through, {{steps_left}} steps left.\nYour next step: {{next_step}}.\n\nIf today is too busy, that's okay. Your progress is saved and will be waiting. But if you can spare 15 minutes, just {{xp_to_next}} XP moves you up a place on the leaderboard.\n\n{{signature}}",
    },
    {
      id: "ot1", audience: "on_track",
      subject: "{{first_name}}, you're #{{rank}} right now",
      body: "Hi {{first_name}},\n\nQuick update from {{sender_name}}. {{rank_line}}\n\nWant to climb higher? Your next step is to {{next_step}}. Every reading, video and quiz earns XP, and the leaderboard updates the moment you finish.\n\nNot feeling it today? Even one small step keeps your momentum going, and everything you do is saved.\n\nSee you at the top,\n{{signature}}",
    },
    {
      id: "ot2", audience: "on_track",
      subject: "How's week {{week}} going, {{first_name}}?",
      body: "Hey {{first_name}},\n\n{{sender_name}} checking in. This week is all about {{week_title}}, and the assignment is due {{due_date}}.\n\nYou're {{progress}}% through so far. {{rank_line}}\n\nYour next step is to {{next_step}}.\n\nFinish this week strong and you could be the one we spotlight next. Remember, you don't need to be a tech person to do well here. Curiosity is enough.\n\n{{signature}}",
    },
    {
      id: "cu1", audience: "caught_up",
      subject: "You're all caught up, {{first_name}}",
      body: "Hey {{first_name}},\n\nJust wanted to say: you've finished everything released so far in {{cohort}}. That takes real discipline. {{rank_line}}\n\nWhile you wait for the next week, two ideas: help someone in the WhatsApp group who's stuck (teaching is the fastest way to learn), or check the Opportunities tab for something worth applying to.\n\nProud of you,\n{{signature}}",
    },
  ],
};

type WeekLike = { week: number; title: string; readings: { title: string }[]; videos: { title: string }[]; assessment: unknown[]; assignment?: { title: string; dueDate: string } | null };
type ProgLike = { week: number; readingsDone: number[]; videosDone: number[]; assessmentScore?: number | null };

/** A student's situation across released weeks, plus the earliest unfinished step (phrased to follow "is to …"). */
export function studentState(weeks: WeekLike[], prog: ProgLike[], submittedWeeks: number[], currentWeek: number | null) {
  let done = 0, total = 0, behind = false;
  let next: string | null = null;
  for (const w of [...weeks].sort((a, b) => a.week - b.week)) {
    const p = prog.find((x) => x.week === w.week);
    const steps: { ok: boolean; label: string }[] = [
      ...w.readings.map((r, i) => ({ ok: p?.readingsDone.includes(i) ?? false, label: `read "${r.title}" (week ${w.week})` })),
      ...w.videos.map((v, i) => ({ ok: p?.videosDone.includes(i) ?? false, label: `watch "${v.title}" (week ${w.week})` })),
      ...(w.assessment.length ? [{ ok: (p?.assessmentScore ?? -1) >= 50, label: `take the week ${w.week} quiz` }] : []),
      ...(w.assignment ? [{ ok: submittedWeeks.includes(w.week), label: `submit the week ${w.week} assignment, "${w.assignment.title}"` }] : []),
    ];
    for (const s of steps) {
      total++;
      if (s.ok) done++;
      else {
        if (!next) next = s.label;
        if (currentWeek !== null && w.week < currentWeek) behind = true;
      }
    }
  }
  const audience: Audience = total > 0 && done === total ? "caught_up" : done === 0 ? "not_started" : behind ? "behind" : "on_track";
  return { audience, done, total, stepsLeft: total - done, progress: total ? Math.round((done / total) * 100) : 0, nextStep: next ?? "explore the Opportunities tab while the next week is prepared" };
}

/** Fills gaps in saved settings (older saves had no sender or situations) so nothing breaks after an upgrade. */
export function normaliseCheckins(saved: Partial<CheckinSettings> | null | undefined): CheckinSettings {
  const s = { ...DEFAULT_CHECKINS, ...(saved ?? {}) } as CheckinSettings;
  const valid = Array.isArray(s.messages) && s.messages.length > 0 && s.messages.every((m) => AUDIENCES.some((a) => a.key === m.audience));
  return { ...s, messages: valid ? s.messages : DEFAULT_CHECKINS.messages };
}

/** Pick the message for this student's situation; rotate within that group by `turn`. */
export function pickMessage(s: CheckinSettings, audience: Audience, turn: number) {
  const group = s.messages.filter((m) => m.audience === audience);
  const pool = group.length ? group : s.messages;
  return pool[turn % pool.length];
}


/** Render a check-in with variables from personalVars() (see personalize.ts). */
export function renderCheckin(msg: CheckinMessage, vars: Record<string, string | number>) {
  return { subject: fillTemplate(msg.subject, vars), text: fillTemplate(msg.body, vars) };
}
