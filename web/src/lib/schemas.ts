import { z } from "zod";

/** Accepts a YouTube ID or any YouTube URL (watch, youtu.be, shorts, embed) and returns the 11-char ID. */
export function toYoutubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

const question = z.object({
  prompt: z.string().min(3, "Question text is too short"),
  options: z.array(z.string().min(1)).min(2, "Give at least 2 options").max(6, "At most 6 options"),
  answer: z.number().int().min(0, "answer is the index of the correct option, starting from 0"),
  explanation: z.string().optional(),
}).refine((q) => q.answer < q.options.length, { message: "answer index points past the last option", path: ["answer"] });

export const weekContentSchema = z.object({
  week: z.number().int().min(1).max(8),
  title: z.string().min(2),
  theme: z.string().min(2),
  summary: z.string().min(10),
  objectives: z.array(z.string()).default([]),
  readings: z.array(z.object({
    title: z.string().min(2),
    minutes: z.number().int().positive().default(5),
    body: z.string().min(10),
  })).default([]),
  videos: z.array(z.object({
    title: z.string().min(2),
    youtube: z.string().refine((v) => toYoutubeId(v) !== null, "Not a valid YouTube link or ID"),
    duration: z.string().optional(),
    description: z.string().optional(),
  })).default([]),
  resources: z.array(z.object({ label: z.string(), url: z.url() })).default([]),
  assessment: z.array(question).default([]),
  assignment: z.object({
    type: z.enum(["explain", "post", "film", "build"]),
    title: z.string().min(2),
    instructions: z.string().min(10),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    submission: z.enum(["text", "link", "text+link"]).default("text+link"),
  }).optional(),
  published: z.boolean().default(true),
});

