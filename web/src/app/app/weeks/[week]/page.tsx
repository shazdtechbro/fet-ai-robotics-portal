"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Lock, X } from "lucide-react";
import { Art, Button, Empty, Field, Input, Progress, Textarea } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { VideoPlayer } from "@/components/video-player";
import { toast } from "@/components/ui/toast";
import { actions, useStudentDb, useMe } from "@/lib/store";
import { weekCompletion, XP } from "@/lib/stats";
import type { GradeResult } from "@/lib/store";
import { ART, ASSIGNMENT_LABEL, WEEK_BADGE } from "@/lib/assets";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import type { WeekContent } from "@/lib/types";

type Step = "read" | "watch" | "check" | "task";

/** The order students work through every week. */
function useWeekPath(w: WeekContent, userId: string) {
  const db = useStudentDb();
  const p = db.progress[userId]?.[w.week];
  const sub = db.submissions.find((s) => s.userId === userId && s.week === w.week);
  const readDone = w.readings.every((_, i) => p?.readingsDone.includes(i));
  const watchDone = w.videos.every((_, i) => p?.videosDone.includes(i));
  const quizDone = !w.assessment.length || (p?.assessmentScore ?? -1) >= 50;
  const taskDone = !w.assignment || !!sub;
  const steps: { id: Step; label: string; sub: string; done: boolean; locked: boolean; lockReason?: string }[] = [];
  if (w.readings.length) steps.push({ id: "read", label: "Read", sub: `${w.readings.length} reading${w.readings.length === 1 ? "" : "s"}`, done: readDone, locked: false });
  if (w.videos.length) steps.push({ id: "watch", label: "Watch", sub: `${w.videos.length} video${w.videos.length === 1 ? "" : "s"}`, done: watchDone, locked: false });
  if (w.assessment.length) steps.push({ id: "check", label: "Quiz", sub: `${w.assessment.length} questions`, done: quizDone, locked: !(readDone && watchDone), lockReason: "Finish the readings and videos first. The quiz checks what you learned there." });
  if (w.assignment) steps.push({ id: "task", label: "Assignment", sub: `Due ${fmtDate(w.assignment.dueDate)}`, done: taskDone, locked: !(readDone && watchDone && quizDone), lockReason: w.assessment.length ? "Pass the quiz (50% or more) to unlock the assignment." : "Finish the readings and videos first." });
  const next = steps.find((s) => !s.done && !s.locked) ?? steps.find((s) => !s.done) ?? steps.at(-1);
  return { steps, next, p };
}

export default function WeekPage() {
  const { week } = useParams<{ week: string }>();
  const n = Number(week);
  const db = useStudentDb();
  const me = useMe()!;
  const w = db.weeks.find((x) => x.week === n && x.published);
  const [picked, setPicked] = useState<Step | null>(null);

  if (!w) {
    return <Empty art={ART.emptyNothing} title="This week isn't open yet" body="Check back when the curriculum is released." action={<Link href="/app/weeks" className="font-medium text-primary">Back to all weeks</Link>} />;
  }
  return <WeekView w={w} userId={me.id} picked={picked} setPicked={setPicked} />;
}

