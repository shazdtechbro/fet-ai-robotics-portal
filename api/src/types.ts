export type Role = "student" | "admin";

/** One run of the 8-week programme. Status is derived from dates (see cohortStatus). */
export interface Cohort {
  id: string;
  name: string;            // "Cohort 2"
  startDate: string | null; // YYYY-MM-DD (Monday of week 1), set by an admin; null = not scheduled yet
  weeks: number;           // 8
  enrolmentOpen: boolean;
  code: string;            // join link code: /signup?cohort=CODE
  archived: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  whatsapp: string; // E.164, e.g. +2348012345678
  department: string;
  level: string; // 100L..500L, PG
  avatar: string; // key in AVATARS
  role: Role;
  bio?: string;
  joinedAt: string; // ISO
  cohortId?: string | null; // students belong to one cohort at a time; admins have none
}

export interface Question {
  id: string;
  prompt: string;
  options: string[];
  answer: number; // index into options
  explanation?: string;
}

export interface Reading {
  title: string;
  minutes: number;
  body: string; // lightweight markdown
}

export interface Video {
  title: string;
  youtubeId: string;
  duration?: string; // "12:30"
  description?: string;
}

export type AssignmentType = "explain" | "post" | "film" | "build";

export interface Assignment {
  type: AssignmentType;
  title: string;
  instructions: string;
  dueDate: string; // ISO date
  submission: "text" | "link" | "text+link";
}

export interface Resource {
  label: string;
  url: string;
}

export interface WeekContent {
  cohortId: string;
  week: number; // 1..8
  title: string;
  theme: string;
  summary: string;
  objectives: string[];
  readings: Reading[];
  videos: Video[];
  resources: Resource[];
  assessment: Question[];
  assignment?: Assignment;
  published: boolean;
  updatedAt: string;
}

export interface TriviaSettings {
  secondsPerQuestion: number;
  attemptsAllowed: number; // 1 = one shot; best attempt counts when > 1
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  revealAnswers: boolean; // show correct answers in the review after finishing
  pointsPerCorrect: number;
  speedBonus: number; // max extra points per correct answer for speed (0 = off)
}

export interface Trivia extends TriviaSettings {
  cohortId: string;
  week: number;
  title: string;
  opensAt: string; // ISO
  closesAt: string; // ISO
  questions: Question[];
  updatedAt: string;
}

export interface Signatory {
  id: string;
  name: string;
  title: string;
  signature?: string; // image URL or data URL (transparent PNG)
}

export interface CertificateSettings {
  heading: string; // "Certificate of Completion"
  programme: string;
  body: string; // supports {{name}} {{programme}} {{cohort}}
  cohort: string;
  issuer: string;
  logo?: string; // image URL or data URL
  signatories: Signatory[]; // 1-3
  passWeeks: number; // weeks that must be complete to unlock
}

export interface WeekProgress {
  readingsDone: number[]; // reading indexes
  videosDone: number[]; // video indexes
  assessmentScore?: number; // 0..100
  assessmentAt?: string;
}

export interface Submission {
  id: string;
  cohortId: string;
  userId: string;
  week: number;
  type: AssignmentType;
  text?: string;
  link?: string;
  submittedAt: string;
  status: "pending" | "reviewed";
  score?: number; // 0..10
  feedback?: string;
}

export interface TriviaAttempt {
  cohortId: string;
  userId: string;
  answers?: (number | null)[];
  week: number;
  correct: number;
  total: number;
  timeMs: number;
  points: number;
  at: string;
}

export type OpportunityType = "Internship" | "Hackathon" | "Scholarship" | "Event" | "Course" | "Job" | "Competition";

export interface Opportunity {
  id: string;
  title: string;
  org: string;
  type: OpportunityType;
  location: string;
  deadline?: string; // ISO date
  link: string;
  description: string;
  tags: string[];
  postedAt: string;
  featured?: boolean;
  cohortIds?: string[]; // audience; empty or missing = every cohort
}

export interface Spotlight {
  cohortId: string;
  week: number;
  userId: string;
  title: string; // "AI Lead of the Week"
  reason: string;
}

export interface EmailLog {
  id: string;
  cohortId?: string | null;
  subject: string;
  body: string;
  recipients: string[]; // user ids
  sentAt: string;
  sent?: number;
  failed?: { email: string; error: string }[];
  kind?: "manual" | "weekly" | "checkin";
  week?: number;
}

export interface Db {
  cohorts: Cohort[];
  users: User[];
  adminInvites: string[]; // emails that become admins when they sign up
  certificate: CertificateSettings;
  weeks: WeekContent[];
  trivia: Trivia[];
  progress: Record<string, Record<number, WeekProgress>>; // userId -> week -> progress
  submissions: Submission[];
  attempts: TriviaAttempt[];
  opportunities: Opportunity[];
  spotlights: Spotlight[];
  emails: EmailLog[];
  savedOpportunities: Record<string, string[]>; // userId -> opportunity ids
  attemptCounts?: Record<string, number>; // "userId:week" -> attempts used
  xp?: Record<string, number>; // server-computed XP (live mode)
  weeklyEmails?: { enabled: boolean };
  checkins?: import("./checkin-email.js").CheckinSettings;
  emailTemplates?: import("./message-library.js").LibraryMessage[];
}
