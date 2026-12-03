"use client";

import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { Art, PageHeader, Progress } from "@/components/ui";
import { useStudentDb, useMe } from "@/lib/store";
import { weekCompletion } from "@/lib/stats";
import { JOURNEY } from "@/lib/mock";
import { WEEK_BADGE } from "@/lib/assets";
import { cn } from "@/lib/utils";

export default function WeeksPage() {
  const db = useStudentDb();
  const me = useMe()!;

  return (
    <div>
      <PageHeader eyebrow="Curriculum" title="Your eight-week journey" sub="Weeks open as the curriculum is released. Finish all steps in a week to complete it." />
      <ol className="divide-y divide-line border-y border-line">
        {JOURNEY.map((j) => {
          const w = db.weeks.find((x) => x.week === j.week && x.published);
          const c = w ? weekCompletion(db, me.id, w) : null;
          const body = (
            <>
              <Art src={WEEK_BADGE[j.week]} className={cn("size-16 shrink-0 sm:size-20", !w && "opacity-40 grayscale")} sizes="80px" />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-muted">Week {j.week} · {w?.theme ?? j.phase}</div>
                <div className={cn("mt-1 font-display text-title font-medium leading-snug ", !w && "text-ink-2")}>{w?.title ?? j.title}</div>
                {c ? (
                  <div className="mt-2 flex items-center gap-3">
                    <Progress value={c.pct} className="max-w-40" />
                    <span className="whitespace-nowrap text-sm text-ink-2">{c.complete ? "Complete" : `${c.done} of ${c.total} steps`}</span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-2 text-sm text-muted"><Lock className="size-3.5" /> Opens when released</div>
                )}
              </div>
              {w && <ChevronRight className="size-5 shrink-0 text-ink-2" />}
            </>
          );
          return (
            <li key={j.week}>
              {w ? (
                <Link href={`/app/weeks/${j.week}`} className="-mx-3 flex items-center gap-4 rounded-2xl px-3 py-4 transition hover:bg-black/[0.03] sm:gap-6">{body}</Link>
              ) : (
                <div className="flex items-center gap-4 py-4 sm:gap-6">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