function WeekView({ w, userId, picked, setPicked }: { w: WeekContent; userId: string; picked: Step | null; setPicked: (s: Step) => void }) {
  const db = useStudentDb();
  const c = weekCompletion(db, userId, w);
  const { steps, next } = useWeekPath(w, userId);
  const current = steps.find((s) => s.id === picked) ?? next;
  const go = (id: Step) => { setPicked(id); window.scrollTo({ top: document.getElementById("week-path")?.offsetTop ? document.getElementById("week-path")!.offsetTop - 72 : 0, behavior: "smooth" }); };
  const after = (id: Step) => { const i = steps.findIndex((s) => s.id === id); return steps[i + 1]; };

  return (
    <div>
      <Link href="/app/weeks" className="-ml-2 mb-4 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-black/[0.04]"><ArrowLeft className="size-4" /> All weeks</Link>

      <header className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <div className="text-sm text-primary">Week {w.week} · {w.theme}</div>
          <h1 className="mt-1 font-display text-headline font-normal lg:text-headline-lg">{w.title}</h1>
          <p className="mt-2 max-w-2xl text-ink-2">{w.summary}</p>
          <div className="mt-4 flex items-center gap-3">
            <Progress value={c.pct} className="max-w-56" />
            <span className="whitespace-nowrap text-sm text-ink-2">{c.complete ? "Week complete" : `${c.done} of ${c.total} steps`}</span>
          </div>
        </div>
        <Art src={WEEK_BADGE[w.week]} className="hidden size-32 shrink-0 sm:block" sizes="128px" priority />
      </header>

      {w.objectives.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-medium text-ink-2">By the end of this week you can</h2>
          <ul className="mt-2 space-y-2">
            {w.objectives.map((o) => (
              <li key={o} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-primary" strokeWidth={2.5} />{o}</li>
            ))}
          </ul>
        </section>
      )}

      {/* The week's path: read, watch, quiz, assignment */}
      <nav id="week-path" aria-label="This week's steps" className="sticky top-16 z-20 -mx-4 mt-8 border-b border-line bg-canvas px-4 py-3 sm:mx-0 sm:px-0">
        <ol className="no-scrollbar flex gap-2 overflow-x-auto">
          {steps.map((s, i) => {
            const on = current?.id === s.id;
            return (
              <li key={s.id} className="shrink-0">
                <button
                  onClick={() => go(s.id)}
                  aria-current={on ? "step" : undefined}
                  className={cn("flex h-12 items-center gap-3 rounded-full border pl-2 pr-4 text-left transition-colors", on ? "border-primary bg-primary-soft text-on-primary-soft" : "border-outline hover:bg-black/[0.04]")}
                >
                  <span className={cn("grid size-7 place-items-center rounded-full text-xs font-medium", s.done ? "bg-primary text-white" : on ? "border-2 border-primary text-primary" : "border border-outline text-ink-2")}>
                    {s.done ? <Check className="size-3" strokeWidth={3} /> : s.locked ? <Lock className="size-3" /> : i + 1}
                  </span>
                  <span className="leading-tight">
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-ink-2">{s.done ? "Done" : s.sub}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <p className="mt-3 text-sm text-ink-2">Work through the steps in order. Your progress saves automatically, so you can stop and pick up where you left off.</p>

      <div className="pt-8">
        {current && current.locked ? (
          <div className="max-w-xl rounded-2xl bg-container p-6">
            <div className="flex items-center gap-2 font-medium"><Lock className="size-4" /> {current.label} is locked</div>
            <p className="mt-2 text-ink-2">{current.lockReason}</p>
            {next && next.id !== current.id && <Button className="mt-4" onClick={() => go(next.id)}>Go to {next.label.toLowerCase()} <ArrowRight className="size-4" /></Button>}
          </div>
        ) : (
          <>
            {current?.id === "read" && <ReadStep w={w} userId={userId} />}
            {current?.id === "watch" && <WatchStep w={w} userId={userId} />}
            {current?.id === "check" && <CheckTab w={w} userId={userId} best={c.progress?.assessmentScore} />}
            {current?.id === "task" && w.assignment && <TaskTab w={w} userId={userId} />}
            {current && current.done && after(current.id) && (
              <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-line pt-6">
                <span className="text-ink-2">Nice work. Next up: {after(current.id)!.label.toLowerCase()}.</span>
                <Button onClick={() => go(after(current.id)!.id)}>Continue to {after(current.id)!.label.toLowerCase()} <ArrowRight className="size-4" /></Button>
              </div>
            )}
            {c.complete && current && !after(current.id) && (
              <div className="mt-12 border-t border-line pt-6 text-ink-2">You&apos;ve finished week {w.week}. <Link href="/app/weeks" className="font-medium text-primary">See all weeks</Link></div>
            )}
          </>
        )}
      </div>

      {w.resources.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-title-lg font-medium">Want to go further?</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {w.resources.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-4 py-4 hover:text-primary">
                  <span className="font-medium">{r.label}</span>
                  <ExternalLink className="size-4 shrink-0 text-ink-2" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ReadStep({ w, userId }: { w: WeekContent; userId: string }) {
  const db = useStudentDb();
  const p = db.progress[userId]?.[w.week];
  return (
    <div className="space-y-16">
      <p className="text-ink-2">Start here. Read each piece, then tap <span className="font-medium text-ink">Mark as read</span>. The videos come next.</p>
      {w.readings.map((r, i) => {
        const done = p?.readingsDone.includes(i);
        return (
          <article key={i} className="max-w-[68ch]">
            <div className="text-sm text-ink-2">Reading {i + 1} of {w.readings.length} · {r.minutes} min</div>
            <h2 className="mt-1 font-display text-title-lg font-medium">{r.title}</h2>
            <div className="mt-2"><Markdown source={r.body} /></div>
            <div className="mt-6">
              {done ? (
                <span className="flex items-center gap-2 text-sm font-medium text-primary"><Check className="size-4" strokeWidth={2.5} /> Marked as read</span>
              ) : (
                <Button variant="tonal" onClick={() => { actions.markReading(userId, w.week, i).catch(() => {}); toast(`Reading complete · +${XP.reading} XP`); }}>
                  <Check className="size-4" /> Mark as read
                </Button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function WatchStep({ w, userId }: { w: WeekContent; userId: string }) {
  const db = useStudentDb();
  const p = db.progress[userId]?.[w.week];
  return (
    <div className="space-y-10">
      <p className="text-ink-2">Now see it in action. Videos play right here; one is marked watched when it ends, or tap <span className="font-medium text-ink">Mark watched</span>. The quiz comes next.</p>
      {w.videos.map((v, i) => (
        <VideoPlayer
          key={i}
          youtubeId={v.youtubeId}
          title={v.title}
          duration={v.duration}
          description={v.description}
          watched={p?.videosDone.includes(i)}
          onEnded={() => {
            if (!p?.videosDone.includes(i)) {
              actions.markVideo(userId, w.week, i).catch(() => {});
              toast(`Video watched · +${XP.video} XP`);
            }
          }}
        />
      ))}
    </div>
  );
}

function CheckTab({ w, userId, best }: { w: WeekContent; userId: string; best?: number }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<GradeResult | null>(null);
  const [grading, setGrading] = useState(false);
  const submitted = !!result;
  const total = w.assessment.length;
  const correct = result?.correct ?? 0;
  const score = result?.score ?? 0;
  const allAnswered = Object.keys(answers).length === total;

  async function submit() {
    setGrading(true);
    try {
      const r = await actions.submitAssessment(userId, w, w.assessment.map((q) => answers[q.id] ?? null));
      setResult(r);
      toast(r.score >= 50 ? `You scored ${r.score}%` : `You scored ${r.score}%. Review and try again.`, r.score >= 50 ? "success" : "info");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { /* snackbar already shown */ } finally { setGrading(false); }
  }

  return (
    <div className="max-w-2xl">
      {submitted ? (
        <div className="mb-10 flex items-center gap-5">
          <Art src={score >= 50 ? ART.emptySuccess : ART.emptyNoResults} className="size-24 shrink-0" sizes="96px" />
          <div>
            <div className="font-display text-headline-lg tabular-nums">{score}%</div>
            <p className="mt-1 text-ink-2">{correct} of {total} correct. {score >= 50 ? "This step is complete." : "You need 50% to complete this step."}</p>
            <Button variant="ghost" className="-ml-4 mt-1" onClick={() => { setAnswers({}); setResult(null); }}>Try again</Button>
          </div>
        </div>
      ) : (
        <p className="mb-8 text-ink-2">{total} questions. Score 50% or more to complete this step.{best != null && ` Your best so far: ${best}%.`}</p>
      )}

      <ol className="space-y-10">
        {w.assessment.map((q, qi) => (
          <li key={q.id}>
            <div className="text-sm text-muted">Question {qi + 1} of {total}</div>
            <div className="mt-1 text-lg font-medium">{q.prompt}</div>
            <div className="mt-4 space-y-2" role="radiogroup">
              {q.options.map((o, oi) => {
                const picked = answers[q.id] === oi;
                const rightIdx = result?.answers[qi];
                const isRight = submitted && oi === rightIdx;
                const isWrong = submitted && picked && oi !== rightIdx;
                return (
                  <button
                    key={oi}
                    role="radio"
                    aria-checked={picked}
                    disabled={submitted}
                    onClick={() => setAnswers({ ...answers, [q.id]: oi })}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-base transition",
                      isRight ? "border-primary bg-primary-soft text-on-primary-soft" : isWrong ? "border-danger bg-danger/[0.06]" : picked ? "border-primary bg-primary/[0.05]" : "border-outline hover:bg-black/[0.03]",
                    )}
                  >
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", picked || isRight ? "border-primary" : "border-outline", isWrong && "border-danger")}>
                      {isRight ? <Check className="size-3 text-primary" strokeWidth={3} /> : isWrong ? <X className="size-3 text-danger" strokeWidth={3} /> : picked ? <span className="size-2.5 rounded-full bg-primary" /> : null}
                    </span>
                    {o}
                  </button>
                );
              })}
            </div>
            {submitted && result?.explanations[qi] && <p className="mt-3 text-sm text-ink-2">{result.explanations[qi]}</p>}
          </li>
        ))}
      </ol>

      {!submitted && (
        <div className="sticky bottom-24 mt-10 lg:bottom-6">
          <Button size="lg" full disabled={!allAnswered} loading={grading} onClick={submit} className="shadow-[var(--shadow-pop)]">
            {allAnswered ? "Submit answers" : `Answer all ${total} questions`}
          </Button>
        </div>
      )}
    </div>
  );
}

function TaskTab({ w, userId }: { w: WeekContent; userId: string }) {
  const db = useStudentDb();
  const a = w.assignment!;
  const existing = db.submissions.find((s) => s.userId === userId && s.week === w.week);
  const [text, setText] = useState(existing?.text ?? "");
  const [link, setLink] = useState(existing?.link ?? "");
  const [editing, setEditing] = useState(!existing);
  const needsText = a.submission !== "link";
  const needsLink = a.submission !== "text";
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const linkOk = !link || /^https?:\/\/\S+\.\S+/.test(link);
  const canSubmit = (needsText ? words >= 10 : true) && (a.submission === "link" ? !!link && linkOk : linkOk);

  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true);
    try {
      await actions.submitAssignment(userId, w.week, a.type, needsText ? text : undefined, link || undefined);
      setEditing(false);
      toast(existing ? "Submission updated" : `Assignment submitted · +${XP.submission} XP`);
    } catch { /* snackbar shown */ } finally { setSaving(false); }
  }

  return (
    <div className="max-w-2xl">
      <div className="text-sm font-medium text-primary">{ASSIGNMENT_LABEL[a.type]}</div>
      <h2 className="mt-1 font-display text-title-lg font-medium">{a.title}</h2>
      <p className="mt-3 leading-relaxed text-ink-2">{a.instructions}</p>
      <p className="mt-3 text-sm text-muted">Due {fmtDate(a.dueDate, { weekday: "long", day: "numeric", month: "long" })}</p>

      {existing && !editing ? (
        <section className="mt-10 border-t border-line pt-8">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-title font-medium">Your submission</h3>
            <span className="text-sm text-muted">{fmtDateTime(existing.submittedAt)}</span>
          </div>
          {existing.text && <p className="mt-3 whitespace-pre-wrap leading-relaxed">{existing.text}</p>}
          {existing.link && <a href={existing.link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 break-all text-primary underline underline-offset-4">{existing.link}<ExternalLink className="size-3.5 shrink-0" /></a>}

          <div className="mt-8 rounded-2xl bg-container p-5">
            {existing.status === "reviewed" ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="font-medium">Feedback from the team</span>
                  <span className="font-display text-title-lg tabular-nums">{existing.score}<span className="text-base text-muted">/10</span></span>
                </div>
                <p className="mt-2 text-ink-2">{existing.feedback}</p>
              </>
            ) : (
              <p className="text-ink-2"><span className="font-medium text-ink">Awaiting review.</span> You&apos;ll see your score and feedback here, and we&apos;ll email you when it&apos;s ready.</p>
            )}
          </div>
          {existing.status !== "reviewed" && <Button variant="outline" className="mt-6" onClick={() => setEditing(true)}>Edit submission</Button>}
        </section>
      ) : (
        <form className="mt-10 space-y-5 border-t border-line pt-8" onSubmit={(e) => { e.preventDefault(); if (canSubmit) submit(); }}>
          {needsText && (
            <Field label="Your response" hint={`${words} words${words < 10 ? " · at least 10 words" : ""}`}>
              <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your response here" />
            </Field>
          )}
          {needsLink && (
            <Field label={a.submission === "link" ? "Link" : "Link (optional)"} hint="Post, video, repo or document URL" error={!linkOk ? "Enter a full URL starting with https://" : undefined}>
              <Input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
            </Field>
          )}
          <div className="flex gap-3">
            <Button type="submit" size="lg" disabled={!canSubmit} loading={saving}>{existing ? "Update submission" : "Submit assignment"}</Button>
            {existing && <Button type="button" variant="ghost" size="lg" onClick={() => setEditing(false)}>Cancel</Button>}
          </div>
          <p className="text-sm text-muted">Each task is submitted once. You can edit it until it&apos;s reviewed.</p>
        </form>
      )}
    </div>
  );
}
