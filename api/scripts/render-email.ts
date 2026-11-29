/* Renders sample emails to HTML files so the design can be checked in a browser. Usage: tsx scripts/render-email.ts <outDir> */
import { writeFileSync } from "node:fs";
import { emailHtml } from "../src/mail.js";
import { DEFAULT_LIBRARY } from "../src/message-library.js";
import { personalVars, rankInfo, fillTemplate } from "../src/personalize.js";

const out = process.argv[2] ?? ".";
const board = Array.from({ length: 24 }, (_, i) => ({ id: `u${i + 1}`, xp: 520 - i * 18 }));
const vars = (id: string) => personalVars({ firstName: "Adaeze", name: "Adaeze Okafor", cohort: "Cohort Awojobi", week: 3, weekTitle: "How AI learns from data", dueDate: "2027-01-24", progress: 64, stepsLeft: 4, nextStep: 'take the week 3 quiz', rank: rankInfo(board, id), senderName: "Sanni", senderTitle: "Bloc Head, AI & Robotics Bloc" });
for (const [file, msgId, user] of [["lower", "lb-standings", "u12"], ["first", "lb-standings", "u1"], ["week", "lb-week-live", "u3"]] as const) {
  const m = DEFAULT_LIBRARY.find((x) => x.id === msgId)!;
  const v = vars(user);
  writeFileSync(`${out}/email-${file}.html`, emailHtml(fillTemplate(m.body, v), { label: "Open the portal", url: "https://web-y2wk.vercel.app/app" }));
  console.log(file, "|", fillTemplate(m.subject, v), "|", v.rank_line);
}
