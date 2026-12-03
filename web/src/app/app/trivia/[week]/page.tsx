"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { Art, Button, ButtonLink, Empty } from "@/components/ui";
import { actions, useStudentDb, useMe } from "@/lib/store";
import { leaderboard, triviaAttemptsUsed } from "@/lib/stats";
import { useNow } from "@/lib/use-now";
import { ART } from "@/lib/assets";
import { cn, fmtDateTime } from "@/lib/utils";
import type { AnswerResult, ServedQuestion, TriviaSession } from "@/lib/trivia";

type Reviewed = { q: ServedQuestion; picked: number | null; res: AnswerResult };

export default function TriviaRound() {
  const { week } = useParams<{ week: string }>();
  const db = useStudentDb();
  const me = useMe()!;
  const now = useNow(30_000);
  const t = db.trivia.find((x) => x.week === Number(week));
  const attempt = db.attempts.find((a) => a.userId === me.id && a.week === Number(week));
  const [stage, setStage] = useState<"intro" | "play" | "done">("intro");
  const [session, setSession] = useState<TriviaSession | null>(null);
  const [review, setReview] = useState<Reviewed[]>([]);
  const [final, setFinal] = useState<AnswerResult["result"]>(null);
  const [starting, setStarting] = useState(false);

  if (!t) return <Empty art={ART.emptyNoResults} title="Round not found" action={<Link href="/app/trivia" className="font-medium text-primary">Back to trivia</Link>} />;

  const upcoming = new Date(t.opensAt).getTime() > now;
  const closed = new Date(t.closesAt).getTime() <= now;
  const used = triviaAttemptsUsed(db, me.id, t.week);
  const left = Math.max(0, t.attemptsAllowed - used);

  async function begin() {
    setStarting(true);
    try {
      const s = await actions.startTrivia(me.id, t!, left);
      setSession(s); setReview([]); setFinal(null); setStage("play");
    } catch { /* snackbar shown */ } finally { setStarting(false); }
  }

  const back = <Link href="/app/trivia" className="-ml-2 mb-6 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-black/[0.04]"><ArrowLeft className="size-4" /> All rounds</Link>;

  if (stage === "play" && session) {
    return <Runner session={session} onFinish={(rv, result) => { setReview(rv); setFinal(result); setStage("done"); }} />;
  }

  if (stage === "done" || (attempt && stage === "intro" && (left === 0 || closed))) {
    const best = db.attempts.find((x) => x.userId === me.id && x.week === t.week);
    const shown = final ?? (best ? { correct: best.correct, total: best.total, timeMs: best.timeMs, points: best.points } : null);
    const rank = leaderboard(db, { week: t.week }).find((r) => r.user.id === me.id)?.rank;
    return (
      <div className="max-w-2xl">
        {back}
        <div className="flex items-center gap-6">
          <Art src={ART.emptySuccess} className="size-24 shrink-0" sizes="96px" />
          <div>
            <div className="text-sm text-ink-2">{t.title}{final && best && best.points > final.points ? " · your best attempt is higher" : ""}</div>
            <div className="mt-1 font-display text-headline-lg font-normal tabular-nums">{shown?.points.toLocaleString() ?? 0} points</div>
            {t.attemptsAllowed > 1 && <div className="text-sm text-ink-2">{used} of {t.attemptsAllowed} attempts used · best counts</div>}
          </div>
        </div>
        <dl className="mt-8 grid grid-cols-3 border-y border-line py-4">
          <div><dt className="text-sm text-ink-2">Correct</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{shown?.correct ?? 0} of {shown?.total ?? t.questions.length}</dd></div>
          <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">Time</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{shown ? Math.round(shown.timeMs / 1000) : 0}s</dd></div>
          <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">Rank</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{rank ? `#${rank}` : "–"}</dd></div>
        </dl>

        {review.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-title-lg font-medium">Review</h2>
            <ol className="mt-4 divide-y divide-line border-y border-line">
              {review.map(({ q, picked, res }, i) => (
                <li key={i} className="flex gap-4 py-4">
                  <span className={cn("mt-1 grid size-6 shrink-0 place-items-center rounded-full", res.correct ? "bg-primary text-white" : "bg-danger/10 text-danger")}>
                    {res.correct ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium">{q.prompt}</div>
                    <div className="mt-1 text-sm text-ink-2">
                      {res.correct ? `Correct: ${q.options[picked!]}` : `${picked == null ? "Time ran out" : `You chose ${q.options[picked]}`}${res.answer != null ? ` · Answer: ${q.options[res.answer]}` : ""}`}
                    </div>
                    {res.explanation && <div className="mt-1 text-sm text-ink-2">{res.explanation}</div>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {left > 0 && !closed && <Button size="lg" loading={starting} onClick={begin}>Try again ({left} left)</Button>}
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
              [t.attemptsAllowed === 1 ? "One attempt" : `${t.attemptsAllowed} attempts (${left} left)`, t.attemptsAllowed === 1 ? "Once you start, finish in one go. Leaving ends the round." : "Your best attempt counts on the leaderboard. Leaving mid-round uses up that attempt."],
              ["Scoring", `${t.pointsPerCorrect} points per correct answer${t.speedBonus ? `, plus up to ${t.speedBonus} for speed` : ""}`],
            ].map(([a, b]) => (
              <li key={a} className="py-4"><div className="font-medium">{a}</div><div className="text-sm text-ink-2">{b}</div></li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-ink-2">Closes {fmtDateTime(t.closesAt)}</p>
          {left > 0 ? <Button size="lg" className="mt-6" loading={starting} onClick={begin}>{used > 0 ? `Try again (${left} left)` : "Start round"}</Button> : <p className="mt-6 text-ink-2">You&apos;ve used all your attempts.</p>}
        </>
      )}
    </div>
  );
}

function Runner({ session, onFinish }: { session: TriviaSession; onFinish: (review: Reviewed[], result: AnswerResult["result"]) => void }) {
  const [q, setQ] = useState<ServedQuestion>(session.first);
  const [picked, setPicked] = useState<number | null>(null);
  const [res, setRes] = useState<AnswerResult | null>(null);
  const [left, setLeft] = useState(session.first.seconds * 1000);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const start = useRef(0);
  const review = useRef<Reviewed[]>([]);
  const total = q.seconds * 1000;

  async function lock(choice: number | null) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setPicked(choice);
    let r: AnswerResult;
    try { r = await session.answer(choice); } catch { locked.current = false; setBusy(false); return; }
    setRes(r);
    review.current = [...review.current, { q, picked: choice, res: r }];
    setTimeout(() => {
      if (!r.next) return onFinish(review.current, r.result);
      locked.current = false;
      setBusy(false);
      setQ(r.next); setPicked(null); setRes(null); setLeft(r.next.seconds * 1000);
    }, 1100);
  }
  const lockRef = useRef(lock);
  useEffect(() => { lockRef.current = lock; });

  useEffect(() => {
    start.current = performance.now();
    const id = setInterval(() => {
      const rem = Math.max(0, total - (performance.now() - start.current));
      setLeft(rem);
      if (rem <= 0) { clearInterval(id); lockRef.current(null); }
    }, 100);
    return () => clearInterval(id);
  }, [q.index, total]);

  const secs = Math.ceil(left / 1000);
  const urgent = secs <= 5;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-2">Question {q.index + 1} of {q.total}</span>
        <span className={cn("font-medium tabular-nums", urgent ? "text-danger" : "text-ink")} aria-live="polite">{secs}s left</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-container-high" role="progressbar" aria-valuemin={0} aria-valuemax={q.seconds} aria-valuenow={secs} aria-label="Time left">
        <div className={cn("h-full rounded-full", urgent ? "bg-danger" : "bg-primary")} style={{ width: `${(left / total) * 100}%` }} />
      </div>

      <h1 className="mt-8 font-display text-title-lg font-medium">{q.prompt}</h1>
      <div className="mt-6 space-y-2" role="radiogroup">
        {q.options.map((o, oi) => {
          const right = !!res && (res.answer === oi || (res.correct && picked === oi));
          const wrong = !!res && picked === oi && !res.correct;
          return (
            <button key={oi} role="radio" aria-checked={picked === oi} disabled={busy} onClick={() => lock(oi)}
              className={cn("flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition-colors",
                right ? "border-primary bg-primary-soft text-on-primary-soft" : wrong ? "border-danger bg-danger/[0.06]" : picked === oi ? "border-primary" : "border-outline hover:bg-black/[0.04]")}>
              <span>{o}</span>
              {right && <span className="flex items-center gap-1 text-sm font-medium"><Check className="size-4" strokeWidth={2.5} /> Correct</span>}
              {wrong && <span className="flex items-center gap-1 text-sm font-medium text-danger"><X className="size-4" strokeWidth={2.5} /> Wrong</span>}
            </button>
          );
        })}
      </div>
      {res && picked === null && <p className="mt-4 text-sm font-medium text-danger">Time&apos;s up</p>}
      {res && !res.correct && res.answer === null && picked !== null && <p className="mt-4 text-sm text-ink-2">The correct answer isn&apos;t shown for this round.</p>}
    </div>
  );
}
