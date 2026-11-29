"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp, Download, Plus, Trash2, X } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Segmented, Sheet, Textarea } from "@/components/ui";
import { JsonUploader, downloadJson } from "@/components/json-uploader";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { weekDate } from "@/lib/cohorts";
import { DEFAULT_TRIVIA_SETTINGS, JOURNEY } from "@/lib/mock";
import { TRIVIA_FIELD_DOCS, TRIVIA_TEMPLATE, formatIssues, triviaSchema } from "@/lib/schemas";
import { cn, fmtDateTime } from "@/lib/utils";
import type { Trivia, TriviaSettings } from "@/lib/types";

type Q = { prompt: string; options: string[]; answer: number; explanation?: string };
type Draft = TriviaSettings & { week: number; title: string; opensAt: string; closesAt: string; questions: Q[] };

const toLocal = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const blankQ = (): Q => ({ prompt: "", options: ["", ""], answer: 0, explanation: "" });

function fromTrivia(t: Trivia): Draft {
  const { updatedAt: _u, cohortId: _c, ...rest } = t;
  void _u; void _c;
  return { ...rest, questions: t.questions.map(({ prompt, options, answer, explanation }) => ({ prompt, options, answer, explanation: explanation ?? "" })) };
}
function newDraft(week: number, cohortStart?: string | null): Draft {
  // Default: opens Friday 6pm of that week, closes Sunday midnight (or now + 3 days without a cohort).
  const base = cohortStart ? new Date(new Date(`${cohortStart}T18:00:00+01:00`).getTime() + ((week - 1) * 7 + 4) * 86400000) : new Date();
  const open = new Date(base); if (!cohortStart) open.setMinutes(0, 0, 0);
  const close = new Date(open.getTime() + (cohortStart ? 2 * 86400000 + 6 * 3600000 - 60000 : 3 * 86400000));
  return { ...DEFAULT_TRIVIA_SETTINGS, week, title: `Week ${week} Speed Round`, opensAt: open.toISOString(), closesAt: close.toISOString(), questions: [blankQ()] };
}

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-sm text-ink-2">{hint}</span>}</span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cn("relative mt-1 h-6 w-11 shrink-0 rounded-full border-2 transition-colors", checked ? "border-primary bg-primary" : "border-outline bg-container-high")}>
        <span className={cn("absolute top-1/2 size-4 -translate-y-1/2 rounded-full transition-all", checked ? "left-5 bg-white" : "left-1 bg-ink-2")} />
      </button>
    </label>
  );
}

