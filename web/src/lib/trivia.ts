import type { Trivia } from "./types";

/** One question as shown to the student (options already in display order). */
export type ServedQuestion = { index: number; total: number; prompt: string; options: string[]; seconds: number };
export type AnswerResult = {
  correct: boolean;
  answer: number | null;          // display index of the right option, or null when answers aren't revealed
  explanation: string | null;
  next: ServedQuestion | null;
  result: { correct: number; total: number; timeMs: number; points: number } | null;
};
/** The runner talks to this; the demo implementation grades locally, the live one calls the API. */
export type TriviaSession = { first: ServedQuestion; attemptsLeft: number; answer: (choice: number | null) => Promise<AnswerResult> };

export function shuffle<T>(a: T[]) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

export function triviaPoints(correct: number, total: number, timeMs: number, secondsPerQ: number, pointsPerCorrect = 100, speedBonus = 50) {
  const speed = Math.max(0, 1 - timeMs / (total * secondsPerQ * 1000));
  return Math.round(correct * pointsPerCorrect + correct * speedBonus * speed);
}

/** Demo-mode session: same rules as the server (shuffling, timing, reveal, scoring). */
export function localSession(t: Trivia, attemptsLeft: number, onFinish: (r: { correct: number; total: number; timeMs: number; points: number }) => void): TriviaSession {
  const idx = t.questions.map((_, i) => i);
  const plan = (t.shuffleQuestions ? shuffle(idx) : idx).map((q) => {
    const o = t.questions[q].options.map((_, i) => i);
    return { q, order: t.shuffleOptions ? shuffle(o) : o };
  });
  const serve = (k: number): ServedQuestion => ({ index: k, total: plan.length, prompt: t.questions[plan[k].q].prompt, options: plan[k].order.map((i) => t.questions[plan[k].q].options[i]), seconds: t.secondsPerQuestion });
  let k = 0, correct = 0, timeMs = 0, servedAt = performance.now();
  const limit = t.secondsPerQuestion * 1000;
  return {
    first: serve(0),
    attemptsLeft,
    async answer(choice) {
      const ms = Math.min(limit, performance.now() - servedAt);
      const item = plan[k], q = t.questions[item.q];
      const isRight = choice !== null && item.order[choice] === q.answer;
      if (isRight) correct++;
      timeMs += ms;
      k++;
      servedAt = performance.now();
      const done = k >= plan.length;
      const result = done ? { correct, total: plan.length, timeMs, points: triviaPoints(correct, plan.length, timeMs, t.secondsPerQuestion, t.pointsPerCorrect, t.speedBonus) } : null;
      if (result) onFinish(result);
      return {
        correct: isRight,
        answer: t.revealAnswers ? item.order.indexOf(q.answer) : null,
        explanation: t.revealAnswers ? q.explanation ?? null : null,
        next: done ? null : serve(k),
        result,
      };
    },
  };
}
