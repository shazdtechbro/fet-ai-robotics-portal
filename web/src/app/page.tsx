import Link from "next/link";
import { ArrowRight, BookOpen, PlayCircle, PenLine, Upload, MessagesSquare, Mail, Timer, Trophy, Star, FileText, Share2, Video, Wrench } from "lucide-react";
import { Logo } from "@/components/brand";
import { ButtonLink } from "@/components/ui";
import { HeroPreview, CertificatePreview } from "@/components/landing/hero-preview";
import { JOURNEY } from "@/lib/mock";

const STEPS = [
  { i: BookOpen, t: "Open the week", d: "Readings and videos are on the portal, ready on your phone." },
  { i: PlayCircle, t: "Learn", d: "Watch, read, then take a short quiz to check your understanding." },
  { i: PenLine, t: "Do the task", d: "A practical assignment that leaves you with something to show." },
  { i: Upload, t: "Submit it", d: "Once, in one place. The team reviews it and gives feedback." },
  { i: MessagesSquare, t: "Talk it through", d: "Discuss and share selected work in the bloc's WhatsApp group." },
  { i: Mail, t: "Check in", d: "A weekly update and a personal check-in from the team by email." },
];

const TASKS = [
  { i: FileText, t: "Explain it", d: "A short explanation of a concept you learned." },
  { i: Share2, t: "Post it", d: "A social post about an idea or a lesson." },
  { i: Video, t: "Film it", d: "A brief video reflection or demonstration." },
  { i: Wrench, t: "Build it", d: "A small project or hands-on task." },
];

const container = "mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-10";
const section = "py-16 lg:py-24";

