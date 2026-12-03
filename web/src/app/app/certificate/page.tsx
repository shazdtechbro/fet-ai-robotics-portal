"use client";

import Link from "next/link";
import { ArrowLeft, Check, Printer } from "lucide-react";
import { Button, PageHeader, Progress } from "@/components/ui";
import { Certificate, certificateId } from "@/components/certificate";
import { useStudentCohort, useStudentDb, useMe } from "@/lib/store";
import { overallProgress, weekCompletion } from "@/lib/stats";
import { JOURNEY } from "@/lib/mock";
import { cn } from "@/lib/utils";

export default function CertificatePage() {
  const db = useStudentDb();
  const me = useMe()!;
  const cohort = useStudentCohort();
  const o = overallProgress(db, me.id);
  const awarded = db.submissions.filter((s) => s.userId === me.id).map((s) => s.submittedAt).sort().at(-1) ?? new Date().toISOString();

  return (
    <div>
      <Link href="/app/profile" className="-ml-2 mb-6 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium text-ink-2 hover:bg-black/[0.04] print:hidden"><ArrowLeft className="size-4" /> Profile</Link>

      {o.eligible ? (
        <>
          <div className="print:hidden">
            <PageHeader title="Your certificate" sub="Congratulations on completing the programme. Print it or save it as a PDF (choose landscape)." action={<Button onClick={() => window.print()}><Printer className="size-4" /> Print or save PDF</Button>} />
          </div>
          <div className="print-area"><Certificate s={db.certificate} cohortName={cohort?.name} name={me.name} date={awarded} certId={certificateId(me.id)} /></div>
        </>
      ) : (
        <div className="max-w-2xl">
          <PageHeader eyebrow="Certificate" title={`${o.completedWeeks} of ${o.need} weeks complete`} sub={`Complete ${o.need} of the 8 weeks to unlock your certificate. A week is complete when every reading, video, the quiz (50% or more) and the assignment are done.`} />
          <Progress value={o.certPct} className="h-2" />
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {JOURNEY.map((j) => {
              const w = db.weeks.find((x) => x.week === j.week && x.published);
              const c = w ? weekCompletion(db, me.id, w) : null;
              return (
                <li key={j.week} className="flex items-center gap-4 py-4">
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", c?.complete ? "bg-primary text-white" : "border border-outline")}>{c?.complete && <Check className="size-3" strokeWidth={3} />}</span>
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
