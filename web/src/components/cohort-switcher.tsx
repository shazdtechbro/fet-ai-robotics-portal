"use client";

import Link from "next/link";
import { actions, useCohort, useRawDb } from "@/lib/store";
import { STATUS_LABEL, cohortStatus, sortCohorts } from "@/lib/cohorts";
import { cn } from "@/lib/utils";

/** Picks the cohort the admin console is scoped to. Status is shown as text, derived from dates. */
export function CohortSwitcher({ compact }: { compact?: boolean }) {
  const db = useRawDb();
  const current = useCohort();
  const list = sortCohorts(db.cohorts);

  if (!list.length) {
    return <Link href="/admin/cohorts" className="flex h-12 items-center rounded-xl border border-dashed border-outline px-4 text-sm font-medium text-primary">Create your first cohort</Link>;
  }
  return (
    <label className={cn("block", compact && "min-w-0 flex-1")}>
      {!compact && <span className="mb-1 block px-1 text-xs font-medium text-ink-2">Cohort</span>}
      <select
        value={current?.id ?? ""}
        onChange={(e) => actions.setAdminCohort(e.target.value)}
        aria-label="Cohort"
        className={cn(
          "w-full appearance-none truncate rounded-xl border border-outline bg-surface pl-4 pr-10 text-sm font-medium text-ink outline-none focus:border-primary focus:ring-1 focus:ring-primary",
          "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%2345474a%22 stroke-width=%222%22><path d=%22m4 6 4 4 4-4%22/></svg>')] bg-[right_0.75rem_center] bg-no-repeat",
          compact ? "h-10" : "h-12",
        )}
      >
        {list.map((c) => (
          <option key={c.id} value={c.id}>{c.name} · {STATUS_LABEL[cohortStatus(c)]}</option>
        ))}
      </select>
    </label>
  );
}
