"use client";

import { useState } from "react";
import { Check, Copy, Pencil, Plus } from "lucide-react";
import { Button, Chip, Field, Input, PageHeader, Select, Sheet } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useRawDb } from "@/lib/store";
import { STATUS_LABEL, cohortStatus, currentWeek, endMs, weekDate } from "@/lib/cohorts";
import { fmtDate } from "@/lib/utils";
import type { Cohort } from "@/lib/types";

type Form = { id?: string; name: string; startDate: string; enrolmentOpen: boolean; copyFrom: string };

/** Name ideas: pioneers of computing, AI and robotics, starting close to home. */
const NAMES: { name: string; who: string }[] = [
  { name: "Awojobi", who: "Ayodele Awojobi, UNILAG professor of mechanical engineering and inventor" },
  { name: "Emeagwali", who: "Philip Emeagwali, Nigerian computer scientist known for supercomputing" },
  { name: "Nnaji", who: "Bart Nnaji, Nigerian engineer and pioneer of robotics and automation research" },
  { name: "Turing", who: "Alan Turing, a founder of computer science and artificial intelligence" },
  { name: "Lovelace", who: "Ada Lovelace, who wrote the first published computer program" },
  { name: "Hopper", who: "Grace Hopper, pioneer of programming languages" },
  { name: "Shannon", who: "Claude Shannon, founder of information theory" },
  { name: "Asimov", who: "Isaac Asimov, who coined the word robotics" },
  { name: "Gebru", who: "Timnit Gebru, leading researcher on fair and responsible AI" },
  { name: "Fei-Fei", who: "Fei-Fei Li, who created ImageNet and advanced computer vision" },
  { name: "Jemison", who: "Mae Jemison, engineer, doctor and astronaut" },
  { name: "Babbage", who: "Charles Babbage, who designed the first mechanical computer" },
];
const today = () => { const d = new Date(); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };


function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-sm text-ink-2">{hint}</span>}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative mt-1 h-6 w-11 shrink-0 rounded-full border-2 transition-colors ${checked ? "border-primary bg-primary" : "border-outline bg-container-high"}`}>
        <span className={`absolute top-1/2 size-4 -translate-y-1/2 rounded-full transition-all ${checked ? "left-5 bg-white" : "left-1 bg-ink-2"}`} />
      </button>
    </div>
  );
}

