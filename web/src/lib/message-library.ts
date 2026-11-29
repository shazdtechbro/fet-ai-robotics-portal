/* Saved messages admins can pick, edit and send. Every one is personalised per student. */

export type LibraryMessage = { id: string; name: string; subject: string; body: string };

export const DEFAULT_LIBRARY: LibraryMessage[] = [
  {
    id: "lb-standings", name: "Leaderboard update",
    subject: "{{first_name}}, here's where you stand",
    body: "Hi {{first_name}},\n\nQuick leaderboard update from {{sender_name}}.\n\n{{rank_line}}\n\nYour next step is to {{next_step}}. A reading is worth 10 XP, a video 15 and the quiz up to 50, so one focused evening can change your position.\n\nGo get it,\n{{signature}}",
  },
  {
    id: "lb-week-live", name: "New week is live",
    subject: "Week {{week}} is live: {{week_title}}",
    body: "Hey {{first_name}},\n\nWeek {{week}} just opened, and it's a good one: {{week_title}}.\n\nHere's the plan: read first, then watch the videos, take the quiz, and finish with the assignment, due {{due_date}}. Most people get through it in about an hour.\n\n{{rank_line}}\n\nStart early this week and you'll feel the difference.\n\n{{signature}}",
  },
  {
    id: "lb-due-soon", name: "Assignment due soon",
    subject: "{{first_name}}, your week {{week}} assignment is due {{due_date}}",
    body: "Hi {{first_name}},\n\nFriendly reminder from {{sender_name}}: the week {{week}} assignment is due {{due_date}}.\n\nYou're {{progress}}% through what's been released so far, and your next step is to {{next_step}}.\n\nA submitted assignment is worth 50 XP straight away, plus up to 50 more when we review it. That's the biggest jump on the leaderboard you can make this week.\n\n{{signature}}",
  },
  {
    id: "lb-trivia", name: "Trivia is open",
    subject: "Trivia is open, {{first_name}}. Ready?",
    body: "Hey {{first_name}},\n\nThis week's timed trivia is open. A few quick questions, 20 seconds each, and speed earns you bonus points.\n\n{{rank_line}}\n\nTip: do this week's readings and videos first. The questions come straight from them.\n\nGood luck,\n{{signature}}",
  },
  {
    id: "lb-weekend", name: "Weekend catch-up",
    subject: "A quiet weekend is perfect for catching up, {{first_name}}",
    body: "Hi {{first_name}},\n\nNo lectures, no rush. If the week got away from you, this weekend is your chance.\n\nYou have {{steps_left}} steps left, and the next one is to {{next_step}}. Everything you've done so far is saved, so you're picking up, not starting over.\n\n{{rank_line}}\n\nSee you on the portal,\n{{signature}}",
  },
  {
    id: "lb-halfway", name: "Halfway there",
    subject: "{{first_name}}, you're {{progress}}% of the way",
    body: "Hey {{first_name}},\n\nI just looked at your progress: {{progress}}% of everything released so far. That's real work, and I wanted you to know someone noticed.\n\n{{rank_line}}\n\nKeep the streak going. Your next step is to {{next_step}}.\n\nProud of you,\n{{signature}}",
  },
  {
    id: "lb-miss-you", name: "We miss you",
    subject: "We haven't seen you in a while, {{first_name}}",
    body: "Hi {{first_name}},\n\nIt's {{sender_name}}. I noticed you've been quiet on the portal, and I wanted to check you're okay. Student life gets busy, and that's normal.\n\nYou don't have to catch up on everything at once. Just one step today: {{next_step}}. It takes about ten minutes.\n\nIf something is getting in the way, just reply to this email. I read every one.\n\n{{signature}}",
  },
  {
    id: "lb-shoutout", name: "Big week for the cohort",
    subject: "Big week for {{cohort}}, {{first_name}}",
    body: "Hey {{first_name}},\n\nWhat a week for {{cohort}}. Submissions are coming in, the trivia board is moving, and the questions in the WhatsApp group have been brilliant.\n\n{{rank_line}}\n\nThis week is all about {{week_title}}. Jump in, ask questions, and help each other out. That's how a bloc gets strong.\n\n{{signature}}",
  },
];