export default function Landing() {
  return (
    <div className="bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas">
        <div className={`${container} flex h-16 items-center justify-between`}>
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-ink-2 md:flex" aria-label="Sections">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#curriculum" className="hover:text-ink">Curriculum</a>
            <a href="#community" className="hover:text-ink">Community</a>
          </nav>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block"><ButtonLink href="/login" variant="ghost">Log in</ButtonLink></span>
            <ButtonLink href="/signup">Join the bloc</ButtonLink>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={container}>
          <div className="grid items-center gap-8 pb-16 pt-12 md:grid-cols-12 md:gap-6 lg:pb-24 lg:pt-16">
            <div className="md:col-span-6">
              <p className="text-sm font-medium text-primary">Think it. Build it.</p>
              <h1 className="mt-4 font-display text-display font-normal tracking-[-0.02em] lg:text-display-lg">
                Learn AI and robotics by building, in eight weeks.
              </h1>
              <p className="mt-6 max-w-[34rem] text-body-lg text-ink-2">
                The AI &amp; Robotics Bloc&apos;s learning portal at the University of Lagos: weekly lessons, practical tasks, timed trivia and a certificate when you finish.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/signup" size="lg">Join the bloc <ArrowRight className="size-4" /></ButtonLink>
                <ButtonLink href="/login" size="lg" variant="outline">Log in</ButtonLink>
              </div>
              <p className="mt-6 text-sm text-ink-2">Cohort 1 starts Monday, 7 December 2026. Open to students from every faculty.</p>
            </div>
            <div className="md:col-span-6">
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* Definitions */}
        <section className="border-y border-line bg-surface">
          <div className={`${container} ${section} grid gap-12 md:grid-cols-12 md:gap-6`}>
            <div className="md:col-span-4">
              <h2 className="font-display text-headline font-normal lg:text-headline-lg">What do AI and robotics mean?</h2>
              <p className="mt-4 text-ink-2">They often work together, but they aren&apos;t the same thing. Many robots simply follow programmed rules.</p>
            </div>
            <dl className="grid gap-8 sm:grid-cols-2 md:col-span-7 md:col-start-6">
              <div>
                <dt className="font-display text-title-lg font-medium">Artificial intelligence</dt>
                <dd className="mt-2 text-ink-2">Helps computers do tasks that usually need human-like abilities: recognising patterns, understanding language and making predictions.</dd>
              </div>
              <div>
                <dt className="font-display text-title-lg font-medium">Robotics</dt>
                <dd className="mt-2 text-ink-2">Combines machines, sensors and software so physical devices can sense, move and act.</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-ink-2">How they work together: a delivery robot</dt>
                <dd className="mt-4">
                  <ol className="grid gap-4 sm:grid-cols-3">
                    {[["Sensor", "Its camera spots a box"], ["AI model", "Recognises the box as an obstacle"], ["Robot acts", "Its wheels steer around it"]].map(([t, d], i) => (
                      <li key={t} className="flex gap-3">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full border border-outline text-xs font-medium text-ink-2">{i + 1}</span>
                        <span><span className="block font-medium">{t}</span><span className="text-sm text-ink-2">{d}</span></span>
                      </li>
                    ))}
                  </ol>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className={`${container} ${section} scroll-mt-16`}>
          <h2 className="max-w-[36rem] font-display text-headline font-normal lg:text-headline-lg">One place for learning, one rhythm every week.</h2>
          <ol className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s, idx) => (
              <li key={s.t}>
                <s.i className="size-6 text-primary" strokeWidth={1.75} aria-hidden />
                <div className="mt-4 text-sm text-ink-2">Step {idx + 1}</div>
                <h3 className="mt-1 font-display text-title-lg font-medium">{s.t}</h3>
                <p className="mt-2 text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Tasks */}
        <section className="border-y border-line bg-surface">
          <div className={`${container} ${section} grid gap-12 md:grid-cols-12 md:gap-6`}>
            <div className="md:col-span-4">
              <h2 className="font-display text-headline font-normal lg:text-headline-lg">Every week leaves you something to show.</h2>
              <p className="mt-4 text-ink-2">Assignments are practical. The exact task depends on the week&apos;s topic.</p>
            </div>
            <ul className="divide-y divide-line border-y border-line md:col-span-7 md:col-start-6">
              {TASKS.map((t) => (
                <li key={t.t} className="flex items-center gap-4 py-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-on-primary-soft"><t.i className="size-5" strokeWidth={1.75} aria-hidden /></span>
                  <span>
                    <span className="block font-display text-title font-medium">{t.t}</span>
                    <span className="text-ink-2">{t.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Curriculum */}
        <section id="curriculum" className={`${container} ${section} scroll-mt-16`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="font-display text-headline font-normal lg:text-headline-lg">The eight-week journey</h2>
            <p className="max-w-xs text-sm text-ink-2">Weekly topics and tasks open on the portal as the curriculum is released.</p>
          </div>
          <ol className="mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY.map((j) => (
              <li key={j.week} className="flex gap-4 border-t border-line pt-4 sm:block">
                <span className="font-display text-headline font-normal tabular-nums text-primary">{String(j.week).padStart(2, "0")}</span>
                <div className="sm:mt-4">
                  <div className="text-sm text-ink-2">Week {j.week} · {j.phase}</div>
                  <h3 className="mt-1 font-display text-title font-medium">{j.title}</h3>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Community */}
        <section id="community" className="scroll-mt-16 border-t border-line bg-surface">
          <div className={`${container} ${section}`}>
            <h2 className="max-w-[36rem] font-display text-headline font-normal lg:text-headline-lg">Learning is better together.</h2>
            <div className="mt-12 grid gap-12 sm:grid-cols-3 sm:gap-6">
              {[
                { i: Timer, t: "Weekly timed trivia", d: "A short quiz against the clock. Accuracy and speed both count." },
                { i: Trophy, t: "Leaderboards", d: "Earn XP for lessons, tasks and trivia, and see where you stand." },
                { i: Star, t: "Member spotlight", d: "AI Lead of the Week and Tech Nerd of the Week, chosen by the team." },
              ].map((c) => (
                <div key={c.t}>
                  <c.i className="size-6 text-primary" strokeWidth={1.75} aria-hidden />
                  <h3 className="mt-4 font-display text-title-lg font-medium">{c.t}</h3>
                  <p className="mt-2 text-ink-2">{c.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Certificate */}
        <section className={`${container} ${section}`}>
          <div className="grid items-center gap-8 rounded-2xl bg-primary-soft p-8 md:grid-cols-12 md:gap-6 lg:p-12">
            <div className="md:col-span-8">
              <h2 className="font-display text-headline font-normal text-on-primary-soft lg:text-headline-lg">Finish the eight weeks, earn your certificate.</h2>
              <p className="mt-4 max-w-[34rem] text-on-primary-soft">Complete each week&apos;s lessons, quiz and assignment to unlock a certificate of completion from the Forum for Emerging Technology.</p>
              <ButtonLink href="/signup" size="lg" className="mt-8">Join the bloc <ArrowRight className="size-4" /></ButtonLink>
            </div>
            <div className="md:col-span-4"><CertificatePreview /></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className={`${container} flex flex-col gap-4 py-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between`}>
          <p>© 2026 Forum for Emerging Technology, University of Lagos</p>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-ink">Log in</Link>
            <Link href="/signup" className="hover:text-ink">Join the bloc</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
