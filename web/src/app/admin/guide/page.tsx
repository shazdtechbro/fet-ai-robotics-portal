"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Select, Tabs, Textarea } from "@/components/ui";
import { downloadJson } from "@/components/json-uploader";
import { toast } from "@/components/ui/toast";
import { useCohort } from "@/lib/store";
import { weekDate } from "@/lib/cohorts";
import { JOURNEY } from "@/lib/mock";
import { TRIVIA_FIELD_DOCS } from "@/lib/schemas";
import { EXAMPLE_TRIVIA, EXAMPLE_WEEK, WEEK_SECTIONS, triviaPrompt, weekPrompt } from "@/lib/content-guide";

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="tonal" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); toast("Copied"); setTimeout(() => setDone(false), 2000); }
      catch { toast("Couldn't copy. Select the text and copy it manually.", "error"); }
    }}>{done ? <Check className="size-4" /> : <Copy className="size-4" />} {done ? "Copied" : label}</Button>
  );
}

const STEPS = [
  "Fill in the week details below",
  "Copy the prompt",
  "Paste it into ChatGPT, Claude or Gemini and send",
  "Copy the JSON it returns",
  "Upload it on the Week content page (or Trivia & quizzes)",
  "Check the preview, especially the video thumbnails, then publish",
];

const isoLocal = (d: Date) => { const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const toOffset = (local: string) => (local ? `${local}:00+01:00` : "");

export default function GuidePage() {
  const cohort = useCohort();
  const [tab, setTab] = useState<"week" | "trivia">("week");
  const [week, setWeek] = useState(1);
  const j = JOURNEY.find((x) => x.week === week)!;
  const planned = cohort ? weekDate(cohort, week) : null;
  const suggestedDue = planned ? new Date(new Date(planned).getTime() + 6 * 86400000).toISOString().slice(0, 10) : "";
  const [topic, setTopic] = useState(j.title);
  const [phase, setPhase] = useState(j.phase);
  const [goals, setGoals] = useState("");
  const [due, setDue] = useState(suggestedDue);
  const [count, setCount] = useState(8);
  const [difficulty, setDifficulty] = useState("Mostly easy, a few medium");
  const fri = planned ? new Date(new Date(planned).getTime() + 4 * 86400000 + 18 * 3600000) : null;
  const [opens, setOpens] = useState(fri ? isoLocal(fri) : "");
  const [closes, setCloses] = useState(fri ? isoLocal(new Date(fri.getTime() + 54 * 3600000 - 60000)) : "");

  function pickWeek(w: number) {
    const jj = JOURNEY.find((x) => x.week === w)!;
    setWeek(w); setTopic(jj.title); setPhase(jj.phase);
    const pd = cohort ? weekDate(cohort, w) : null;
    setDue(pd ? new Date(new Date(pd).getTime() + 6 * 86400000).toISOString().slice(0, 10) : "");
    const f = pd ? new Date(new Date(pd).getTime() + 4 * 86400000 + 18 * 3600000) : null;
    setOpens(f ? isoLocal(f) : ""); setCloses(f ? isoLocal(new Date(f.getTime() + 54 * 3600000 - 60000)) : "");
  }

  const prompt = tab === "week"
    ? weekPrompt({ week, topic, phase, goals, dueDate: due, cohortName: cohort?.name })
    : triviaPrompt({ week, topic, count, difficulty, opensAt: toOffset(opens), closesAt: toOffset(closes) });

  return (
    <div>
      <PageHeader title="Content guide" sub="How each week is structured, what every field means, and a prompt that has an AI assistant write the JSON for you." />

      <section className="mb-12">
        <SectionTitle>How to add a week in six steps</SectionTitle>
        <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-outline text-xs font-medium text-ink-2">{i + 1}</span>
              <span className="text-ink-2">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ink-2">Students work through each week in order: <span className="font-medium text-ink">read, watch, quiz, then the assignment</span>. Their progress saves automatically.</p>
      </section>

      <Tabs value={tab} onChange={setTab} options={[{ value: "week", label: "Weekly content" }, { value: "trivia", label: "Trivia round" }]} className="mb-8" />

      <div className="grid gap-12 xl:grid-cols-[380px_1fr]">
        <section className="space-y-4">
          <SectionTitle>1. Fill in the details</SectionTitle>
          <Field label="Week"><Select value={week} onChange={(e) => pickWeek(Number(e.target.value))}>{JOURNEY.map((x) => <option key={x.week} value={x.week}>Week {x.week}: {x.title}</option>)}</Select></Field>
          <Field label="Topic" hint="What this week teaches. Be specific."><Input value={topic} onChange={(e) => setTopic(e.target.value)} /></Field>
          {tab === "week" ? (
            <>
              <Field label="Phase"><Input value={phase} onChange={(e) => setPhase(e.target.value)} /></Field>
              <Field label="Learning goals (optional)" hint="One per line, or leave empty and let the AI propose them"><Textarea rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} /></Field>
              <Field label="Assignment due date" hint={planned ? `Suggested: the Sunday of week ${week} for ${cohort?.name}` : "Set the cohort's start date to get a suggestion"}><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Questions"><Input type="number" min={3} max={30} value={count} onChange={(e) => setCount(Math.max(3, Math.min(30, Number(e.target.value))))} /></Field>
                <Field label="Difficulty"><Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{["Mostly easy, a few medium", "Medium", "Challenging"].map((d) => <option key={d}>{d}</option>)}</Select></Field>
              </div>
              <Field label="Opens"><Input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} /></Field>
              <Field label="Closes"><Input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} /></Field>
            </>
          )}
        </section>

        <section className="min-w-0">
          <SectionTitle action={<CopyButton text={prompt} label="Copy prompt" />}>2. Copy this prompt into your AI assistant</SectionTitle>
          <Textarea readOnly value={prompt} rows={18} className="font-mono text-sm" aria-label="AI prompt" onFocus={(e) => e.currentTarget.select()} />
          <p className="mt-4 text-sm text-ink-2">
            Then upload the JSON on <Link href={tab === "week" ? "/admin/content" : "/admin/quizzes"} className="font-medium text-primary">{tab === "week" ? "Week content" : "Trivia & quizzes"}</Link>. AI assistants sometimes invent YouTube links, so check that every video thumbnail shows in the preview before publishing.
          </p>
        </section>
      </div>

      {tab === "week" ? (
        <>
          <section className="mt-16">
            <SectionTitle>What each part of the week JSON does</SectionTitle>
            <ul className="divide-y divide-line border-y border-line">
              {WEEK_SECTIONS.map((s) => (
                <li key={s.name} className="grid gap-2 py-4 lg:grid-cols-[200px_1fr]">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <code className="font-mono text-xs text-ink-2">{s.key}</code>
                  </div>
                  <div>
                    <p className="text-ink-2">{s.what}</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">{s.rules.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <Example title="A complete week, ready to upload" data={EXAMPLE_WEEK} file="example-week.json" />
        </>
      ) : (
        <>
          <section className="mt-16">
            <SectionTitle>What each field of the trivia JSON does</SectionTitle>
            <ul className="divide-y divide-line border-y border-line">
              {TRIVIA_FIELD_DOCS.map((f) => (
                <li key={f.field} className="grid gap-2 py-3 lg:grid-cols-[200px_1fr]">
                  <code className="font-mono text-xs">{f.field}{f.req ? "" : " (optional)"}</code>
                  <span className="text-ink-2"><span className="text-ink">{f.type}.</span> {f.note}</span>
                </li>
              ))}
            </ul>
          </section>
          <Example title="A complete trivia round, ready to upload" data={EXAMPLE_TRIVIA} file="example-trivia.json" />
        </>
      )}
    </div>
  );
}

function Example({ title, data, file }: { title: string; data: unknown; file: string }) {
  const text = JSON.stringify(data, null, 2);
  return (
    <section className="mt-16">
      <SectionTitle action={<div className="flex gap-2"><CopyButton text={text} /><Button variant="ghost" onClick={() => downloadJson(file, data)}><Download className="size-4" /> Download</Button></div>}>{title}</SectionTitle>
      <pre className="max-h-[480px] overflow-auto rounded-2xl bg-container p-4 font-mono text-xs leading-relaxed">{text}</pre>
    </section>
  );
}
