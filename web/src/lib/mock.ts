import { DEFAULT_CHECKINS } from "./checkin-email";
import type { CertificateSettings, Cohort, Db, Opportunity, Question, Submission, TriviaAttempt, TriviaSettings, User, WeekContent, WeekProgress } from "./types";

export const PROGRAM = {
  name: "AI & Robotics Bloc",
  org: "Forum for Emerging Technology",
  school: "University of Lagos",
  weeks: 8,
  certificatePassMark: 70, // % of requirements
};

export const JOURNEY = [
  { week: 1, phase: "AI foundations", title: "What is AI, really?" },
  { week: 2, phase: "AI foundations", title: "AI in everyday life & responsible use" },
  { week: 3, phase: "How AI works", title: "Data: the fuel of AI" },
  { week: 4, phase: "How AI works", title: "Prompts & how AI systems think" },
  { week: 5, phase: "Robotics", title: "Sensors: how robots sense" },
  { week: 6, phase: "Robotics", title: "Automation & hands-on exploration" },
  { week: 7, phase: "Build", title: "Build or improve a small project" },
  { week: 8, phase: "Share", title: "Share what you learned & reflect" },
];

// Demo dates are relative to "now" so relative times ("2d ago", "5 days left") always read correctly.
const DAY = 86400000;
const ago = (days: number, hour = 12) => { const d = new Date(Date.now() - days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

// Deterministic PRNG so the demo looks the same on every load
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const q = (id: string, prompt: string, options: string[], answer: number, explanation?: string): Question => ({ id, prompt, options, answer, explanation });

const WEEK1: WeekContent = {
  cohortId: "c_1",
  week: 1,
  title: "What is AI, really?",
  theme: "AI foundations",
  summary: "Cut through the hype. Learn what artificial intelligence is, what it is not, and where you already meet it every day.",
  objectives: ["Define artificial intelligence in your own words", "Tell AI apart from ordinary programmed rules", "Name 3 places you use AI every day"],
  readings: [
    {
      title: "AI without the hype",
      minutes: 6,
      body: "## So what is AI?\nArtificial intelligence helps computers do tasks that usually need **human-like abilities**: recognising patterns, understanding language, or making predictions.\n\n## What AI is not\n- It is not magic\n- It is not always a robot\n- It does not \"think\" the way people do\n\n> Many robots simply follow programmed rules. That is automation, not AI.\n\n## Where you meet it\nYour phone's face unlock, Google Maps traffic estimates, the spam folder in your email, and the songs Spotify suggests are all AI at work.",
    },
    {
      title: "Rules vs. learning",
      minutes: 4,
      body: "## Two ways to make a computer smart\n**Rules:** a programmer writes every step. *If the temperature is above 30°C, turn on the fan.*\n\n**Learning:** the computer studies thousands of examples and finds the pattern itself. *Here are 10,000 photos of cats; figure out what makes a cat a cat.*\n\nModern AI mostly uses the second approach, called **machine learning**.",
    },
  ],
  videos: [
    { title: "How machines learn", youtubeId: "R9OHn5ZF4Uo", duration: "8:01", description: "A friendly, visual explanation of how machine learning works." },
    { title: "But what is a neural network?", youtubeId: "aircAruvnKk", duration: "18:40", description: "Go one level deeper with this beautifully animated explainer." },
  ],
  resources: [
    { label: "Elements of AI (free course)", url: "https://www.elementsofai.com/" },
    { label: "Google: AI for everyone", url: "https://ai.google/education/" },
  ],
  assessment: [
    q("w1a1", "Which of these best describes artificial intelligence?", ["A robot that looks human", "Computers performing tasks that usually need human-like abilities", "Any computer program", "The internet"], 1, "AI is about abilities like recognising patterns or language, not about looks."),
    q("w1a2", "A fan that turns on when it's above 30°C is an example of…", ["Machine learning", "Programmed rules (automation)", "A neural network", "Generative AI"], 1, "It follows a fixed rule written by a person."),
    q("w1a3", "Which everyday app uses AI?", ["A calculator", "Your email spam filter", "A torchlight app", "A stopwatch"], 1),
    q("w1a4", "Machine learning means the computer…", ["Learns patterns from examples", "Is controlled by a remote", "Never makes mistakes", "Has feelings"], 0),
  ],
  assignment: {
    type: "explain",
    title: "Explain AI to your younger sibling",
    instructions: "In 150–250 words, explain what AI is to a 12-year-old using one example from everyday life in Lagos. Avoid jargon. Submit your text and (optionally) a link if you posted it anywhere.",
    dueDate: inDays(2),
    submission: "text+link",
  },
  published: true,
  updatedAt: ago(9),
};

const WEEK2: WeekContent = {
  cohortId: "c_1",
  week: 2,
  title: "AI in everyday life & responsible use",
  theme: "AI foundations",
  summary: "From ride-hailing to fraud alerts, see AI working around you, and learn to use it honestly, safely and fairly.",
  objectives: ["Spot AI in apps you already use", "Explain bias with a simple example", "Use AI tools responsibly for school work"],
  readings: [
    {
      title: "AI around Lagos",
      minutes: 5,
      body: "## Look around\n- **Ride-hailing apps** predict prices and arrival times\n- **Banks** flag unusual transactions as possible fraud\n- **Translation apps** convert Yoruba, Igbo and Hausa to English\n\nEach one learns from huge amounts of data.",
    },
    {
      title: "Using AI responsibly",
      minutes: 6,
      body: "## Three golden rules\n1. **Be honest.** If AI helped you, say so.\n2. **Check facts.** AI can sound confident and still be wrong.\n3. **Protect privacy.** Never paste personal data you would not share publicly.\n\n> AI is a tool. You are still responsible for what you submit.\n\n## Bias\nIf a model learns from data that leaves some people out, its answers can be unfair to them. Good builders test for this.",
    },
  ],
  videos: [{ title: "How machines learn (revisit)", youtubeId: "R9OHn5ZF4Uo", duration: "8:01", description: "Watch again with bias in mind: where could the training data go wrong?" }],
  resources: [{ label: "UNESCO: Ethics of AI", url: "https://www.unesco.org/en/artificial-intelligence/recommendation-ethics" }],
  assessment: [
    q("w2a1", "AI gives you a confident answer. What should you do?", ["Submit it immediately", "Check it against reliable sources", "Delete it", "Share it everywhere"], 1),
    q("w2a2", "Bias in AI often comes from…", ["Too much electricity", "Training data that leaves people out", "Using a laptop", "Fast internet"], 1),
    q("w2a3", "Which is responsible AI use for an assignment?", ["Copy AI output as your own", "Use AI for ideas and say you used it", "Ask AI to impersonate a lecturer", "Paste your friend's personal data"], 1),
  ],
  assignment: {
    type: "post",
    title: "Spot AI in the wild",
    instructions: "Post on LinkedIn, X or Instagram about one AI system you use daily and one risk it carries. Tag #FETAIBloc. Submit the post link and a one-line summary.",
    dueDate: inDays(6),
    submission: "text+link",
  },
  published: true,
  updatedAt: ago(2),
};

const NAMES = [
  "Adaeze Okafor", "Tunde Bakare", "Fatima Bello", "Chinedu Eze", "Aisha Mohammed", "Emeka Nwosu", "Zainab Yusuf", "Oluwaseun Adeyemi",
  "Ngozi Obi", "Ibrahim Lawal", "Temitope Adebayo", "Kelechi Uche", "Halima Sani", "Damilola Ogunleye", "Ifeanyi Okeke", "Bisola Akande",
  "Musa Abubakar", "Chiamaka Nnaji", "Segun Ojo", "Amaka Igwe", "Yusuf Danjuma", "Funmilayo Alabi", "Obinna Chukwu", "Kemi Ajayi",
];
const DEPTS = ["Computer Science", "Electrical Engineering", "Mechanical Engineering", "Mathematics", "Systems Engineering", "Physics", "Economics", "Mass Communication", "Biochemistry", "Architecture"];
const LEVELS = ["100L", "200L", "300L", "400L", "500L"];

export const DEFAULT_TRIVIA_SETTINGS: TriviaSettings = {
  secondsPerQuestion: 20,
  attemptsAllowed: 1,
  shuffleQuestions: true,
  shuffleOptions: false,
  revealAnswers: true,
  pointsPerCorrect: 100,
  speedBonus: 50,
};

export const DEFAULT_CERTIFICATE: CertificateSettings = {
  heading: "Certificate of Completion",
  programme: "AI & Robotics Bloc Learning Programme",
  body: "This certifies that {{name}} has successfully completed the eight-week {{programme}}, covering AI foundations, how AI systems work, robotics and sensors, and a practical build project.",
  cohort: "",
  issuer: "Forum for Emerging Technology, University of Lagos",
  signatories: [{ id: "sig_1", name: "Sanni Shazily Oladipupo", title: "Bloc Head, AI & Robotics" }],
  passWeeks: 6,
};

export const ADMIN_ID = "u_admin";
export const COHORT_1 = "c_1";
export const COHORT_2 = "c_2";

/** Demo: Cohort 1 is mid-programme, Cohort 2 is enrolling now and starts in a few weeks. */
function seedCohorts(): Cohort[] {
  const monday = (offsetDays: number) => { const d = new Date(Date.now() + offsetDays * DAY); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  return [
    { id: COHORT_1, name: "Cohort 1", startDate: monday(-10), weeks: 8, enrolmentOpen: false, code: "AIR-C1", archived: false, createdAt: ago(40) },
    { id: COHORT_2, name: "Cohort 2", startDate: monday(35), weeks: 8, enrolmentOpen: true, code: "AIR-C2", archived: false, createdAt: ago(3) },
  ];
}
export const DEMO_STUDENT_ID = "u_1";

function seedUsers(): User[] {
  const r = rng(7);
  const admin: User = {
    id: ADMIN_ID, name: "Sanni Shazily Oladipupo", email: "admin@fet.unilag", whatsapp: "+2348000000000",
    department: "Bloc Head", level: "Lead", avatar: "initials", role: "admin", joinedAt: ago(30, 9), cohortId: null,
  };
  const students = NAMES.map((name, i): User => {
    const [first, last] = name.split(" ");
    return {
      id: `u_${i + 1}`,
      name,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@live.unilag.edu.ng`,
      whatsapp: `+234${["803", "806", "813", "816", "703", "706", "810", "814", "903", "906"][i % 10]}${String(Math.floor(r() * 9_000_000) + 1_000_000)}`,
      department: DEPTS[Math.floor(r() * DEPTS.length)],
      level: LEVELS[Math.floor(r() * LEVELS.length)],
      // Demo data never guesses identity: initials or a character only. Real students pick their own.
      avatar: ["initials", "initials", "robot", "initials", "owl", "initials", "alien", "initials", "fox", "initials", "cat", "initials"][i % 12],
      role: "student",
      bio: i === 0 ? "Curious about robots that help farmers. Learning Python." : undefined,
      joinedAt: ago(14 - (i % 4), 10 + (i % 8)),
      cohortId: i < 20 ? COHORT_1 : COHORT_2,
    };
  });
  return [admin, ...students];
}

function seedActivity(users: User[]) {
  const r = rng(42);
  const progress: Db["progress"] = {};
  const submissions: Submission[] = [];
  const attempts: TriviaAttempt[] = [];
  users.filter((u) => u.role === "student" && u.cohortId === COHORT_1).forEach((u, i) => {
    const engagement = i === 0 ? 0.9 : r(); // demo student is quite active
    const p: Record<number, WeekProgress> = {};
    if (engagement > 0.15) {
      p[1] = {
        readingsDone: engagement > 0.3 ? [0, 1] : [0],
        videosDone: engagement > 0.4 ? [0, 1] : engagement > 0.25 ? [0] : [],
        assessmentScore: engagement > 0.35 ? [50, 75, 75, 100][Math.floor(r() * 4)] : undefined,
        assessmentAt: ago(1 + Math.floor(r() * 6), 19),
      };
      if (engagement > 0.45) {
        submissions.push({
          id: `s_${u.id}_1`, cohortId: COHORT_1, userId: u.id, week: 1, type: "explain",
          text: "AI is like a very fast student that learns from examples. When you open Google Maps in Lagos traffic, it has studied millions of trips to guess how long Third Mainland Bridge will take…",
          submittedAt: ago(1 + (i % 4), 15),
          status: engagement > 0.7 ? "reviewed" : "pending",
          score: engagement > 0.7 ? 7 + Math.floor(r() * 4) : undefined,
          feedback: engagement > 0.7 ? "Clear and relatable example. Nice work!" : undefined,
        });
      }
      if (engagement > 0.3) {
        const total = 8;
        const correct = Math.min(total, Math.max(2, Math.round(engagement * total + (r() - 0.5) * 2)));
        const timeMs = Math.round((60 + r() * 90) * 1000);
        attempts.push({ cohortId: COHORT_1, userId: u.id, week: 1, correct, total, timeMs, points: triviaPoints(correct, total, timeMs, 20), at: ago(1 + (i % 3), 20) });
      }
    }
    if (engagement > 0.6 && i !== 0) {
      p[2] = { readingsDone: [0], videosDone: engagement > 0.75 ? [0] : [] };
    }
    if (i === 0) p[2] = { readingsDone: [0], videosDone: [] };
    progress[u.id] = p;
  });
  return { progress, submissions, attempts };
}

/** Points: pointsPerCorrect per correct answer + up to speedBonus per correct answer for speed. */
export function triviaPoints(correct: number, total: number, timeMs: number, secondsPerQ: number, pointsPerCorrect = 100, speedBonus = 50) {
  const maxMs = total * secondsPerQ * 1000;
  const speed = Math.max(0, 1 - timeMs / maxMs);
  return Math.round(correct * pointsPerCorrect + correct * speedBonus * speed);
}

const OPPS: Opportunity[] = [
  { id: "o1", title: "Google Developer Student Clubs Lead 2027", org: "Google for Developers", type: "Competition", location: "Remote · Nigeria", deadline: inDays(47), link: "https://developers.google.com/community/gdsc", description: "Lead a developer community on campus, get mentorship from Google and run hands-on workshops.", tags: ["Leadership", "Community"], postedAt: ago(6), featured: true },
  { id: "o2", title: "Data Science Nigeria AI Bootcamp", org: "Data Science Nigeria", type: "Course", location: "Lagos · Hybrid", deadline: inDays(21), link: "https://www.datasciencenigeria.org/", description: "An intensive bootcamp on machine learning foundations with Nigerian datasets.", tags: ["Machine Learning", "Free"], postedAt: ago(5) },
  { id: "o3", title: "Robotics Hackathon: Smart Farming", org: "FET UNILAG", type: "Hackathon", location: "UNILAG Main Auditorium", deadline: inDays(56), link: "https://example.com/fet-hackathon", description: "48 hours to prototype a sensor-driven solution for Nigerian farmers. Teams of 3–5.", tags: ["Robotics", "Prizes"], postedAt: ago(4), featured: true },
  { id: "o4", title: "AI Research Internship", org: "Lagos AI Lab", type: "Internship", location: "Yaba, Lagos", deadline: inDays(64), link: "https://example.com/internship", description: "3-month paid internship for 300L+ students interested in computer vision.", tags: ["Paid", "Computer Vision"], postedAt: ago(3) },
  { id: "o5", title: "MTN Foundation Science & Tech Scholarship", org: "MTN Foundation", type: "Scholarship", location: "Nationwide", deadline: inDays(12), link: "https://www.mtnonline.com/foundation/", description: "Scholarship for 200L+ students in STEM courses at Nigerian public universities.", tags: ["Funding", "STEM"], postedAt: ago(2) },
];

export function seedDb(): Db {
  const users = seedUsers();
  const { progress, submissions, attempts } = seedActivity(users);
  const cohorts = seedCohorts();
  return {
    cohorts,
    users,
    adminInvites: [],
    certificate: DEFAULT_CERTIFICATE,
    // Cohort 2 starts with a copy of Cohort 1's week 1, still a draft.
    weeks: [WEEK1, WEEK2, { ...WEEK1, cohortId: COHORT_2, published: false }],
    trivia: [
      {
        ...DEFAULT_TRIVIA_SETTINGS,
        cohortId: COHORT_1,
        week: 1, title: "Week 1 Speed Round",
        opensAt: ago(3, 18), closesAt: new Date(Date.now() + 4 * DAY).toISOString(),
        updatedAt: ago(4),
        questions: [
          q("t1", "What does AI stand for?", ["Automatic Internet", "Artificial Intelligence", "Advanced Integration", "Applied Information"], 1),
          q("t2", "Which of these learns from examples?", ["A light switch", "Machine learning model", "A printed book", "A ruler"], 1),
          q("t3", "Face unlock on your phone uses…", ["Pattern recognition", "Solar power", "Bluetooth only", "A calculator"], 0),
          q("t4", "A robot that follows fixed steps without learning is using…", ["Programmed rules", "Deep learning", "Generative AI", "Telepathy"], 0),
          q("t5", "Which app suggests what to watch next?", ["Netflix / YouTube", "Calculator", "Clock", "Torch"], 0),
          q("t6", "Robotics combines machines, sensors and…", ["Software", "Paint", "Paper", "Music"], 0),
          q("t7", "A robot's camera is an example of a…", ["Sensor", "Battery", "Motor", "Wheel"], 0),
          q("t8", "True or false: all robots use AI.", ["True", "False"], 1, "Many robots simply follow programmed rules."),
        ],
      },
    ],
    progress,
    submissions,
    attempts,
    opportunities: OPPS,
    spotlights: [{ cohortId: COHORT_1, week: 1, userId: "u_3", title: "AI Lead of the Week", reason: "Top trivia score and the clearest Week 1 explanation." }],
    emails: [],
    savedOpportunities: { [DEMO_STUDENT_ID]: ["o3"] },
    weeklyEmails: { enabled: true },
    checkins: DEFAULT_CHECKINS,
  };
}
