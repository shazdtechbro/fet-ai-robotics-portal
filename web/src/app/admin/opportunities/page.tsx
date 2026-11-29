"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Empty, Field, Input, PageHeader, Select, Sheet, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useRawDb } from "@/lib/store";
import { ART } from "@/lib/assets";
import { daysUntil, fmtDate, timeAgo } from "@/lib/utils";
import type { Opportunity, OpportunityType } from "@/lib/types";

const TYPES: OpportunityType[] = ["Internship", "Hackathon", "Scholarship", "Event", "Course", "Job", "Competition"];
type Form = { id?: string; title: string; org: string; type: OpportunityType; location: string; deadline: string; link: string; description: string; tags: string; cohortIds: string[] };
const empty: Form = { title: "", org: "", type: "Internship", location: "", deadline: "", link: "", description: "", tags: "", cohortIds: [] };

export default function AdminOpportunities() {
  const db = useRawDb();
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [del, setDel] = useState<Opportunity | null>(null);
  const [saving, setSaving] = useState(false);
  const list = [...db.opportunities].sort((a, b) => +new Date(b.postedAt) - +new Date(a.postedAt));
  const saves = (id: string) => Object.values(db.savedOpportunities).filter((ids) => ids.includes(id)).length;

  function edit(o: Opportunity) {
    setErr({});
    setForm({ id: o.id, title: o.title, org: o.org, type: o.type, location: o.location, deadline: o.deadline ?? "", link: o.link, description: o.description, tags: o.tags.join(", "), cohortIds: o.cohortIds ?? [] });
  }

  async function save() {
    if (!form) return;
    const e: Record<string, string> = {};
    if (form.title.trim().length < 4) e.title = "Add a clear title.";
    if (!form.org.trim()) e.org = "Who is offering it?";
    if (!/^https?:\/\/\S+\.\S+/.test(form.link)) e.link = "Enter the full application link, starting with https://";
    if (form.description.trim().length < 20) e.description = "Add a sentence or two so students know if it's for them.";
    setErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
    await actions.upsertOpportunity({
      id: form.id, title: form.title.trim(), org: form.org.trim(), type: form.type, location: form.location.trim() || "Remote",
      deadline: form.deadline || undefined, link: form.link.trim(), description: form.description.trim(),
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      cohortIds: form.cohortIds,
    });
    toast(form.id ? "Opportunity updated" : "Opportunity posted. Students can see it now.");
    setForm(null);
    } catch { /* snackbar shown */ } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title="Opportunities" sub="Internships, hackathons, scholarships and events. Share with every cohort or only the ones you choose." action={<Button onClick={() => { setErr({}); setForm(empty); }}><Plus className="size-4" /> Post opportunity</Button>} />

      {list.length === 0 ? <Empty art={ART.emptyNothing} title="Nothing posted yet" body="Post the first opportunity for your students." /> : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((o) => {
            const d = o.deadline ? daysUntil(o.deadline) : null;
            return (
              <li key={o.id} className="flex items-center gap-4 py-4">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{o.title}</div>
                  <div className="truncate text-sm text-ink-2">{o.cohortIds?.length ? o.cohortIds.map((id) => db.cohorts.find((c) => c.id === id)?.name).filter(Boolean).join(", ") : "All cohorts"} · {o.type} · {o.org} · {d === null ? "No deadline" : d < 0 ? `Closed ${fmtDate(o.deadline!)}` : `Closes ${fmtDate(o.deadline!)}`} · posted {timeAgo(o.postedAt)} · saved by {saves(o.id)}</div>
                </div>
                <button onClick={() => edit(o)} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={`Edit ${o.title}`}><Pencil className="size-4" /></button>
                <button onClick={() => setDel(o)} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={`Delete ${o.title}`}><Trash2 className="size-4" /></button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit opportunity" : "Post an opportunity"} wide>
        {form && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Title" error={err.title}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. AI Research Internship" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Organisation" error={err.org}><Input value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} /></Field>
              <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as OpportunityType })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
              <Field label="Location" hint="Leave empty for Remote"><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Yaba, Lagos" /></Field>
              <Field label="Deadline (optional)"><Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></Field>
            </div>
            <Field label="Application link" error={err.link}><Input type="url" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://" /></Field>
            <Field label="Description" error={err.description}><Textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Who it's for, what it offers, how to apply" /></Field>
            <Field label="Tags (optional)" hint="Comma separated, e.g. Paid, Remote, 300L+"><Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink-2">Who sees it</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={form.cohortIds.length === 0} onClick={() => setForm({ ...form, cohortIds: [] })}
                  className={`h-9 rounded-lg border px-3 text-sm font-medium ${form.cohortIds.length === 0 ? "border-primary bg-primary-soft text-on-primary-soft" : "border-outline text-ink-2 hover:bg-black/[0.04]"}`}>All cohorts</button>
                {db.cohorts.filter((c) => !c.archived).map((c) => {
                  const on = form.cohortIds.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => setForm({ ...form, cohortIds: on ? form.cohortIds.filter((x) => x !== c.id) : [...form.cohortIds, c.id] })}
                      className={`h-9 rounded-lg border px-3 text-sm font-medium ${on ? "border-primary bg-primary-soft text-on-primary-soft" : "border-outline text-ink-2 hover:bg-black/[0.04]"}`}>{c.name}</button>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>{form.id ? "Save changes" : "Post"}</Button>
            </div>
          </form>
        )}
      </Sheet>

      <Sheet open={!!del} onClose={() => setDel(null)} title="Delete this opportunity?">
        <p className="text-ink-2">&ldquo;{del?.title}&rdquo; will disappear for all students, including anyone who saved it. This can&apos;t be undone.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setDel(null)}>Cancel</Button>
          <Button variant="dark" onClick={() => { const d = del; setDel(null); if (d) actions.deleteOpportunity(d.id).then(() => toast("Opportunity deleted"), () => {}); }}>Delete</Button>
        </div>
      </Sheet>
    </div>
  );
}
