"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { Art, Button, ButtonLink, Empty } from "@/components/ui";
import { actions, useDb, useMe } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import { leaderboard, triviaAttemptsUsed } from "@/lib/stats";
import { triviaPoints } from "@/lib/mock";
import { ART } from "@/lib/assets";
import { cn, fmtDateTime } from "@/lib/utils";
import type { Question, Trivia } from "@/lib/types";

type Answer = { picked: number | null; correct: boolean; ms: number };
type PlayQ = Question & { order: number[] }; // order maps displayed option -> original option index

function shuffle<T>(a: T[]) { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
function buildRound(t: Trivia): PlayQ[] {
  const qs = t.shuffleQuestions ? shuffle(t.questions) : t.questions;
  return qs.map((q) => {
    const order = t.shuffleOptions ? shuffle(q.options.map((_, i) => i)) : q.options.map((_, i) => i);
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer), order };
  });
}

export default function TriviaRound() {
  const { week } = useParams<{ week: string }>();
  const db = useDb();
  const me = useMe()!;
  const t = db.trivia.find((x) => x.week === Number(week));
  const attempt = db.attempts.find((a) => a.userId === me.id && a.week === Number(week));
  const [stage, setStage] = useState<"intro" | "play" | "done">("intro");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [round, setRound] = useState<PlayQ[]>([]);
  const now = useNow(30_000);

  if (!t) return <Empty art={ART.emptyNoResults} title="Round not found" action={<Link href="/app/trivia" className="font-medium text-primary">Back to trivia</Link>} />;

  const upcoming = new Date(t.opensAt).getTime() > now;
  const closed = new Date(t.closesAt).getTime() <= now;

  const used = triviaAttemptsUsed(db, me.id, t.week);
  const left = Math.max(0, t.attemptsAllowed - used);
  const begin = () => { setRound(buildRound(t)); setAnswers([]); setStage("play"); };
  const back = <Link href="/app/trivia" className="-ml-2 mb-6 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-black/[0.04]"><ArrowLeft className="size-4" /> All rounds</Link>;

  if (stage === "play") {
    return <Runner t={t} questions={round} onFinish={(a) => {
      const correct = a.filter((x) => x.correct).length;
      const timeMs = a.reduce((s, x) => s + x.ms, 0);
      actions.saveTriviaAttempt({ userId: me.id, week: t.week, correct, total: t.questions.length, timeMs, points: triviaPoints(correct, t.questions.length, timeMs, t.secondsPerQuestion, t.pointsPerCorrect, t.speedBonus), at: new Date().toISOString() });
      setAnswers(a);
      setStage("done");
    }} />;
  }

  if (stage === "done" || (attempt && stage === "intro" && left === 0) || (attempt && stage === "intro" && closed)) {
    const a = attempt ?? db.attempts.find((x) => x.userId === me.id && x.week === t.week);
    const rank = leaderboard(db, { week: t.week }).find((r) => r.user.id === me.id)?.rank;
    return (
      <div className="max-w-2xl">
        {back}
        <div className="flex items-center gap-6">
          <Art src={ART.emptySuccess} className="size-24 shrink-0" sizes="96px" />
          <div>
            <div className="text-sm text-ink-2">{t.title}</div>
            <div className="mt-1 font-display text-headline-lg font-normal tabular-nums">{a?.points.toLocaleString()} points</div>
            {t.attemptsAllowed > 1 && <div className="text-sm text-ink-2">Best of {used} attempt{used === 1 ? "" : "s"}</div>}
          </div>
        </div>
        <dl className="mt-8 grid grid-cols-3 border-y border-line py-4">
          <div><dt className="text-sm text-ink-2">Correct</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{a?.correct} of {a?.total}</dd></div>
          <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">Time</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{a ? Math.round(a.timeMs / 1000) : 0}s</dd></div>
          <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">Rank</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{rank ? `#${rank}` : "–"}</dd></div>
        </dl>

        {answers.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-title-lg font-medium">Review</h2>
            <ol className="mt-4 divide-y divide-line border-y border-line">
              {round.map((q, i) => {
                const ans = answers[i];
                return (
                  <li key={q.id} className="flex gap-4 py-4">
                    <span className={cn("mt-1 grid size-6 shrink-0 place-items-center rounded-full", ans?.correct ? "bg-primary text-white" : "bg-danger/10 text-danger")}>
                      {ans?.correct ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-medium">{q.prompt}</div>
                      <div className="mt-1 text-sm text-ink-2">
                        {ans?.correct ? `Correct: ${q.options[q.answer]}` : `${ans?.picked == null ? "Time ran out" : `You chose ${q.options[ans.picked]}`}${t.revealAnswers ? ` · Answer: ${q.options[q.answer]}` : ""}`}
                      </div>
                      {t.revealAnswers && q.explanation && <div className="mt-1 text-sm text-ink-2">{q.explanation}</div>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {left > 0 && !closed && <Button size="lg" onClick={begin}>Try again ({left} left)</Button>}
          <ButtonLink href="/app/leaderboard" size="lg" variant={left > 0 && !closed ? "outline" : "primary"}>See the leaderboard</ButtonLink>
          <ButtonLink href="/app" size="lg" variant="outline">Back to home</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      {back}
      <div className="text-sm font-medium text-primary">Week {t.week} trivia</div>
      <h1 className="mt-1 font-display text-headline font-normal lg:text-headline-lg">{t.title}</h1>
      {upcoming ? (
        <p className="mt-4 text-ink-2">This round opens {fmtDateTime(t.opensAt)}.</p>
      ) : closed ? (
        <p className="mt-4 text-ink-2">This round closed {fmtDateTime(t.closesAt)}. The leaderboard is final.</p>
      ) : (
        <>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {[
              [`${t.questions.length} questions`, "Multiple choice"],
              [`${t.secondsPerQuestion} seconds per question`, "Unanswered questions count as wrong"],
              [t.attemptsAllowed === 1 ? "One attempt" : `${t.attemptsAllowed} attempts (${left} left)`, t.attemptsAllowed === 1 ? "Once you start, finish in one go. Leaving ends the round." : "Your best attempt counts on the leaderboard."],
              ["Scoring", `${t.pointsPerCorrect} points per correct answer${t.speedBonus ? `, plus up to ${t.speedBonus} for speed` : ""}`],
            ].map(([a, b]) => (
              <li key={a} className="py-4"><div className="font-medium">{a}</div><div className="text-sm text-ink-2">{b}</div></li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-ink-2">Closes {fmtDateTime(t.closesAt)}</p>
          {left > 0 ? <Button size="lg" className="mt-6" onClick={begin}>{used > 0 ? `Try again (${left} left)` : "Start round"}</Button> : <p className="mt-6 text-ink-2">You&apos;ve used all your attempts.</p>}
        </>
      )}
    </div>
  );
}

function Runner({ t, questions, onFinish }: { t: Trivia; questions: PlayQ[]; onFinish: (a: Answer[]) => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [left, setLeft] = useState(t.secondsPerQuestion * 1000);
  const start = useRef(0);
  const answers = useRef<Answer[]>([]);
  const q = questions[i];
  const total = t.secondsPerQuestion * 1000;

  const lockedRef = useRef(false);
  const lock = useCallback((choice: number | null) => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    const ms = Math.min(total, performance.now() - start.current);
    setPicked(choice);
    setLocked(true);
    answers.current = [...answers.current, { picked: choice, correct: choice === q.answer, ms }];
    setTimeout(() => {
      if (i + 1 >= questions.length) return onFinish(answers.current);
      lockedRef.current = false;
      setI(i + 1); setPicked(null); setLocked(false); setLeft(total);
    }, 1000);
  }, [total, q, i, questions.length, onFinish]);
  const lockRef = useRef(lock);
  useEffect(() => { lockRef.current = lock; }, [lock]);

  // Countdown for the current question; time-out locks the question from inside the timer callback.
  useEffect(() => {
    start.current = performance.now();
    const id = setInterval(() => {
      const rem = Math.max(0, total - (performance.now() - start.current));
      setLeft(rem);
      if (rem <= 0) { clearInterval(id); lockRef.current(null); }
    }, 100);
    return () => clearInterval(id);
  }, [i, total]);

  const secs = Math.ceil(left / 1000);
  const urgent = secs <= 5;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-2">Question {i + 1} of {t.questions.length}</span>
        <span className={cn("font-medium tabular-nums", urgent ? "text-danger" : "text-ink")} aria-live="polite">{secs}s left</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-container-high" role="progressbar" aria-valuemin={0} aria-valuemax={t.secondsPerQuestion} aria-valuenow={secs} aria-label="Time left">
        <div className={cn("h-full rounded-full", urgent ? "bg-danger" : "bg-primary")} style={{ width: `${(left / total) * 100}%` }} />
      </div>

      <h1 className="mt-8 font-display text-title-lg font-medium">{q.prompt}</h1>
      <div className="mt-6 space-y-2" role="radiogroup">
        {q.options.map((o, oi) => {
          const right = locked && oi === q.answer;
          const wrong = locked && picked === oi && oi !== q.answer;
          return (
            <button
              key={oi}
              role="radio"
              aria-checked={picked === oi}
              disabled={locked}
              onClick={() => lock(oi)}
              className={cn(
                "flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition-colors",
                right ? "border-primary bg-primary-soft text-on-primary-soft" : wrong ? "border-danger bg-danger/[0.06]" : "border-outline hover:bg-black/[0.04]",
              )}
            >
              <span>{o}</span>
              {right && <span className="flex items-center gap-1 text-sm font-medium"><Check className="size-4" strokeWidth={2.5} /> Correct</span>}
              {wrong && <span className="flex items-center gap-1 text-sm font-medium text-danger"><X className="size-4" strokeWidth={2.5} /> Wrong</span>}
            </button>
          );
        })}
      </div>
      {locked && picked === null && <p className="mt-4 text-sm font-medium text-danger">Time&apos;s up</p>}
    </div>
  );
}
