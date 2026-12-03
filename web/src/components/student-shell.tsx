"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Home, BookOpen, Timer, Trophy, Briefcase, LogOut, ShieldCheck } from "lucide-react";
import { Logo, Mark } from "@/components/brand";
import { Avatar, Skeleton } from "@/components/ui";
import { actions, isLive, useStudentDb, useStudentCohort, useHydrated, useMe } from "@/lib/store";
import { DEMO_STUDENT_ID } from "@/lib/mock";
import { loginFor } from "@/lib/next-path";
import { userXp } from "@/lib/stats";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Home", icon: Home, exact: true },
  { href: "/app/weeks", label: "Learn", icon: BookOpen },
  { href: "/app/trivia", label: "Trivia", icon: Timer },
  { href: "/app/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/app/opportunities", label: "Opportunities", short: "Jobs & more", icon: Briefcase },
];

export function StudentShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const db = useStudentDb();
  const cohort = useStudentCohort();
  const hydrated = useHydrated();
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!hydrated || me) return;
    if (!isLive) actions.loginAs(DEMO_STUDENT_ID); // preview mode: shared links open the page itself
    else router.replace(loginFor(window.location.pathname + window.location.search));
  }, [hydrated, me, router]);

  if (!hydrated || !me) return <ShellSkeleton />;

  const xp = userXp(db, me.id);
  const active = (n: (typeof NAV)[number]) => (n.exact ? path === n.href : path.startsWith(n.href));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[96px_1fr]">
      {/* Desktop navigation rail */}
      <aside className="sticky top-0 hidden h-dvh print:hidden flex-col items-center border-r border-line py-5 lg:flex">
        <Link href="/app" aria-label="Home"><Mark /></Link>
        <nav className="mt-8 flex flex-col gap-3">
          {NAV.map((n) => {
            const on = active(n);
            return (
              <Link key={n.href} href={n.href} className="group flex w-20 flex-col items-center gap-1">
                <span className={cn("grid h-8 w-14 place-items-center rounded-full transition", on ? "bg-primary-soft text-on-primary-soft" : "text-ink-2 group-hover:bg-black/[0.05]")}>
                  <n.icon className="size-5" strokeWidth={on ? 2.25 : 1.75} />
                </span>
                <span className={cn("text-xs", on ? "font-medium text-ink" : "text-ink-2")}>{n.label === "Opportunities" ? "Opps" : n.label}</span>
              </Link>
            );
          })}
          {me.role === "admin" && (
            <Link href="/admin" className="group flex w-20 flex-col items-center gap-1">
              <span className="grid h-8 w-14 place-items-center rounded-full text-ink-2 group-hover:bg-black/[0.05]"><ShieldCheck className="size-5" strokeWidth={1.75} /></span>
              <span className="text-xs text-ink-2">Admin</span>
            </Link>
          )}
        </nav>
        <div className="mt-auto flex flex-col items-center gap-3">
          <Link href="/app/profile" aria-label="Profile" className={cn("rounded-full", path.startsWith("/app/profile") && "ring-2 ring-primary ring-offset-2 ring-offset-canvas")}>
            <Avatar avatar={me.avatar} name={me.name} size={40} />
          </Link>
          <button onClick={() => { actions.logout(); router.push("/"); }} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.05]" aria-label="Log out" title="Log out">
            <LogOut className="size-5" strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top app bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-canvas print:hidden">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-10">
            <div className="lg:hidden"><Logo href="/app" /></div>
            <div className="hidden text-sm text-ink-2 lg:block">AI &amp; Robotics Bloc{cohort ? ` · ${cohort.name}` : ""}</div>
            <div className="flex items-center gap-3">
              {me.role === "admin" && <Link href="/admin" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-black/[0.05] lg:hidden" aria-label="Admin console"><ShieldCheck className="size-5" /></Link>}
              <Link href="/app/profile" className="text-right text-sm leading-tight">
                <span className="block font-medium tabular-nums">{xp.toLocaleString()} XP</span>
                <span className="hidden text-xs text-muted sm:block">{me.name}</span>
              </Link>
              <Link href="/app/profile" aria-label="Profile" className="lg:hidden"><Avatar avatar={me.avatar} name={me.name} size={36} /></Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl animate-fade px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>

        {/* Mobile navigation bar */}
        <nav className="fixed inset-x-0 bottom-0 z-40 print:hidden border-t border-line bg-container pb-safe pt-3 lg:hidden" aria-label="Main">
          <div className="mx-auto grid max-w-lg grid-cols-5">
            {NAV.map((n) => {
              const on = active(n);
              return (
                <Link key={n.href} href={n.href} className="flex flex-col items-center gap-1">
                  <span className={cn("grid h-8 w-16 place-items-center rounded-full transition", on ? "bg-primary-soft text-on-primary-soft" : "text-ink-2")}>
                    <n.icon className="size-[22px]" strokeWidth={on ? 2.25 : 1.75} />
                  </span>
                  <span className={cn("text-xs", on ? "font-medium text-ink" : "text-ink-2")}>{n.label === "Opportunities" ? "Opps" : n.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}


/** Mirrors the real shell + home layout so content fades in without a jump (DESIGN.md §10). */
export function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[96px_1fr]" aria-busy="true" aria-label="Loading">
      <aside className="hidden border-r border-line lg:block" />
      <div>
        <div className="flex h-16 items-center justify-between border-b border-line px-4 sm:px-6 lg:px-10">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="size-9 rounded-full" />
        </div>
        <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-10 lg:pt-10">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-4/5" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