export default function QuizzesPage() {
  const db = useDb();
  const cohort = useCohort();
  const [week, setWeek] = useState(1);
  const existing = db.trivia.find((t) => t.week === week);
  const [d, setD] = useState<Draft>(() => (existing ? fromTrivia(existing) : newDraft(week, cohort?.startDate)));
  const [mode, setMode] = useState<"form" | "json">("form");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function selectWeek(w: number) {
    const t = db.trivia.find((x) => x.week === w);
    setWeek(w);
    setD(t ? fromTrivia(t) : newDraft(w, cohort?.startDate));
    setErrors([]);
  }

  const attempts = db.attempts.filter((a) => a.week === week);
  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.correct / a.total, 0) / attempts.length * 100) : 0;
  const setQ = (i: number, patch: Partial<Q>) => setD({ ...d, questions: d.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const move = (i: number, dir: -1 | 1) => { const qs = [...d.questions]; const [x] = qs.splice(i, 1); qs.splice(i + dir, 0, x); setD({ ...d, questions: qs }); };

  async function save() {
    const clean = { ...d, questions: d.questions.map((q) => ({ ...q, explanation: q.explanation?.trim() || undefined })) };
    const res = triviaSchema.safeParse(clean);
    if (!res.success) { setErrors(formatIssues(res.error)); toast("Fix the highlighted problems first", "error"); return; }
    if (new Date(res.data.closesAt) <= new Date(res.data.opensAt)) { setErrors(["closesAt: must be after the opening time"]); return; }
    setErrors([]);
    setSaving(true);
    try {
      await actions.upsertTrivia(res.data);
      toast(`Week ${week} trivia saved. Students see it from ${fmtDateTime(res.data.opensAt)}.`);
    } catch { /* snackbar shown */ } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Trivia & quizzes" sub="Build each week's timed trivia round your way: timing, attempts, shuffling, scoring and questions." action={<Link href="/admin/guide" className="text-sm font-medium text-primary">AI prompt for trivia</Link>} />

      <div className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Week">
        {JOURNEY.map((j) => {
          const t = db.trivia.find((x) => x.week === j.week);
          const on = j.week === week;
          return (
            <button key={j.week} role="tab" aria-selected={on} onClick={() => selectWeek(j.week)} className={cn("flex h-16 w-28 shrink-0 flex-col items-start justify-center rounded-xl border px-3 text-left", on ? "border-primary bg-primary-soft text-on-primary-soft" : "border-line hover:bg-black/[0.04]")}>
              <span className="text-sm font-medium">Week {j.week}</span>
              <span className="text-xs text-ink-2">{t ? `${t.questions.length} questions` : "Not set"}{cohort && weekDate(cohort, j.week) ? ` · ${new Date(weekDate(cohort, j.week)!).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}` : ""}</span>
            </button>
          );
        })}
      </div>

      {existing && (
        <p className="mb-6 text-sm text-ink-2">{attempts.length} attempt{attempts.length === 1 ? "" : "s"} so far{attempts.length ? ` · average ${avg}% correct` : ""} · {new Date(existing.closesAt) < new Date() ? "Closed" : new Date(existing.opensAt) > new Date() ? `Opens ${fmtDateTime(existing.opensAt)}` : `Open until ${fmtDateTime(existing.closesAt)}`}</p>
      )}

      <Segmented className="mb-8" value={mode} onChange={setMode} options={[{ value: "form", label: "Build in form" }, { value: "json", label: "Import JSON" }]} />

      {mode === "json" ? (
        <div className="max-w-3xl">
          <JsonUploader schema={triviaSchema} template={{ ...TRIVIA_TEMPLATE, week }} templateName={`week-${week}-trivia-template.json`} fields={TRIVIA_FIELD_DOCS}
            transform={(raw) => ({ ...raw, week })}
            onValid={(data) => { setD({ ...data, questions: data.questions.map((q) => ({ ...q, explanation: q.explanation ?? "" })) }); setMode("form"); toast("Imported. Review it in the form, then save."); }} />
        </div>
      ) : (
        <div className="grid gap-12 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0 space-y-8">
            <Field label="Round title"><Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Opens"><Input type="datetime-local" value={toLocal(d.opensAt)} onChange={(e) => e.target.value && setD({ ...d, opensAt: new Date(e.target.value).toISOString() })} /></Field>
              <Field label="Closes"><Input type="datetime-local" value={toLocal(d.closesAt)} onChange={(e) => e.target.value && setD({ ...d, closesAt: new Date(e.target.value).toISOString() })} /></Field>
            </div>

            <div>
              <SectionTitle action={<span className="text-sm text-ink-2">{d.questions.length} of 50</span>}>Questions</SectionTitle>
              <ol className="space-y-4">
                {d.questions.map((q, i) => (
                  <li key={i} className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink-2">Question {i + 1}</span>
                      <div className="flex">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04] disabled:opacity-30" aria-label="Move up"><ArrowUp className="size-4" /></button>
                        <button type="button" disabled={i === d.questions.length - 1} onClick={() => move(i, 1)} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04] disabled:opacity-30" aria-label="Move down"><ArrowDown className="size-4" /></button>
                        <button type="button" disabled={d.questions.length === 1} onClick={() => setD({ ...d, questions: d.questions.filter((_, j) => j !== i) })} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04] disabled:opacity-30" aria-label="Delete question"><Trash2 className="size-4" /></button>
                      </div>
                    </div>
                    <Textarea rows={2} value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} placeholder="Type the question" className="mt-2 min-h-0" aria-label={`Question ${i + 1}`} />
                    <div className="mt-4 text-sm text-ink-2">Options. Select the correct answer.</div>
                    <ul className="mt-2 space-y-2">
                      {q.options.map((o, oi) => (
                        <li key={oi} className="flex items-center gap-2">
                          <button type="button" role="radio" aria-checked={q.answer === oi} onClick={() => setQ(i, { answer: oi })} className={cn("grid size-10 shrink-0 place-items-center rounded-full hover:bg-black/[0.04]")} aria-label={`Mark option ${oi + 1} correct`}>
                            <span className={cn("grid size-5 place-items-center rounded-full border-2", q.answer === oi ? "border-primary" : "border-outline")}>{q.answer === oi && <span className="size-2 rounded-full bg-primary" />}</span>
                          </button>
                          <Input value={o} onChange={(e) => setQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} placeholder={`Option ${oi + 1}`} className="h-10" />
                          <button type="button" disabled={q.options.length <= 2} onClick={() => setQ(i, { options: q.options.filter((_, k) => k !== oi), answer: q.answer === oi ? 0 : q.answer > oi ? q.answer - 1 : q.answer })} className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04] disabled:opacity-30" aria-label="Remove option"><X className="size-4" /></button>
                        </li>
                      ))}
                    </ul>
                    {q.options.length < 6 && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setQ(i, { options: [...q.options, ""] })}><Plus className="size-4" /> Add option</Button>}
                    <Input value={q.explanation ?? ""} onChange={(e) => setQ(i, { explanation: e.target.value })} placeholder="Explanation shown after answering (optional)" className="mt-4 h-10" />
                  </li>
                ))}
              </ol>
              {d.questions.length < 50 && <Button type="button" variant="outline" className="mt-4" onClick={() => setD({ ...d, questions: [...d.questions, blankQ()] })}><Plus className="size-4" /> Add question</Button>}
            </div>
          </div>

          <aside className="lg:sticky lg:top-10 lg:self-start">
            <SectionTitle>Rules</SectionTitle>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Seconds per question"><Input type="number" min={5} max={300} value={d.secondsPerQuestion} onChange={(e) => setD({ ...d, secondsPerQuestion: Number(e.target.value) })} /></Field>
              <Field label="Attempts allowed"><Input type="number" min={1} max={10} value={d.attemptsAllowed} onChange={(e) => setD({ ...d, attemptsAllowed: Number(e.target.value) })} /></Field>
              <Field label="Points per correct"><Input type="number" min={1} value={d.pointsPerCorrect} onChange={(e) => setD({ ...d, pointsPerCorrect: Number(e.target.value) })} /></Field>
              <Field label="Max speed bonus"><Input type="number" min={0} value={d.speedBonus} onChange={(e) => setD({ ...d, speedBonus: Number(e.target.value) })} /></Field>
            </div>
            <div className="mt-2 divide-y divide-line">
              <Switch label="Shuffle questions" hint="Each student gets a different order" checked={d.shuffleQuestions} onChange={(v) => setD({ ...d, shuffleQuestions: v })} />
              <Switch label="Shuffle options" checked={d.shuffleOptions} onChange={(v) => setD({ ...d, shuffleOptions: v })} />
              <Switch label="Reveal answers after" hint="Show correct answers in the review" checked={d.revealAnswers} onChange={(v) => setD({ ...d, revealAnswers: v })} />
            </div>
            <p className="mt-4 text-sm text-ink-2">Max score: {(d.questions.length * (d.pointsPerCorrect + d.speedBonus)).toLocaleString()} points. {d.attemptsAllowed > 1 ? "Best attempt counts." : "One attempt only."}</p>

            {errors.length > 0 && (
              <ul role="alert" className="mt-4 space-y-1 rounded-xl bg-danger/[0.06] p-4 font-mono text-xs text-danger">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            )}

            <div className="mt-6 flex flex-col gap-3">
              <Button size="lg" loading={saving} onClick={save}>{existing ? "Save changes" : "Create round"}</Button>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => downloadJson(`week-${week}-trivia.json`, d)}><Download className="size-4" /> Export</Button>
                {existing && <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Delete</Button>}
              </div>
            </div>
          </aside>
        </div>
      )}

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete week ${week} trivia?`}>
        <p className="text-ink-2">This removes the round and its {attempts.length} attempt{attempts.length === 1 ? "" : "s"} from the leaderboard. This can&apos;t be undone.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="dark" onClick={() => { setConfirmDelete(false); actions.deleteTrivia(week).then(() => { setD(newDraft(week, cohort?.startDate)); toast("Round deleted"); }, () => {}); }}>Delete round</Button>
        </div>
      </Sheet>
    </div>
  );
}