export default function CohortsPage() {
  const db = useRawDb();
  const selected = useCohort();
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [startNow, setStartNow] = useState<Cohort | null>(null);
  const [ideaOffset, setIdeaOffset] = useState(0);
  const used = new Set(db.cohorts.map((c) => c.name.toLowerCase()));
  const ideas = NAMES.filter((n) => !used.has(`cohort ${n.name}`.toLowerCase()));
  const shown = Array.from({ length: Math.min(6, ideas.length) }, (_, i) => ideas[(ideaOffset + i) % ideas.length]);

  const students = (c: Cohort) => db.users.filter((u) => u.role === "student" && u.cohortId === c.id).length;
  const order = (c: Cohort) => ({ unscheduled: 0, active: 1, upcoming: 2, completed: 3, archived: 4 })[cohortStatus(c)];
  const list = [...db.cohorts].sort((a, b) => order(a) - order(b) || (b.startDate ?? "").localeCompare(a.startDate ?? ""));

  function openNew() {
    setErr("");
    setForm({ name: ideas[0] ? `Cohort ${ideas[0].name}` : `Cohort ${db.cohorts.length + 1}`, startDate: "", enrolmentOpen: true, copyFrom: list.find((c) => cohortStatus(c) !== "archived")?.id ?? "" });
  }

  async function save() {
    if (!form) return;
    if (form.name.trim().length < 2) return setErr("Give the cohort a name.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.startDate)) return setErr("Set the cohort's start date (Monday of week 1).");
    setErr("");
    setSaving(true);
    try {
      if (form.id) {
        await actions.updateCohort(form.id, { name: form.name.trim(), startDate: form.startDate, enrolmentOpen: form.enrolmentOpen });
        toast("Cohort updated");
      } else {
        const c = await actions.createCohort({ name: form.name, startDate: form.startDate, enrolmentOpen: form.enrolmentOpen, copyFrom: form.copyFrom || null });
        toast(`${c.name} created${form.copyFrom ? ". Weeks were copied as drafts; publish them when ready." : ""}`);
      }
      setForm(null);
    } catch { /* snackbar shown */ } finally { setSaving(false); }
  }

  async function copyLink(c: Cohort) {
    const url = `${window.location.origin}/signup?cohort=${c.code}`;
    try { await navigator.clipboard.writeText(url); setCopied(c.id); setTimeout(() => setCopied(null), 2000); toast("Join link copied"); }
    catch { toast(url, "info"); }
  }

  return (
    <div>
      <PageHeader title="Cohorts" sub="Run several cohorts at once. Each has its own weeks, trivia, submissions, leaderboard and spotlight." action={<Button size="lg" onClick={openNew}><Plus className="size-4" /> Start a new cohort</Button>} />

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-outline p-8 text-center">
          <p className="text-ink-2">No cohorts yet. Create one to start enrolling students.</p>
          <Button size="lg" className="mt-4" onClick={openNew}><Plus className="size-4" /> Start a new cohort</Button>
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((c) => {
            const st = cohortStatus(c);
            const wk = currentWeek(c);
            const n = students(c);
            return (
              <li key={c.id} className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-title font-medium">{c.name}</span>
                    <Chip tone={st === "active" ? "primary" : "neutral"}>{STATUS_LABEL[st]}{wk ? ` · week ${wk}` : ""}</Chip>
                    {selected?.id === c.id && <span className="text-sm text-ink-2">Viewing in console</span>}
                  </div>
                  <div className="mt-1 text-sm text-ink-2">
                    {weekDate(c, 1) ? `${fmtDate(weekDate(c, 1)!, { day: "numeric", month: "short", year: "numeric" })} to ${fmtDate(new Date(endMs(c)! - 86400000).toISOString(), { day: "numeric", month: "short", year: "numeric" })}` : "Start date not set"} · {n} student{n === 1 ? "" : "s"} · enrolment {c.enrolmentOpen && !c.archived ? "open" : "closed"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(st === "upcoming" || st === "unscheduled") && <Button size="md" onClick={() => setStartNow(c)}>Start today</Button>}
                  {selected?.id !== c.id && <Button variant="tonal" size="md" onClick={() => actions.setAdminCohort(c.id)}>View in console</Button>}
                  {c.enrolmentOpen && !c.archived && (
                    <Button variant="outline" size="md" onClick={() => copyLink(c)}>{copied === c.id ? <Check className="size-4" /> : <Copy className="size-4" />} Join link</Button>
                  )}
                  <Button variant="ghost" size="md" onClick={() => { setErr(""); setForm({ id: c.id, name: c.name, startDate: c.startDate ?? "", enrolmentOpen: c.enrolmentOpen, copyFrom: "" }); }} aria-label={`Edit ${c.name}`}><Pencil className="size-4" /> Edit</Button>
                  <Button variant="ghost" size="md" onClick={() => actions.updateCohort(c.id, { archived: !c.archived, ...(c.archived ? {} : { enrolmentOpen: false }) }).then(() => toast(c.archived ? "Cohort restored" : "Cohort archived. Students keep read-only access."), () => {})}>
                    {c.archived ? "Restore" : "Archive"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={!!startNow} onClose={() => setStartNow(null)} title={`Start ${startNow?.name ?? "this cohort"} today?`}>
        <p className="text-ink-2">Week 1 begins today, and the 8 weeks are planned from today. Students in this cohort will see it as active. Make sure week 1 is published so they have something to start with.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setStartNow(null)}>Cancel</Button>
          <Button onClick={() => { const c = startNow; setStartNow(null); if (c) actions.updateCohort(c.id, { startDate: today() }).then(() => { actions.setAdminCohort(c.id); toast(`${c.name} has started`); }, () => {}); }}>Start today</Button>
        </div>
      </Sheet>

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit cohort" : "Start a new cohort"}>
        {form && (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label="Name" hint="Shown to students and on certificates"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            {!form.id && shown.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm text-ink-2">Name ideas, after pioneers of computing and robotics</span>
                  <button type="button" onClick={() => setIdeaOffset((o) => o + 6)} className="text-sm font-medium text-primary">More ideas</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {shown.map((n) => {
                    const v = `Cohort ${n.name}`;
                    return (
                      <button key={n.name} type="button" title={n.who} aria-pressed={form.name === v} onClick={() => setForm({ ...form, name: v })}
                        className={`h-9 rounded-lg border px-3 text-sm font-medium ${form.name === v ? "border-primary bg-primary-soft text-on-primary-soft" : "border-outline text-ink-2 hover:bg-black/[0.04]"}`}>{n.name}</button>
                    );
                  })}
                </div>
                {NAMES.find((n) => `Cohort ${n.name}` === form.name) && <p className="mt-2 text-sm text-ink-2">{NAMES.find((n) => `Cohort ${n.name}` === form.name)!.who}.</p>}
              </div>
            )}
            <Field label="Start date" hint="Monday of week 1. You choose it; the 8 weeks and their planned dates follow from this."><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
            <Switch label="Enrolment open" hint="Students can choose this cohort when signing up, or join with its link." checked={form.enrolmentOpen} onChange={(v) => setForm({ ...form, enrolmentOpen: v })} />
            {!form.id && (
              <Field label="Start from" hint="Copies all weeks (as drafts) and trivia rounds, with dates moved to the new start date.">
                <Select value={form.copyFrom} onChange={(e) => setForm({ ...form, copyFrom: e.target.value })}>
                  <option value="">Empty: I&apos;ll upload content</option>
                  {db.cohorts.map((c) => <option key={c.id} value={c.id}>Copy content from {c.name}</option>)}
                </Select>
              </Field>
            )}
            {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>{form.id ? "Save changes" : "Create cohort"}</Button>
            </div>
          </form>
        )}
      </Sheet>
    </div>
  );
}
