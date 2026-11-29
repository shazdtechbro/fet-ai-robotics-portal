/*
  Content guide for admins: a complete worked example of a week and a trivia round,
  plus prompts to have an AI assistant generate both in the exact JSON the portal accepts.
*/

export const EXAMPLE_WEEK = {
  week: 3,
  title: "How AI learns from data",
  theme: "How AI works",
  summary: "Every smart app you use learned from examples. This week you'll see how, and you'll spot where it can go wrong.",
  objectives: [
    "Explain what training data is, using an everyday example",
    "Describe the difference between training and testing a model",
    "Spot one way bias can enter a dataset",
  ],
  readings: [
    {
      title: "Data: the fuel of AI",
      minutes: 6,
      body: "## Start with a question\nHow does your bank know a transfer looks suspicious before you do? It has seen millions of normal transfers, so the unusual one stands out.\n\n## Learning from examples\nAn AI model learns patterns from **training data**: examples where we already know the answer.\n\n- Emails labelled spam or not spam\n- Photos labelled cat or not cat\n- Bus trips labelled with how long they took\n\n> More good examples usually beat a cleverer model with poor data.\n\n## Try this\nWrite down three examples you would need to teach a model to recognise a danfo bus.",
    },
    {
      title: "Training versus testing",
      minutes: 5,
      body: "## Why we hold some data back\nIf you only revise past questions you've memorised, you might pass a mock exam without understanding the topic. Models can do the same thing, which is called **overfitting**.\n\nSo we split the data:\n\n1. **Training set:** the examples the model learns from\n2. **Test set:** fresh examples it has never seen, used to check it really learned\n\n## Try this\nYou have 1,000 labelled photos. How many would you keep back for testing, and why?",
    },
  ],
  videos: [
    { title: "How machines learn", youtube: "https://www.youtube.com/watch?v=R9OHn5ZF4Uo", duration: "8:01", description: "A visual, jargon-free tour of how machine learning finds patterns." },
  ],
  resources: [
    { label: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course" },
  ],
  assessment: [
    {
      prompt: "A spam filter learns from thousands of emails already marked as spam or not spam. What are those emails called?",
      options: ["Test data", "Training data", "Output data", "Random data"],
      answer: 1,
      explanation: "Labelled examples the model learns from are training data.",
    },
    {
      prompt: "Why do we keep a test set the model never sees during training?",
      options: ["To make training faster", "To save storage", "To check the model works on new examples", "Because the test set is wrong"],
      answer: 2,
      explanation: "Unseen data shows whether the model learned real patterns or just memorised.",
    },
  ],
  assignment: {
    type: "explain",
    title: "Explain training data to a friend",
    instructions: "In 150 to 250 words, explain what training data is using one example from everyday life in Lagos. Say what the examples are, what the labels are, and one way the data could be unfair. Submit your text, and a link if you also posted it.",
    dueDate: "2027-01-24",
    submission: "text+link",
  },
  published: true,
};

export const EXAMPLE_TRIVIA = {
  week: 3,
  title: "Week 3 Speed Round",
  secondsPerQuestion: 20,
  attemptsAllowed: 1,
  shuffleQuestions: true,
  shuffleOptions: false,
  revealAnswers: true,
  pointsPerCorrect: 100,
  speedBonus: 50,
  opensAt: "2027-01-22T18:00:00+01:00",
  closesAt: "2027-01-24T23:59:00+01:00",
  questions: [
    { prompt: "Labelled examples a model learns from are called…", options: ["Test data", "Training data", "Noise", "Metadata"], answer: 1, explanation: "Training data teaches the model." },
    { prompt: "A model that memorises its training data but fails on new data is…", options: ["Overfitting", "Underpaid", "Encrypted", "Compiled"], answer: 0 },
  ],
};

/** Plain-English map of the week JSON, section by section. */
export const WEEK_SECTIONS: { name: string; key: string; what: string; rules: string[] }[] = [
  { name: "Basics", key: "week, title, theme, summary", what: "Which week this is and how it's introduced on the week card.", rules: ["week is a number from 1 to 8 (set automatically from the tab you upload into)", "summary is 1 to 2 sentences that make a student want to start"] },
  { name: "Objectives", key: "objectives[]", what: "What students can do by the end of the week. Shown as a checklist.", rules: ["3 to 4 items", "Start each with a verb: Explain, Build, Spot, Compare"] },
  { name: "Readings", key: "readings[]", what: "Step 1 for students. Each reading has a title, minutes to read, and a body.", rules: ["2 to 3 readings, 4 to 8 minutes each", "body supports simple formatting: ## heading, **bold**, - bullet, 1. numbered, > key takeaway, [link](https://...)", "Use \\n for a new line and \\n\\n for a new paragraph inside the JSON string"] },
  { name: "Videos", key: "videos[]", what: "Step 2. YouTube videos that play inside the portal.", rules: ["youtube is a full YouTube link or the 11-character video ID", "duration is mm:ss, e.g. 8:01", "Check every link before publishing: the preview shows a thumbnail; a grey thumbnail means a wrong link"] },
  { name: "Quiz", key: "assessment[]", what: "Step 3. Multiple-choice questions graded on the server. Students need 50% to complete the step and can retry.", rules: ["5 to 8 questions, usually 4 options each (2 to 6 allowed)", "answer is the position of the correct option counting from 0: first option = 0, second = 1, third = 2, fourth = 3", "explanation is shown after they submit, so make it teach"] },
  { name: "Assignment", key: "assignment", what: "Step 4. One practical task submitted on the portal and reviewed by the team.", rules: ["type is explain, post, film or build", "submission is text, link or text+link", "dueDate is YYYY-MM-DD", "Instructions should say exactly what to hand in and what good looks like"] },
  { name: "Resources", key: "resources[]", what: "Optional extra links for curious students.", rules: ["2 to 4 free, reputable links with a short label"] },
  { name: "Publishing", key: "published", what: "true makes the week visible to students right away; false saves it as a draft.", rules: ["You can also publish or unpublish later from the Week content page"] },
];

type WeekPromptInput = { week: number; topic: string; phase: string; goals: string; dueDate: string; cohortName?: string };

export function weekPrompt(i: WeekPromptInput) {
  return `You are an expert instructional designer and AI and robotics educator. Write one week of learning content for undergraduate students at the University of Lagos, Nigeria, in the AI & Robotics Bloc's 8-week programme${i.cohortName ? ` (${i.cohortName})` : ""}. Students come from every faculty, many are complete beginners, and most read on their phones.

WEEK DETAILS
- Week number: ${i.week}
- Topic: ${i.topic || "[write the topic here]"}
- Phase of the programme: ${i.phase || "[e.g. AI foundations]"}
- Learning goals: ${i.goals || "[optional: what students should be able to do afterwards]"}
- Assignment due date: ${i.dueDate || "[YYYY-MM-DD]"}

HOW STUDENTS USE THIS
Students go through the week in order: (1) read the readings, (2) watch the videos, (3) take the quiz and score at least 50%, (4) complete and submit the assignment. Write every part so it builds on the one before.

OUTPUT FORMAT
Return ONLY valid JSON, with no markdown code fences and no commentary before or after. It must match this structure exactly:
{
  "week": ${i.week},
  "title": "string, a short, specific title",
  "theme": "string, the phase name",
  "summary": "string, 1 to 2 sentences that make a student want to start",
  "objectives": ["3 to 4 strings, each starting with a verb"],
  "readings": [ { "title": "string", "minutes": number, "body": "string using the formatting rules below" } ],
  "videos": [ { "title": "string", "youtube": "https://www.youtube.com/watch?v=VIDEO_ID", "duration": "mm:ss", "description": "string, one sentence on why it is worth watching" } ],
  "resources": [ { "label": "string", "url": "https://..." } ],
  "assessment": [ { "prompt": "string", "options": ["string", "string", "string", "string"], "answer": number, "explanation": "string" } ],
  "assignment": { "type": "explain | post | film | build", "title": "string", "instructions": "string", "dueDate": "${i.dueDate || "YYYY-MM-DD"}", "submission": "text | link | text+link" },
  "published": false
}

CONTENT RULES
1. Readings: write 2 to 3 readings, each 4 to 8 minutes long (about 200 words per minute). Open with a hook or question. Use short paragraphs and everyday Nigerian examples (Lagos traffic, danfo buses, bank alerts, mobile money, Jumia deliveries, power outages, farming, Yoruba, Igbo and Hausa translation). Define every technical term the first time you use it. End each reading with a short "Try this" activity a student can do in five minutes.
2. Formatting inside "body": use "## " for headings, "**bold**" for key terms, "- " for bullets, "1. " for numbered steps, "> " for one key takeaway per reading, and [label](https://link) for links. Use \\n for a line break and \\n\\n between paragraphs. No HTML.
3. Videos: include 1 to 3 real, publicly available YouTube videos from reputable channels (for example 3Blue1Brown, CrashCourse, Google, IBM Technology, MIT OpenCourseWare, Computerphile, Code.org). Only include a video if you are confident the exact URL exists. Never invent video IDs. Give the true duration.
4. Quiz: write 5 to 8 multiple-choice questions that test understanding, not memory of a phrase. Each has exactly 4 options and exactly one correct answer. "answer" is the 0-based position of the correct option (first = 0, second = 1, third = 2, fourth = 3). Vary which position is correct. Wrong options must be plausible. Each "explanation" says in 1 to 2 sentences why the right answer is right.
5. Assignment: one practical task a student can finish in 60 to 90 minutes using only a phone. Say exactly what to hand in, how long it should be, and what a strong submission includes. Pick the type that fits: explain (written explanation), post (social media post, submitted as a link), film (short video, submitted as a link) or build (a small project or hands-on task).
6. Resources: 2 to 4 free, reputable links (official docs, university courses, well-known organisations).
7. Tone: warm, clear, encouraging and confident. Make it feel achievable and interesting, with a sense of discovery. Use British English. No hype, no emojis, no filler phrases.
8. Punctuation: do not use em dashes or en dashes anywhere. Use commas, colons, full stops or brackets instead.

BEFORE YOU ANSWER, CHECK
- The JSON parses, with straight double quotes and no trailing commas.
- Every "answer" index points to the correct option.
- There are no em dashes or en dashes.
- Every video URL is real and the durations are accurate.
- Reading lengths match the "minutes" values.
Then output the JSON only.`;
}

type TriviaPromptInput = { week: number; topic: string; count: number; difficulty: string; opensAt: string; closesAt: string };

export function triviaPrompt(i: TriviaPromptInput) {
  return `You are writing a fast, fun timed trivia round for university students in Nigeria who have just finished a week of an introductory AI and robotics course.

ROUND DETAILS
- Week: ${i.week}
- Topic covered this week: ${i.topic || "[write the week's topic here]"}
- Number of questions: ${i.count}
- Difficulty: ${i.difficulty}
- Opens: ${i.opensAt || "[ISO date-time with +01:00, e.g. 2027-01-22T18:00:00+01:00]"}
- Closes: ${i.closesAt || "[ISO date-time with +01:00]"}

OUTPUT FORMAT
Return ONLY valid JSON, with no markdown code fences and no commentary. It must match this structure exactly:
{
  "week": ${i.week},
  "title": "Week ${i.week} Speed Round",
  "secondsPerQuestion": 20,
  "attemptsAllowed": 1,
  "shuffleQuestions": true,
  "shuffleOptions": false,
  "revealAnswers": true,
  "pointsPerCorrect": 100,
  "speedBonus": 50,
  "opensAt": "${i.opensAt || "YYYY-MM-DDTHH:MM:00+01:00"}",
  "closesAt": "${i.closesAt || "YYYY-MM-DDTHH:MM:00+01:00"}",
  "questions": [ { "prompt": "string", "options": ["string", "string", "string", "string"], "answer": number, "explanation": "string" } ]
}

RULES
1. Questions must be answerable in under 20 seconds: short prompts, short options.
2. Exactly one correct option per question. "answer" is its 0-based position (first = 0, second = 1, third = 2, fourth = 3). Vary which position is correct.
3. Mix recall, quick reasoning and one or two playful questions with Nigerian everyday examples.
4. Wrong options should be plausible, never silly or offensive.
5. Each "explanation" is one short sentence.
6. Use British English. Do not use em dashes or en dashes anywhere.

Before answering, check the JSON parses, every answer index is correct, and there are exactly ${i.count} questions. Then output the JSON only.`;
}
