"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button, Chip, PageHeader, SectionTitle, Sheet } from "@/components/ui";
import { JsonUploader, downloadJson } from "@/components/json-uploader";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { weekDate } from "@/lib/cohorts";
import { JOURNEY } from "@/lib/mock";
import { WEEK_FIELD_DOCS, WEEK_TEMPLATE, weekContentSchema, toYoutubeId, type WeekContentInput } from "@/lib/schemas";
import { ASSIGNMENT_LABEL } from "@/lib/assets";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import type { WeekContent } from "@/lib/types";

function toInput(w: WeekContent) {
  return {
    week: w.week, title: w.title, theme: w.theme, summary: w.summary, objectives: w.objectives,
    readings: w.readings, videos: w.videos.map((v) => ({ title: v.title, youtube: `https://www.youtube.com/watch?v=${v.youtubeId}`, duration: v.duration, description: v.description })),
    resources: w.resources, assessment: w.assessment.map(({ prompt, options, answer, explanation }) => ({ prompt, options, answer, explanation })),
    assignment: w.assignment, published: w.published,
  };
}

export default function ContentPage() {
  const db = useDb();
  const cohort = useCohort();
  const [week, setWeek] = useState(1);
  const [preview, setPreview] = useState<WeekContentInput | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const current = db.weeks.find((w) => w.week === week);

  const [busy, setBusy] = useState(false);
  async function publish(published: boolean) {
    if (!preview) return;
    setBusy(true);
    try {
      await actions.upsertWeek({ ...preview, week, published });
      setPreview(null);
      toast(published ? `Week ${week} is live for students` : `Week ${week} saved as a draft`);
    } catch { /* snackbar shown */ } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Week content" sub="Upload each week's readings, videos, quiz and assignment as one JSON file. Students see it as soon as it's published." action={<Link href="/admin/guide" className="text-sm font-medium text-primary">Content guide and AI prompt</Link>} />

      <div className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Week">
        {JOURNEY.map((j) => {
          const w = db.weeks.find((x) => x.week === j.week);
          const on = j.week === week;
          return (
            <button key={j.week} role="tab" aria-selected={on} onClick={() => { setWeek(j.week); setPreview(null); }}
              className={cn("flex h-16 w-28 shrink-0 flex-col items-start justify-center rounded-xl border px-3 text-left", on ? "border-primary bg-primary-soft text-on-primary-soft" : "border-line hover:bg-black/[0.04]")}>
              <span className="text-sm font-medium">Week {j.week}</span>
              <span className="text-xs text-ink-2">{w ? (w.published ? "Published" : "Draft") : "Empty"}{cohort && weekDate(cohort, j.week) ? ` · ${fmtDate(weekDate(cohort, j.week)!)}` : ""}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-12 lg:grid-cols-2">
        <section>
          <SectionTitle>{current ? "Replace content" : "Upload content"}</SectionTitle>
          <p className="-mt-1 mb-6 text-sm text-ink-2">The file&apos;s <code className="font-mono">week</code> field is set to {week} automatically.</p>
          <JsonUploader
            schema={weekContentSchema}
            template={{ ...WEEK_TEMPLATE, week }}
            templateName={`week-${week}-template.json`}
            fields={WEEK_FIELD_DOCS}
            transform={(raw) => ({ ...raw, week })}
            onValid={(d) => { setPreview(d); toast("Looks good. Review the preview, then publish."); }}
          />
        </section>

        <section>
          {preview ? (
            <>
              <SectionTitle>Preview</SectionTitle>
              <WeekSummary w={preview} />
              <div className="mt-6 flex flex-wrap gap-3">
                <Button size="lg" loading={busy} onClick={() => publish(true)}>Publish week {week}</Button>
                <Button size="lg" variant="outline" disabled={busy} onClick={() => publish(false)}>Save as draft</Button>
                <Button size="lg" variant="ghost" onClick={() => setPreview(null)}>Discard</Button>
              </div>
            </>
          ) : current ? (
            <>
              <SectionTitle action={<Chip tone={current.published ? "primary" : "neutral"}>{current.published ? "Published" : "Draft"}</Chip>}>Current content</SectionTitle>
              <WeekSummary w={toInput(current)} />
              <p className="mt-4 text-sm text-ink-2">Last updated {fmtDateTime(current.updatedAt)}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant={current.published ? "outline" : "primary"} onClick={() => { const was = current.published; actions.setWeekPublished(week, !was).then(() => toast(was ? "Unpublished: hidden from students" : "Published"), () => {}); }}>
                  {current.published ? "Unpublish" : "Publish"}
                </Button>
                <Button variant="ghost" onClick={() => downloadJson(`week-${week}.json`, toInput(current))}><Download className="size-4" /> Export JSON</Button>
                <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Delete</Button>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-outline p-8 text-center text-ink-2">No content for week {week} yet. Upload a JSON file to add it.</div>
          )}
        </section>
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`Delete week ${week}?`}>
        <p className="text-ink-2">Students lose access to this week&apos;s lessons immediately. Their progress records stay. This can&apos;t be undone, so export the JSON first if you might need it.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="dark" onClick={() => { setConfirmDelete(false); actions.deleteWeek(week).then(() => toast(`Week ${week} deleted`), () => {}); }}>Delete week</Button>
        </div>
      </Sheet>
    </div>
  );
}

function WeekSummary({ w }: { w: WeekContentInput }) {
  return (
    <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
      <div className="text-sm text-primary">Week {w.week} · {w.theme}</div>
      <h3 className="mt-1 font-display text-title-lg font-medium">{w.title}</h3>
      <p className="mt-2 text-sm text-ink-2">{w.summary}</p>
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
        <Row k="Objectives" v={`${w.objectives?.length ?? 0}`} />
        <Row k="Readings" v={(w.readings ?? []).map((r) => `${r.title} (${r.minutes} min)`).join(" · ") || "None"} />
        <Row k="Resources" v={`${w.resources?.length ?? 0} links`} />
        <Row k="Quiz" v={`${w.assessment?.length ?? 0} questions`} />
        <Row k="Assignment" v={w.assignment ? `${ASSIGNMENT_LABEL[w.assignment.type]}: ${w.assignment.title} · due ${fmtDate(w.assignment.dueDate)}` : "None"} />
      </dl>
      {(w.videos ?? []).length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {w.videos!.map((v, i) => {
            const id = toYoutubeId(v.youtube);
            return (
              <li key={i} className="text-sm">
                {id && <Image src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" width={320} height={180} className="aspect-video w-full rounded-xl object-cover" unoptimized />}
                <div className="mt-2 font-medium">{v.title}</div>
                {v.duration && <div className="text-ink-2">{v.duration}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex gap-4 py-2"><dt className="w-24 shrink-0 text-ink-2">{k}</dt><dd className="min-w-0">{v}</dd></div>;
}
