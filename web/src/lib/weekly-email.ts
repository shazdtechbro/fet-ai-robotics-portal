/*
  The weekly email every student in an active cohort receives on Monday morning.
  Pure function, shared by the admin preview (web) and the sender (api/src/weekly-email.ts is a copy).
*/

export type WeeklyEmailInput = {
  firstName: string;
  cohortName: string;
  week: number; // the week the cohort is in now
  content?: {
    title: string;
    summary: string;
    readings: { minutes: number }[];
    videos: unknown[];
    assessment: unknown[];
    assignment?: { title: string; dueDate: string };
  } | null;
  trivia?: { title: string; opensAt: string } | null;
  weeksDone: number;
  weeksReleased: number;
  progressPct: number;
  stepsLeftLastWeek: number; // 0 if last week is finished or there was no last week
  rankLine?: string; // from personalize.rankLine
};

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00+01:00` : iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });

export function weeklyEmail(i: WeeklyEmailInput): { subject: string; text: string; cta: { label: string; path: string } } {
  const c = i.content;
  const subject = c ? `Week ${i.week}: ${c.title}` : `Week ${i.week} of ${i.cohortName}`;
  const lines: string[] = [];
  lines.push(`Hi ${i.firstName},`);
  lines.push(`Welcome to week ${i.week} of ${i.cohortName}.`);
  if (c) {
    lines.push(`This week: ${c.title}. ${c.summary}`);
    const mins = c.readings.reduce((s, r) => s + (r.minutes || 0), 0);
    const steps: string[] = [];
    if (c.readings.length) steps.push(`${steps.length + 1}. Read: ${c.readings.length} short reading${c.readings.length === 1 ? "" : "s"} (about ${mins} minutes)`);
    if (c.videos.length) steps.push(`${steps.length + 1}. Watch: ${c.videos.length} video${c.videos.length === 1 ? "" : "s"}, right inside the portal`);
    if (c.assessment.length) steps.push(`${steps.length + 1}. Quiz: ${c.assessment.length} questions. Score 50% or more to pass, and you can retry`);
    if (c.assignment) steps.push(`${steps.length + 1}. Assignment: ${c.assignment.title}, due ${day(c.assignment.dueDate)}`);
    if (steps.length) lines.push(`Your path this week:\n${steps.join("\n")}`);
  } else {
    lines.push("This week's lessons are being finalised. We'll email you as soon as they're live.");
  }
  if (i.trivia) lines.push(`Trivia: ${i.trivia.title} opens ${day(i.trivia.opensAt)}. Speed and accuracy both count.`);
  if (i.weeksReleased > 0) {
    lines.push(`Your progress so far: ${i.weeksDone} of ${i.weeksReleased} released week${i.weeksReleased === 1 ? "" : "s"} complete (${i.progressPct}% of all steps).`);
  }
  if (i.rankLine) lines.push(i.rankLine);
  if (i.stepsLeftLastWeek > 0) {
    lines.push(`You have ${i.stepsLeftLastWeek} step${i.stepsLeftLastWeek === 1 ? "" : "s"} left from last week. Catch up when you can; everything you've done is saved.`);
  }
  lines.push("Keep building,\nThe AI & Robotics Bloc team");
  return { subject, text: lines.join("\n\n"), cta: { label: c ? `Open week ${i.week}` : "Open the portal", path: c ? `/app/weeks/${i.week}` : "/app" } };
}
