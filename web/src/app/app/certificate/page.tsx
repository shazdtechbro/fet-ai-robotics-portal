"use client";

import Link from "next/link";
import { ArrowLeft, Check, Printer } from "lucide-react";
import { Button, PageHeader, Progress } from "@/components/ui";
import { useDb, useMe } from "@/lib/store";
import { overallProgress, weekCompletion } from "@/lib/stats";
import { JOURNEY, PROGRAM } from "@/lib/mock";
import { cn, fmtDate } from "@/lib/utils";

export default function CertificatePage() {
  const db = useDb();
  const me = useMe()!;
  const o = overallProgress(db, me.id);

  return (
    <div>
      <Link href="/app/profile" className="-ml-2 mb-6 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-black/[0.04] print:hidden"><ArrowLeft className="size-4" /> Profile</Link>

      {o.eligible ? (
        <>
          <div className="print:hidden">
            <PageHeader title="Your certificate" sub="Congratulations on completing the programme." action={<Button onClick={() => window.print()}><Printer className="size-4" /> Print or save as PDF</Button>} />
          </div>
          <article className="mx-auto max-w-3xl rounded-2xl border border-line bg-surface px-8 py-12 text-center shadow-[var(--shadow-card)] sm:px-16 sm:py-16 print:border-0 print:shadow-none">
            <div className="text-sm font-medium uppercase tracking-[0.12em] text-ink-2">Certificate of completion</div>
            <p className="mt-10 text-ink-2">This certifies that</p>
            <h1 className="mt-2 font-display text-headline-lg font-normal">{me.name}</h1>
            <div className="mx-auto mt-6 h-px w-24 bg-line" />
            <p className="mx-auto mt-6 max-w-md text-ink-2">has completed the eight-week learning programme of the {PROGRAM.name}, covering AI foundations, how AI works, robotics, and a practical build project.</p>
            <div className="mt-12 grid grid-cols-2 gap-6 text-sm">
              <div><div className="font-medium">Sanni Shazily Oladipupo</div><div className="text-ink-2">Bloc Head</div></div>
              <div><div className="font-medium">{fmtDate(new Date().toISOString(), { day: "numeric", month: "long", year: "numeric" })}</div><div className="text-ink-2">Date</div></div>
            </div>
            <div className="mt-12 text-sm text-ink-2">{PROGRAM.org} · {PROGRAM.school}</div>
          </article>
        </>
      ) : (
        <div className="max-w-2xl">
          <PageHeader eyebrow="Certificate" title={`${o.completedWeeks} of ${PROGRAM.weeks} weeks complete`} sub={`Complete at least ${Math.ceil((PROGRAM.certificatePassMark / 100) * PROGRAM.weeks)} weeks to unlock your certificate of completion. A week is complete when every reading, video, the quiz (50% or more) and the assignment are done.`} />
          <Progress value={o.certPct} className="h-2" />
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {JOURNEY.map((j) => {
              const w = db.weeks.find((x) => x.week === j.week && x.published);
              const c = w ? weekCompletion(db, me.id, w) : null;
              return (
                <li key={j.week} className="flex items-center gap-4 py-4">
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", c?.complete ? "bg-primary text-white" : "border border-outline")}>
                    {c?.complete && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">Week {j.week}: {w?.title ?? j.title}</span>
                    <span className="block text-sm text-ink-2">{!c ? "Not released yet" : c.complete ? "Complete" : `${c.done} of ${c.total} steps done`}</span>
                  </span>
                  {c && !c.complete && <Link href={`/app/weeks/${j.week}`} className="shrink-0 text-sm font-medium text-primary">Continue</Link>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
