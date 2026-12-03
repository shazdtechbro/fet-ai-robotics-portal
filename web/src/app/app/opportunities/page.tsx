"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Bookmark, ExternalLink, MapPin } from "lucide-react";
import { ButtonLink, Chip, Empty, PageHeader, Segmented, Sheet } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useStudentDb, useMe } from "@/lib/store";
import { ART } from "@/lib/assets";
import { cn, daysUntil, fmtDate, timeAgo } from "@/lib/utils";
import type { Opportunity } from "@/lib/types";

function deadlineLabel(o: Opportunity) {
  if (!o.deadline) return "No deadline";
  const d = daysUntil(o.deadline);
  if (d < 0) return `Closed ${fmtDate(o.deadline)}`;
  if (d === 0) return "Closes today";
  return `Closes ${fmtDate(o.deadline)} · ${d} day${d === 1 ? "" : "s"} left`;
}

function OpportunitiesInner() {
  const db = useStudentDb();
  const me = useMe()!;
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get("o");
  const saved = db.savedOpportunities[me.id] ?? [];
  const types = useMemo(() => [...new Set(db.opportunities.map((o) => o.type))], [db.opportunities]);
  const [filter, setFilter] = useState<string>("all");

  const list = db.opportunities
    .filter((o) => (filter === "all" ? true : filter === "saved" ? saved.includes(o.id) : o.type === filter))
    .sort((a, b) => {
      const ac = a.deadline && daysUntil(a.deadline) < 0 ? 1 : 0;
      const bc = b.deadline && daysUntil(b.deadline) < 0 ? 1 : 0;
      return ac - bc || +new Date(b.postedAt) - +new Date(a.postedAt);
    });
  const open = db.opportunities.find((o) => o.id === openId);

  function toggleSave(id: string) {
    const was = saved.includes(id);
    actions.toggleSaveOpportunity(me.id, id).catch(() => {});
    toast(was ? "Removed from saved" : "Saved");
  }

  return (
    <div>
      <PageHeader eyebrow="Opportunities" title="Internships, events and more" sub="Shared by the bloc team. Save the ones you're interested in and apply before they close." />

      <Segmented
        className="mb-8"
        value={filter}
        onChange={setFilter}
        options={[{ value: "all", label: "All" }, { value: "saved", label: `Saved (${saved.length})` }, ...types.map((t) => ({ value: t, label: t }))]}
      />

      {list.length === 0 ? (
        <Empty art={ART.emptyNoResults} title={filter === "saved" ? "Nothing saved yet" : "No opportunities here yet"} body={filter === "saved" ? "Tap the bookmark on any opportunity to keep it here." : "Check back soon. New ones are shared every week."} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((o) => {
            const isSaved = saved.includes(o.id);
            const closed = !!o.deadline && daysUntil(o.deadline) < 0;
            return (
              <li key={o.id} className={cn("flex flex-col rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]", closed && "opacity-60")}>
                <div className="flex items-start justify-between gap-4">
                  <Chip>{o.type}</Chip>
                  <button
                    onClick={() => toggleSave(o.id)}
                    aria-pressed={isSaved}
                    aria-label={isSaved ? `Remove ${o.title} from saved` : `Save ${o.title}`}
                    className={cn("-m-2 grid size-10 place-items-center rounded-full hover:bg-black/[0.04]", isSaved ? "text-primary" : "text-ink-2")}
                  >
                    <Bookmark className={cn("size-5", isSaved && "fill-current")} strokeWidth={1.75} />
                  </button>
                </div>
                <button onClick={() => router.push(`/app/opportunities?o=${o.id}`, { scroll: false })} className="mt-4 text-left">
                  <h2 className="font-display text-title font-medium">{o.title}</h2>
                  <p className="mt-1 text-sm text-ink-2">{o.org}</p>
                </button>
                <div className="mt-4 flex items-center gap-2 text-sm text-ink-2"><MapPin className="size-4 shrink-0" strokeWidth={1.75} />{o.location}</div>
                <div className="mt-auto flex items-center justify-between gap-4 pt-6">
                  <span className={cn("text-sm", !closed && o.deadline && daysUntil(o.deadline) <= 7 ? "font-medium text-danger" : "text-ink-2")}>{deadlineLabel(o)}</span>
                  <button onClick={() => router.push(`/app/opportunities?o=${o.id}`, { scroll: false })} className="shrink-0 text-sm font-medium text-primary">Details</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={!!open} onClose={() => router.push("/app/opportunities", { scroll: false })} title={open?.title}>
        {open && (
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <Chip>{open.type}</Chip>
              <span>{open.org}</span>
              <span aria-hidden>·</span>
              <span>{open.location}</span>
            </div>
            <p className="mt-6 leading-relaxed">{open.description}</p>
            {open.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">{open.tags.map((t) => <Chip key={t} tone="outline">{t}</Chip>)}</div>
            )}
            <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
              <div className="flex justify-between py-3"><dt className="text-ink-2">Deadline</dt><dd>{deadlineLabel(open)}</dd></div>
              <div className="flex justify-between py-3"><dt className="text-ink-2">Posted</dt><dd>{timeAgo(open.postedAt)}</dd></div>
            </dl>
            <div className="mt-6 flex gap-3">
              <ButtonLink href={open.link} target="_blank" rel="noopener noreferrer" size="lg" className="flex-1">Apply <ExternalLink className="size-4" /></ButtonLink>
              <button
                onClick={() => toggleSave(open.id)}
                aria-pressed={saved.includes(open.id)}
                className={cn("inline-flex h-12 items-center gap-2 rounded-full border border-outline px-6 text-sm font-medium hover:bg-black/[0.04]", saved.includes(open.id) ? "text-primary" : "text-ink")}
              >
                <Bookmark className={cn("size-4", saved.includes(open.id) && "fill-current")} /> {saved.includes(open.id) ? "Saved" : "Save"}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense>
      <OpportunitiesInner />
    </Suspense>
  );
}
