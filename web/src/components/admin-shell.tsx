"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LayoutDashboard, Users, Mail, BookOpen, Timer, Inbox, Briefcase, Star, Award, ShieldCheck, Menu, X, LogOut, GraduationCap, CalendarRange, FileCode, Clock } from "lucide-react";
import { CohortSwitcher } from "@/components/cohort-switcher";
import { Logo } from "@/components/brand";
import { Avatar, Skeleton } from "@/components/ui";
import { actions, isLive, useDb, useHydrated, useMe } from "@/lib/store";
import { ADMIN_ID } from "@/lib/mock";
import { loginFor } from "@/lib/next-path";
import { cn } from "@/lib/utils";

export function AdminShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const db = useDb();
  const hydrated = useHydrated();
  const path = usePathname();
  const router = useRouter();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);

  useEffect(() => {
    if (!hydrated) return;
    if (me?.role === "admin") return;
    if (!isLive) actions.loginAs(ADMIN_ID); // preview mode: shared admin links open the console itself
    else if (!me) router.replace(loginFor(window.location.pathname + window.location.search));
    else router.replace("/app");
  }, [hydrated, me, router]);

  if (!hydrated || !me || me.role !== "admin") return <AdminSkeleton />;

  const pending = db.submissions.filter((s) => s.status === "pending").length;
  const NAV: { group: string; items: { href: string; label: string; icon: typeof Users; exact?: boolean; count?: number }[] }[] = [
    { group: "", items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true }] },
    { group: "People", items: [
      { href: "/admin/students", label: "Students", icon: Users },
      { href: "/admin/email", label: "Email", icon: Mail },
      { href: "/admin/automations", label: "Automated emails", icon: Clock },
      { href: "/admin/spotlight", label: "Spotlight", icon: Star },
    ] },
    { group: "Learning", items: [
      { href: "/admin/guide", label: "Content guide", icon: FileCode },
      { href: "/admin/content", label: "Week content", icon: BookOpen },
      { href: "/admin/quizzes", label: "Trivia & quizzes", icon: Timer },
      { href: "/admin/submissions", label: "Submissions", icon: Inbox, count: pending },
    ] },
    { group: "All cohorts", items: [
      { href: "/admin/cohorts", label: "Cohorts", icon: CalendarRange },
      { href: "/admin/opportunities", label: "Opportunities", icon: Briefcase },
      { href: "/admin/certificate", label: "Certificate", icon: Award },
      { href: "/admin/admins", label: "Admins", icon: ShieldCheck },
    ] },
  ];

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-6">
      {NAV.map((g, gi) => (
        <div key={gi}>
          {g.group && <div className="mb-1 px-4 text-xs font-medium text-ink-2">{g.group}</div>}
          <ul>
            {g.items.map((n) => {
              const on = n.exact ? path === n.href : path.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link href={n.href} aria-current={on ? "page" : undefined} className={cn("flex h-12 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors", on ? "bg-primary-soft text-on-primary-soft" : "text-ink-2 hover:bg-black/[0.04]")}>
                    <n.icon className="size-5" strokeWidth={on ? 2.25 : 1.75} />
                    <span className="flex-1">{n.label}</span>
                    {!!n.count && <span className="text-sm tabular-nums" aria-label={`${n.count} to review`}>{n.count}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-line pt-4">
      <Link href="/app" className="flex h-12 items-center gap-3 rounded-full px-4 text-sm font-medium text-ink-2 hover:bg-black/[0.04]"><GraduationCap className="size-5" strokeWidth={1.75} /> Student view</Link>
      <div className="mt-2 flex items-center gap-3 px-4 py-2">
        <Avatar avatar={me.avatar} name={me.name} size={36} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{me.name}</div>
          <div className="truncate text-xs text-ink-2">Admin</div>
        </div>
        <button onClick={() => { actions.logout(); router.push("/"); }} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label="Log out" title="Log out"><LogOut className="size-5" strokeWidth={1.75} /></button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line px-3 py-4 lg:flex">
        <div className="px-3"><Logo href="/admin" /></div>
        <div className="px-1"><CohortSwitcher /></div>
        {nav}
        <div className="mt-auto">{footer}</div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-canvas pl-2 pr-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="grid size-12 place-items-center rounded-full hover:bg-black/[0.04]" aria-label="Open menu"><Menu className="size-6" strokeWidth={1.75} /></button>
          <CohortSwitcher compact />
        </header>
        <main className="mx-auto w-full max-w-6xl animate-fade px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <div className="absolute inset-0 bg-ink/32" onClick={() => setOpen(false)} />
          <aside className="animate-fade absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col gap-6 overflow-y-auto bg-canvas px-3 py-4 shadow-[var(--shadow-pop)]">
            <div className="flex items-center justify-between px-3"><Logo href="/admin" /><button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-black/[0.04]" aria-label="Close menu"><X className="size-5" /></button></div>
            {nav}
            <div className="mt-auto">{footer}</div>
          </aside>
        </div>
      )}
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]" aria-busy="true" aria-label="Loading">
      <aside className="hidden border-r border-line lg:block" />
      <div className="space-y-6 p-4 sm:p-6 lg:p-10"><Skeleton className="h-9 w-56" /><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full rounded-2xl" /></div>
    </div>
  );
}
