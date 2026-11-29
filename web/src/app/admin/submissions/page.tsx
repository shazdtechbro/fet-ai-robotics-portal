"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Avatar, Button, Empty, Field, PageHeader, Segmented, Sheet, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { ART, ASSIGNMENT_LABEL } from "@/lib/assets";
import { cn, fmtDateTime, timeAgo } from "@/lib/utils";

function SubmissionsInner() {
  const db = useDb();
  const cohort = useCohort();
  const router = useRouter();
  const params = useSearchParams();
  const [status, setStatus] = useState<"pending" | "reviewed" | "all">("pending");
  const [week, setWeek] = useState<string>("all");
  const openId = params.get("id");
  const open = db.submissions.find((s) => s.id === openId);
  const [score, setScore] = useState(8);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const [formFor, setFormFor] = useState<string | null>(null);
  if (open && formFor !== open.id) { setFormFor(open.id); setScore(open.score ?? 8); setFeedback(open.feedback ?? ""); }

  const weeks = [...new Set(db.submissions.map((s) => s.week))].sort();
  const list = db.submissions
    .filter((s) => status === "all" || s.status === status)
    .filter((s) => week === "all" || s.week === Number(week))
    .sort((a, b) => +new Date(a.submittedAt) - +new Date(b.submittedAt));
  const pendingIds = db.submissions.filter((s) => s.status === "pending").sort((a, b) => +new Date(a.submittedAt) - +new Date(b.submittedAt)).map((s) => s.id);

  async function save() {
    if (!open) return;
    setSaving(true);
    try { await actions.reviewSubmission(open.id, score, feedback.trim()); }
    catch { setSaving(false); return; }
    setSaving(false);
    toast("Review saved. The student can see it now and gets an email.");
    const next = pendingIds.find((id) => id !== open.id);
    router.push(next ? `/admin/submissions?id=${next}` : "/admin/submissions", { scroll: false });
  }

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Submissions" sub="Oldest first. Score out of 10 and leave a sentence of feedback; students see it on their assignment page." />
      <div className="mb-6 flex flex-col gap-4 sm:flex-row">
        <Segmented value={status} onChange={setStatus} options={[{ value: "pending", label: `To review (${pendingIds.length})` }, { value: "reviewed", label: "Reviewed" }, { value: "all", label: "All" }]} />
        {weeks.length > 1 && <Segmented value={week} onChange={setWeek} options={[{ value: "all", label: "All weeks" }, ...weeks.map((w) => ({ value: String(w), label: `Week ${w}` }))]} />}
      </div>

      {list.length === 0 ? <Empty art={ART.emptySuccess} title={status === "pending" ? "All caught up" : "No submissions"} body={status === "pending" ? "Every submission has been reviewed." : undefined} /> : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((s) => {
            const u = db.users.find((x) => x.id === s.userId);
            return (
              <li key={s.id}>
                <button onClick={() => router.push(`/admin/submissions?id=${s.id}`, { scroll: false })} className="-mx-3 flex min-h-16 w-full items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-black/[0.04]">
                  {u && <Avatar avatar={u.avatar} name={u.name} size={40} />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{u?.name}</span>
                    <span className="block truncate text-sm text-ink-2">Week {s.week} · {ASSIGNMENT_LABEL[s.type]} · {timeAgo(s.submittedAt)}</span>
                  </span>
                  <span className={cn("shrink-0 text-sm", s.status === "pending" ? "font-medium text-primary" : "tabular-nums text-ink-2")}>{s.status === "pending" ? "Review" : `${s.score}/10`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={!!open} onClose={() => router.push("/admin/submissions", { scroll: false })} title={open ? `Week ${open.week}: ${db.weeks.find((w) => w.week === open.week)?.assignment?.title ?? "Assignment"}` : ""} wide>
        {open && (() => {
          const u = db.users.find((x) => x.id === open.userId);
          return (
            <div>
              <div className="flex items-center gap-3 text-sm">
                {u && <Avatar avatar={u.avatar} name={u.name} size={40} />}
                <div><div className="font-medium">{u?.name}</div><div className="text-ink-2">Submitted {fmtDateTime(open.submittedAt)}</div></div>
              </div>
              {open.text && <p className="mt-6 whitespace-pre-wrap rounded-2xl bg-container p-4 leading-relaxed">{open.text}</p>}
              {open.link && <a href={open.link} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 break-all text-primary underline underline-offset-4">{open.link}<ExternalLink className="size-4 shrink-0" /></a>}
              <div className="mt-8">
                <div className="mb-2 text-sm font-medium text-ink-2">Score</div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Score out of 10">
                  {Array.from({ length: 11 }, (_, n) => (
                    <button key={n} role="radio" aria-checked={score === n} onClick={() => setScore(n)} className={cn("size-10 rounded-full border text-sm font-medium tabular-nums", score === n ? "border-primary bg-primary text-white" : "border-outline hover:bg-black/[0.04]")}>{n}</button>
                  ))}
                </div>
              </div>
              <Field label="Feedback" className="mt-6"><Textarea rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="What worked, and one thing to improve" /></Field>
              <div className="mt-6 flex gap-3">
                <Button size="lg" loading={saving} onClick={save}>{open.status === "reviewed" ? "Update review" : pendingIds.length > 1 ? "Save and next" : "Save review"}</Button>
                <Button size="lg" variant="ghost" onClick={() => router.push("/admin/submissions", { scroll: false })}>Close</Button>
              </div>
            </div>
          );
        })()}
      </Sheet>
    </div>
  );
}

export default function SubmissionsPage() {
  return <Suspense><SubmissionsInner /></Suspense>;
}
