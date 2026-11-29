import { Check, Play, Home, BookOpen, Timer, Trophy, Briefcase } from "lucide-react";

/*
  Product-led hero: real portal screens rendered with the app's own tokens (not screenshots),
  so they stay crisp, weigh almost nothing on mobile data, and never drift from the product.
  Decorative for assistive tech; the hero copy carries the meaning.
*/

const BOARD = [
  { r: 1, i: "FB", n: "Fatima Bello", d: "Computer Science", p: 1240 },
  { r: 2, i: "TA", n: "Temitope Adebayo", d: "Electrical Eng.", p: 1185 },
  { r: 3, i: "CE", n: "Chinedu Eze", d: "Mechanical Eng.", p: 1120 },
  { r: 4, i: "AO", n: "Adaeze Okafor", d: "Systems Eng.", p: 1065 },
  { r: 5, i: "IL", n: "Ibrahim Lawal", d: "Mathematics", p: 990 },
];

function Initials({ t, size = 32 }: { t: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-medium text-on-primary-soft" style={{ width: size, height: size }}>
      {t}
    </span>
  );
}

function DesktopBoard() {
  return (
    <div className="w-[440px] overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="flex h-10 items-center border-b border-line px-4 text-xs text-ink-2">portal · Leaderboard</div>
      <div className="p-6">
        <div className="text-xs font-medium text-primary">Week 1 trivia</div>
        <div className="mt-1 font-display text-title-lg">Leaderboard</div>
        <ol className="mt-4 divide-y divide-line">
          {BOARD.map((b) => (
            <li key={b.r} className="flex items-center gap-3 py-3">
              <span className="w-4 text-sm tabular-nums text-ink-2">{b.r}</span>
              <Initials t={b.i} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{b.n}</span>
                <span className="block truncate text-xs text-ink-2">{b.d}</span>
              </span>
              <span className="text-sm tabular-nums text-ink-2">{b.p.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function PhoneLesson() {
  const steps = [
    { t: "AI around Lagos", s: "Reading · 5 min", done: true },
    { t: "How machines learn", s: "Video · 8:01", done: true },
    { t: "Using AI responsibly", s: "Up next · Reading · 6 min", next: true },
  ];
  return (
    <div className="w-[288px] overflow-hidden rounded-2xl border border-line bg-canvas shadow-[var(--shadow-pop)]">
      <div className="flex h-12 items-center justify-between border-b border-line px-4">
        <span className="text-sm font-medium">Week 2</span>
        <span className="text-xs tabular-nums text-ink-2">640 XP</span>
      </div>
      <div className="p-4">
        <div className="text-xs text-primary">AI foundations</div>
        <div className="mt-1 font-display text-title leading-snug">AI in everyday life &amp; responsible use</div>
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-container-high"><div className="h-full w-1/2 rounded-full bg-primary" /></div>
          <span className="text-xs tabular-nums text-ink-2">2 of 4</span>
        </div>

        <div className="relative mt-4 grid aspect-video place-items-center overflow-hidden rounded-xl bg-ink">
          <span className="grid size-10 place-items-center rounded-full bg-surface text-ink"><Play className="ml-0.5 size-4 fill-current" /></span>
          <span className="absolute bottom-2 right-2 rounded-lg bg-ink/80 px-1 text-xs tabular-nums text-white">8:01</span>
        </div>
        <div className="mt-2 text-sm font-medium">How machines learn</div>

        <ol className="mt-4">
          {steps.map((s, i) => (
            <li key={s.t} className="flex items-center gap-3 py-2">
              <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium ${s.done ? "bg-primary text-white" : s.next ? "border-2 border-primary text-primary" : "border border-outline text-ink-2"}`}>
                {s.done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block truncate text-sm ${s.done ? "text-ink-2" : "font-medium"}`}>{s.t}</span>
                <span className="block truncate text-xs text-ink-2">{s.s}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid grid-cols-5 border-t border-line bg-container py-2">
        {[Home, BookOpen, Timer, Trophy, Briefcase].map((I, i) => (
          <span key={i} className="flex justify-center">
            <span className={`grid h-7 w-12 place-items-center rounded-full ${i === 1 ? "bg-primary-soft text-on-primary-soft" : "text-ink-2"}`}><I className="size-4" strokeWidth={i === 1 ? 2.25 : 1.75} /></span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function HeroPreview() {
  return (
    <div aria-hidden className="pointer-events-none select-none">
      {/* Below laptop width: the phone screen alone */}
      <div className="flex justify-center lg:hidden"><PhoneLesson /></div>
      {/* Laptop and up: leaderboard behind, lesson in front */}
      <div className="relative hidden h-[600px] lg:block">
        <div className="absolute left-0 top-0"><DesktopBoard /></div>
        <div className="absolute bottom-0 right-0"><PhoneLesson /></div>
      </div>
    </div>
  );
}

export function CertificatePreview() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-[360px] rounded-2xl border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]">
      <div className="text-xs font-medium uppercase tracking-[0.12em] text-ink-2">Certificate of completion</div>
      <div className="mt-6 text-sm text-ink-2">Awarded to</div>
      <div className="mt-1 font-display text-title-lg">Your name</div>
      <div className="mx-auto mt-4 h-px w-16 bg-line" />
      <p className="mt-4 text-sm text-ink-2">for completing the eight-week programme of the AI &amp; Robotics Bloc</p>
      <div className="mt-6 text-xs text-ink-2">Forum for Emerging Technology<br />University of Lagos · Cohort 1</div>
    </div>
  );
}
