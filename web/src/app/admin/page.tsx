"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar, PageHeader, Progress, SectionTitle } from "@/components/ui";
import { useCohort, useDb } from "@/lib/store";
import { STATUS_LABEL, cohortStatus, currentWeek, startLabel } from "@/lib/cohorts";
import { useNow } from "@/lib/use-now";
import { lastActive, overallProgress, riskLevel, weekCompletion } from "@/lib/stats";
import { timeAgo } from "@/lib/utils";

export default function AdminOverview() {
  const db = useDb();
  const cohort = useCohort();
  const students = db.users.filter((u) => u.role === "student");
  const weeks = db.weeks.filter((w) => w.published);
  const latest = weeks.at(-1);
  const now = useNow();
  const weekAgo = now - 7 * 86400000;
  const active = students.filter((u) => { const l = lastActive(db, u.id); return l && new Date(l).getTime() > weekAgo; }).length;
  const pending = db.submissions.filter((s) => s.status === "pending");
  const avg = students.length ? Math.round(students.reduce((s, u) => s + overallProgress(db, u.id).pct, 0) / students.length) : 0;
  const atRisk = students.filter((u) => riskLevel(db, u.id) === "at-risk");
  const latestDone = latest ? students.filter((u) => weekCompletion(db, u.id, latest).complete).length : 0;

  const stats = [
    { l: "Students", v: students.length, s: `${active} active in the last 7 days` },
    { l: "Average progress", v: `${avg}%`, s: "Across released weeks" },
    { l: latest ? `Week ${latest.week} complete` : "Latest week", v: latest ? `${latestDone} of ${students.length}` : "–", s: latest?.title ?? "No week released" },
    { l: "Awaiting review", v: pending.length, s: "Assignment submissions" },
  ];

  return (
    <div>
      <PageHeader eyebrow={cohort ? `${cohort.name} · ${STATUS_LABEL[cohortStatus(cohort)]}${currentWeek(cohort) ? ` · week ${currentWeek(cohort)}` : ""}` : undefined} title="Overview" sub={cohort ? (cohortStatus(cohort) === "unscheduled" ? "Set this cohort's start date on the Cohorts page." : cohortStatus(cohort) === "upcoming" ? `Starts ${startLabel(cohort.startDate)}. Upload week 1 and share the join link.` : "This cohort at a glance.") : "Create a cohort to get started."} />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-y border-line py-6 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.l}>
            <dt className="text-sm text-ink-2">{s.l}</dt>
            <dd className="mt-1 font-display text-headline font-normal tabular-nums">{s.v}</dd>
            <dd className="mt-1 text-sm text-ink-2">{s.s}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section>
          <SectionTitle action={<Link href="/admin/students?filter=at-risk" className="text-sm font-medium text-primary">View all</Link>}>Needs attention</SectionTitle>
          <p className="-mt-1 mb-4 text-sm text-ink-2">Under 25% progress. A quick WhatsApp message often helps.</p>
          {weeks.length === 0 ? <p className="text-ink-2">Nothing to track until week 1 is released.</p> : atRisk.length === 0 ? <p className="text-ink-2">Everyone is on track.</p> : (
            <ul className="divide-y divide-line border-y border-line">
              {atRisk.slice(0, 6).map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/students?id=${u.id}`} className="-mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-2 hover:bg-black/[0.04]">
                    <Avatar avatar={u.avatar} name={u.name} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{u.name}</span>
                      <span className="block truncate text-sm text-ink-2">{overallProgress(db, u.id).pct}% · {lastActive(db, u.id) ? `active ${timeAgo(lastActive(db, u.id)!)}` : "no activity yet"}</span>
                    </span>
                    <ChevronRight className="size-5 text-ink-2" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <SectionTitle action={<Link href="/admin/submissions" className="text-sm font-medium text-primary">Review</Link>}>Latest submissions</SectionTitle>
          {pending.length === 0 ? <p className="text-ink-2">Nothing waiting for review.</p> : (
            <ul className="divide-y divide-line border-y border-line">
              {[...pending].sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt)).slice(0, 6).map((s) => {
                const u = db.users.find((x) => x.id === s.userId);
                return (
                  <li key={s.id}>
                    <Link href={`/admin/submissions?id=${s.id}`} className="-mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-2 hover:bg-black/[0.04]">
                      {u && <Avatar avatar={u.avatar} name={u.name} size={36} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{u?.name}</span>
                        <span className="block truncate text-sm text-ink-2">Week {s.week} · {timeAgo(s.submittedAt)}</span>
                      </span>
                      <ChevronRight className="size-5 text-ink-2" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {weeks.length > 0 && (
        <section className="mt-12">
          <SectionTitle>Completion by week</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {weeks.map((w) => {
              const done = students.filter((u) => weekCompletion(db, u.id, w).complete).length;
              const pct = students.length ? Math.round((done / students.length) * 100) : 0;
              return (
                <li key={w.week} className="flex items-center gap-4 py-3">
                  <span className="w-20 shrink-0 text-sm text-ink-2">Week {w.week}</span>
                  <Progress value={pct} className="flex-1" />
                  <span className="w-28 shrink-0 text-right text-sm tabular-nums text-ink-2">{done} of {students.length} done</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
