"use client";

import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Timer } from "lucide-react";
import { Art, Avatar, ButtonLink, Progress, SectionTitle } from "@/components/ui";
import { useStudentCohort, useStudentDb, useMe } from "@/lib/store";
import { cohortStatus, currentWeek, startLabel } from "@/lib/cohorts";
import { useNow } from "@/lib/use-now";
import { leaderboard, level, overallProgress, userXp, weekCompletion } from "@/lib/stats";
import { WEEK_BADGE } from "@/lib/assets";
import { cn, daysUntil, firstName, fmtDate } from "@/lib/utils";

function greeting() {
  const h = Number(new Date().toLocaleString("en-NG", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function StudentHome() {
  const db = useStudentDb();
  const me = useMe()!;
  const now = useNow();
  const cohort = useStudentCohort();
  const upcoming = cohort ? ["upcoming", "unscheduled"].includes(cohortStatus(cohort, now)) : false;
  const wkNow = cohort ? currentWeek(cohort, now) : null;
  const xp = userXp(db, me.id);
  const lv = level(xp);
  const overall = overallProgress(db, me.id);
  const weeks = db.weeks.filter((w) => w.published);
  const current = weeks.find((w) => !weekCompletion(db, me.id, w).complete) ?? weeks.at(-1);
  const cc = current ? weekCompletion(db, me.id, current) : null;

  const openTrivia = db.trivia.find((t) => new Date(t.opensAt).getTime() <= now && new Date(t.closesAt).getTime() > now && !db.attempts.some((a) => a.userId === me.id && a.week === t.week));
  const spotlight = [...db.spotlights].sort((a, b) => b.week - a.week)[0];
  const spotUser = spotlight && db.users.find((u) => u.id === spotlight.userId);
  const board = leaderboard(db, "overall");
  const myRank = board.find((r) => r.user.id === me.id)?.rank;
  const opps = db.opportunities.slice(0, 3);

  const steps = current && cc
    ? [
        ...current.readings.map((r, i) => ({ label: r.title, sub: `Reading · ${r.minutes} min`, done: cc.progress?.readingsDone.includes(i) ?? false })),
        ...current.videos.map((v, i) => ({ label: v.title, sub: `Video${v.duration ? ` · ${v.duration}` : ""}`, done: cc.progress?.videosDone.includes(i) ?? false })),
        ...(current.assessment.length ? [{ label: "Check your understanding", sub: `${current.assessment.length} questions`, done: (cc.progress?.assessmentScore ?? -1) >= 50 }] : []),
        ...(current.assignment ? [{ label: current.assignment.title, sub: `Assignment · due ${fmtDate(current.assignment.dueDate)}`, done: !!cc.submission }] : []),
      ]
    : [];
  const nextStep = steps.findIndex((s) => !s.done);

  return (
    <div className="space-y-12">
      {/* Greeting + headline stats (typography, not boxes) */}
      <section className="">
        <p className="text-ink-2">{greeting()}, {firstName(me.name)}{cohort ? ` · ${cohort.name}${wkNow ? `, week ${wkNow}` : ""}` : ""}</p>
        <h1 className="mt-1 font-display text-headline font-normal lg:text-headline-lg">
          {upcoming && cohort ? (cohort.startDate ? `${cohort.name} starts ${startLabel(cohort.startDate)}.` : `${cohort.name}: start date to be announced.`) : overall.completedWeeks === 0 ? "Let's get your first week done." : `${overall.completedWeeks} of 8 weeks complete.`}
        </h1>
        {upcoming && <p className="mt-2 max-w-xl text-ink-2">Week 1 opens when the cohort starts. Until then, set up your profile, join the WhatsApp group and look through the opportunities below.</p>}
        <dl className="mt-6 grid grid-cols-3 border-y border-line py-4 text-sm">
          <div>
            <dt className="text-muted">Level</dt>
            <dd className="mt-1 font-display text-title-lg tabular-nums">{lv.lvl}</dd>
          </div>
          <div className="border-l border-line pl-4">
            <dt className="text-muted">XP</dt>
            <dd className="mt-1 font-display text-title-lg tabular-nums">{xp.toLocaleString()}</dd>
          </div>
          <div className="border-l border-line pl-4">
            <dt className="text-muted">Rank</dt>
            <dd className="mt-1 font-display text-title-lg tabular-nums">{myRank ? `#${myRank}` : "–"}</dd>
          </div>
        </dl>
      </section>

      {/* Current week: one actionable card */}
      {current && cc && (
        <section>
          <SectionTitle>Continue learning</SectionTitle>
          <Link href={`/app/weeks/${current.week}`} className="group flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-[var(--shadow-card)] transition sm:gap-6 sm:p-6">
            <Art src={WEEK_BADGE[current.week]} className="size-20 shrink-0 sm:size-28" sizes="112px" />
            <div className="min-w-0 flex-1">
              <div className="text-sm text-muted">Week {current.week} · {current.theme}</div>
              <div className="mt-1 font-display text-title-lg font-medium leading-snug ">{current.title}</div>
              <div className="mt-3 flex items-center gap-3">
                <Progress value={cc.pct} className="max-w-48" />
                <span className="whitespace-nowrap text-sm tabular-nums text-ink-2">{cc.done} of {cc.total}</span>
              </div>
            </div>
            <ChevronRight className="size-5 shrink-0 text-ink-2 transition" />
          </Link>

          {/* Week path as a plain list */}
          <ol className="mt-6">
            {steps.map((s, i) => (
              <li key={i}>
                <Link href={`/app/weeks/${current.week}`} className="flex items-center gap-4 py-3">
                  <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium", s.done ? "bg-primary text-white" : i === nextStep ? "border-2 border-primary text-primary" : "border border-outline text-muted")}>
                    {s.done ? <Check className="size-4" strokeWidth={2.5} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-base", s.done ? "text-muted" : "font-medium")}>{s.label}</span>
                    <span className="block text-sm text-muted">{s.done ? "Done" : i === nextStep ? `Up next · ${s.sub}` : s.sub}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Trivia: actionable, so it gets a container */}
      {openTrivia && (
        <section className="flex flex-col gap-4 rounded-2xl bg-primary-soft p-5 sm:flex-row sm:items-center sm:p-6">
          <Timer className="size-8 shrink-0 text-on-primary-soft" strokeWidth={1.5} />
          <div className="flex-1">
            <div className="font-display text-title-lg font-medium text-on-primary-soft">{openTrivia.title} is open</div>
            <p className="mt-1 text-sm text-on-primary-soft/80">{openTrivia.questions.length} questions · {openTrivia.secondsPerQuestion} seconds each · one attempt · closes {fmtDate(openTrivia.closesAt)}</p>
          </div>
          <ButtonLink href={`/app/trivia/${openTrivia.week}`}>Start trivia <ArrowRight className="size-4" /></ButtonLink>
        </section>
      )}

      <div className="grid gap-12 lg:grid-cols-2">
        {/* Spotlight */}
        {spotlight && spotUser && (
          <section>
            <SectionTitle>Spotlight</SectionTitle>
            <div className="flex items-start gap-4">
              <Avatar avatar={spotUser.avatar} name={spotUser.name} size={64} />
              <div>
                <div className="text-sm font-medium text-accent-deep">{spotlight.title} · Week {spotlight.week}</div>
                <div className="mt-1 font-display text-title-lg font-medium">{spotUser.name}</div>
                <div className="text-sm text-muted">{spotUser.department} · {spotUser.level}</div>
                <p className="mt-2 text-ink-2">{spotlight.reason}</p>
              </div>
            </div>
          </section>
        )}

        {/* Leaderboard preview */}
        <section>
          <SectionTitle action={<Link href="/app/leaderboard" className="text-sm font-medium text-primary">See all</Link>}>Top of the board</SectionTitle>
          <ol className="divide-y divide-line">
            {board.slice(0, 3).map((r) => (
              <li key={r.user.id} className="flex items-center gap-3 py-3">
                <span className="w-5 text-center text-sm font-medium tabular-nums text-muted">{r.rank}</span>
                <Avatar avatar={r.user.avatar} name={r.user.name} size={36} />
                <span className="flex-1 truncate">{r.user.id === me.id ? "You" : r.user.name}</span>
                <span className="text-sm tabular-nums text-ink-2">{r.xp.toLocaleString()} XP</span>
              </li>
            ))}
            {myRank && myRank > 3 && (
              <li className="flex items-center gap-3 py-3">
                <span className="w-5 text-center text-sm font-medium tabular-nums text-primary">{myRank}</span>
                <Avatar avatar={me.avatar} name={me.name} size={36} />
                <span className="flex-1 truncate font-medium">You</span>
                <span className="text-sm tabular-nums text-ink-2">{xp.toLocaleString()} XP</span>
              </li>
            )}
          </ol>
        </section>
      </div>

      {/* Opportunities */}
      <section>
        <SectionTitle action={<Link href="/app/opportunities" className="text-sm font-medium text-primary">View all</Link>}>New opportunities</SectionTitle>
        <ul className="divide-y divide-line">
          {opps.map((o) => {
            const d = o.deadline ? daysUntil(o.deadline) : null;
            return (
              <li key={o.id}>
                <Link href={`/app/opportunities?o=${o.id}`} className="flex items-center gap-4 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.title}</span>
                    <span className="block truncate text-sm text-muted">{o.type} · {o.org}</span>
                  </span>
                  {d !== null && <span className="shrink-0 text-sm text-ink-2">{d > 0 ? `${d} days left` : "Closed"}</span>}
                  <ChevronRight className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