export const triviaSchema = z.object({
  week: z.number().int().min(1).max(8),
  title: z.string().min(2),
  secondsPerQuestion: z.number().int().min(5).max(300).default(20),
  attemptsAllowed: z.number().int().min(1).max(10).default(1),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(false),
  revealAnswers: z.boolean().default(true),
  pointsPerCorrect: z.number().int().min(1).max(1000).default(100),
  speedBonus: z.number().int().min(0).max(1000).default(50),
  opensAt: z.iso.datetime({ offset: true, local: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
  closesAt: z.iso.datetime({ offset: true, local: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
  questions: z.array(question).min(1, "Add at least one question").max(50),
});

export type WeekContentInput = z.infer<typeof weekContentSchema>;
export type TriviaInput = z.infer<typeof triviaSchema>;

export function formatIssues(err: z.ZodError): string[] {
  return err.issues.map((i) => {
    const path = i.path.length ? i.path.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("").replace(/^\./, "") : "(root)";
    return `${path}: ${i.message}`;
  });
}

/* ---------- Templates shown to the admin ---------- */

export const WEEK_TEMPLATE = {
  week: 3,
  title: "How AI learns from data",
  theme: "How AI works",
  summary: "Discover why data is the fuel of every AI system and how models learn patterns from examples.",
  objectives: [
    "Explain what training data is",
    "Describe the difference between training and testing",
    "Spot bias in a dataset",
  ],
  readings: [
    {
      title: "Data: the fuel of AI",
      minutes: 6,
      body: "## Why data matters\nEvery AI model learns from **examples**.\n\n- More examples → better patterns\n- Messy data → messy results\n\n> Garbage in, garbage out.",
    },
  ],
  videos: [
    {
      title: "How machines learn",
      youtube: "https://www.youtube.com/watch?v=R9OHn5ZF4Uo",
      duration: "8:01",
      description: "A friendly visual walk-through of machine learning.",
    },
  ],
  resources: [{ label: "Google ML Crash Course", url: "https://developers.google.com/machine-learning/crash-course" }],
  assessment: [
    {
      prompt: "What does an AI model learn from?",
      options: ["Magic", "Examples in data", "Electricity only", "The internet's mood"],
      answer: 1,
      explanation: "Models find patterns in the examples they are trained on.",
    },
  ],
  assignment: {
    type: "explain",
    title: "Explain training data to a friend",
    instructions: "In 150–250 words, explain what training data is using an everyday Nigerian example.",
    dueDate: "2026-12-20",
    submission: "text+link",
  },
  published: true,
};

export const TRIVIA_TEMPLATE = {
  week: 3,
  title: "Week 3 Speed Round",
  secondsPerQuestion: 20,
  attemptsAllowed: 1,
  shuffleQuestions: true,
  shuffleOptions: false,
  revealAnswers: true,
  pointsPerCorrect: 100,
  speedBonus: 50,
  opensAt: "2026-12-18T18:00:00+01:00",
  closesAt: "2026-12-20T23:59:00+01:00",
  questions: [
    {
      prompt: "Which of these is an example of training data for a spam filter?",
      options: ["Labelled emails", "A keyboard", "Wi-Fi password", "A calendar"],
      answer: 0,
      explanation: "Emails labelled spam / not spam teach the filter.",
    },
    {
      prompt: "Testing data should be…",
      options: ["The same as training data", "Data the model has not seen", "Empty", "Only images"],
      answer: 1,
    },
  ],
};

export const WEEK_FIELD_DOCS: { field: string; type: string; req: boolean; note: string }[] = [
  { field: "week", type: "number 1–8", req: true, note: "Which week this content is for. Uploading again replaces that week." },
  { field: "title", type: "string", req: true, note: "Headline of the week." },
  { field: "theme", type: "string", req: true, note: "Short tag, e.g. “AI foundations”." },
  { field: "summary", type: "string", req: true, note: "1–2 sentences shown on the week card." },
  { field: "objectives", type: "string[]", req: false, note: "What students will be able to do." },
  { field: "readings[]", type: "{ title, minutes, body }", req: false, note: "body supports markdown: ## headings, **bold**, - lists, > quotes, [links](url)." },
  { field: "videos[]", type: "{ title, youtube, duration?, description? }", req: false, note: "youtube = full YouTube link or 11-char ID. Plays inside the portal." },
  { field: "resources[]", type: "{ label, url }", req: false, note: "Extra links." },
  { field: "assessment[]", type: "{ prompt, options[], answer, explanation? }", req: false, note: "answer = index of the correct option (first option is 0)." },
  { field: "assignment", type: "{ type, title, instructions, dueDate, submission }", req: false, note: "type: explain | post | film | build. submission: text | link | text+link. dueDate: YYYY-MM-DD." },
  { field: "published", type: "boolean", req: false, note: "false = saved as draft, hidden from students. Default true." },
];

export const TRIVIA_FIELD_DOCS: { field: string; type: string; req: boolean; note: string }[] = [
  { field: "week", type: "number 1–8", req: true, note: "Trivia for this week. Uploading again replaces it." },
  { field: "title", type: "string", req: true, note: "Shown on the trivia card." },
  { field: "secondsPerQuestion", type: "number 5–300", req: false, note: "Countdown per question. Default 20." },
  { field: "attemptsAllowed", type: "number 1–10", req: false, note: "1 = one shot. Above 1, the best attempt counts. Default 1." },
  { field: "shuffleQuestions", type: "boolean", req: false, note: "Random question order per student. Default true." },
  { field: "shuffleOptions", type: "boolean", req: false, note: "Random option order per student. Default false." },
  { field: "revealAnswers", type: "boolean", req: false, note: "Show correct answers in the review after finishing. Default true." },
  { field: "pointsPerCorrect", type: "number", req: false, note: "Points per correct answer. Default 100." },
  { field: "speedBonus", type: "number", req: false, note: "Max extra points per correct answer for speed. 0 turns it off. Default 50." },
  { field: "opensAt", type: "ISO date-time", req: true, note: "e.g. 2026-12-18T18:00:00+01:00 (Lagos time)." },
  { field: "closesAt", type: "ISO date-time", req: true, note: "After this, the trivia locks and the leaderboard is final." },
  { field: "questions[]", type: "{ prompt, options[], answer, explanation? }", req: true, note: "1–50 questions. answer = index of correct option (0-based)." },
];
