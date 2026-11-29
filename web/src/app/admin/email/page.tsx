"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Copy, Plus, Save, Send, Trash2 } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Textarea } from "@/components/ui";
import { RecipientPicker } from "@/components/recipient-picker";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { currentWeek } from "@/lib/cohorts";
import { leaderboard } from "@/lib/stats";
import { normaliseCheckins, studentState } from "@/lib/checkin-email";
import { PERSONAL_VARS, fillTemplate, personalVars, rankInfo } from "@/lib/personalize";
import { DEFAULT_LIBRARY, type LibraryMessage } from "@/lib/message-library";
import { cn, firstName, fmtDateTime } from "@/lib/utils";
import type { User } from "@/lib/types";

function EmailInner() {
  const db = useDb();
  const cohort = useCohort();
  const to = useSearchParams().get("to");
  const library = db.emailTemplates?.length ? db.emailTemplates : DEFAULT_LIBRARY;
  const sender = normaliseCheckins(db.checkins);

  const [ids, setIds] = useState<string[]>(to ? [to] : []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [previewId, setPreviewId] = useState("");
  const [sending, setSending] = useState(false);
  const [savingLib, setSavingLib] = useState(false);
  const focused = useRef<{ field: "subject" | "body"; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);

  const selected = library.find((m) => m.id === selectedId) ?? null;
  const changed = !!selected && (selected.subject !== subject || selected.body !== body || selected.name !== name);
  const recipients = ids.map((id) => db.users.find((u) => u.id === id)).filter(Boolean) as User[];
  const students = db.users.filter((u) => u.role === "student");
  const previewUser = recipients.find((u) => u.id === previewId) ?? recipients[0] ?? students.find((u) => u.id === previewId) ?? students[0];
  const canSend = recipients.length > 0 && subject.trim().length > 0 && body.trim().length > 0;

  // Personalisation exactly as the server does it
  const board = leaderboard(db, "overall").map((r) => ({ id: r.user.id, xp: r.xp }));
  const weeks = db.weeks.filter((w) => w.published);
  const wkNow = cohort ? currentWeek(cohort) : null;
  const current = weeks.find((w) => w.week === wkNow) ?? weeks.at(-1);
  function varsFor(u: User) {
    const prog = Object.entries(db.progress[u.id] ?? {}).map(([w, p]) => ({ week: Number(w), readingsDone: p.readingsDone, videosDone: p.videosDone, assessmentScore: p.assessmentScore }));
    const st = studentState(weeks, prog, db.submissions.filter((x) => x.userId === u.id).map((x) => x.week), wkNow);
    return personalVars({
      firstName: firstName(u.name), name: u.name, department: u.department, cohort: cohort?.name ?? "the bloc",
      week: wkNow, weekTitle: current?.title, dueDate: current?.assignment?.dueDate,
      progress: st.progress, stepsLeft: st.stepsLeft, nextStep: st.nextStep, rank: rankInfo(board, u.id),
      senderName: sender.senderName, senderTitle: sender.senderTitle,
    });
  }

  function pick(m: LibraryMessage) {
    setSelectedId(m.id); setName(m.name); setSubject(m.subject); setBody(m.body);
  }
  function startBlank() {
    setSelectedId(null); setName(""); setSubject(""); setBody("Hi {{first_name}},\n\n\n\n{{signature}}");
  }

  function insertVar(k: string) {
    const f = focused.current;
    if (!f) return toast("Click into the subject or message first", "info");
    const token = `{{${k}}}`;
    const el = f.el;
    const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, s) + token + el.value.slice(e);
    if (f.field === "subject") setSubject(next); else setBody(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  }

  async function saveLibrary(list: LibraryMessage[], msg: string) {
    setSavingLib(true);
    try { await actions.saveEmailTemplates(list); toast(msg); return true; } catch { return false; } finally { setSavingLib(false); }
  }
  const saveChanges = () => selected && saveLibrary(library.map((m) => (m.id === selected.id ? { ...m, name: name.trim() || m.name, subject, body } : m)), "Message updated");
  const saveAsNew = async () => {
    const m: LibraryMessage = { id: `lib_${Date.now()}`, name: name.trim() || subject.trim().slice(0, 40) || "Untitled message", subject, body };
    if (await saveLibrary([...library, m], "Saved to your library")) setSelectedId(m.id);
  };
  const remove = async () => {
    if (!selected || library.length <= 1) return;
    if (await saveLibrary(library.filter((m) => m.id !== selected.id), "Message removed")) startBlank();
  };

  async function send() {
    setSending(true);
    try {
      const r = await actions.sendEmail(subject, body, ids);
      if (r.failed.length) toast(`Sent ${r.sent}. ${r.failed.length} failed: ${r.failed.map((f) => f.email).join(", ")}`, "error");
      else toast(`Sent to ${r.sent} student${r.sent === 1 ? "" : "s"}, each personalised`);
      setIds([]);
    } catch { /* snackbar shown */ } finally { setSending(false); }
  }

  const preview = previewUser ? { subject: fillTemplate(subject || "(no subject)", varsFor(previewUser)), text: fillTemplate(body || "Pick a message from your library or start a new one.", varsFor(previewUser)) } : null;
  const manualSent = db.emails.filter((e) => !e.kind || e.kind === "manual");

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Email students" sub="Pick a saved message, adjust it if you like, and send. Every student gets their own copy with their name, position, distance to the next place, progress and next step." />

      <div className="grid gap-10 xl:grid-cols-[260px_1fr_380px]">
        {/* Library */}
        <section>
          <SectionTitle action={<button onClick={startBlank} className="flex items-center gap-1 text-sm font-medium text-primary"><Plus className="size-4" /> New</button>}>Your messages</SectionTitle>
          <ul className="space-y-1">
            {library.map((m) => (
              <li key={m.id}>
                <button onClick={() => pick(m)} aria-current={selectedId === m.id ? "true" : undefined}
                  className={cn("w-full rounded-xl px-3 py-2 text-left transition-colors", selectedId === m.id ? "bg-primary-soft text-on-primary-soft" : "hover:bg-black/[0.04]")}>
                  <span className="block truncate text-sm font-medium">{m.name}</span>
                  <span className="block truncate text-xs text-ink-2">{m.subject}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Composer */}
        <section className="min-w-0 space-y-5">
          <Field label="To"><RecipientPicker db={db} value={ids} onChange={setIds} /></Field>
          <Field label="Message name" hint="Only you see this, in your library"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Leaderboard update" /></Field>
          <Field label="Subject"><Input value={subject} onFocus={(e) => (focused.current = { field: "subject", el: e.currentTarget })} onChange={(e) => setSubject(e.target.value)} /></Field>
          <div>
            <Field label="Message"><Textarea rows={14} value={body} onFocus={(e) => (focused.current = { field: "body", el: e.currentTarget })} onChange={(e) => setBody(e.target.value)} /></Field>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-2">Personalise:</span>
              {PERSONAL_VARS.map((v) => (
                <button key={v.key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertVar(v.key)} className="h-8 rounded-lg border border-outline px-3 text-xs font-medium text-ink-2 hover:bg-black/[0.04]">{v.label}</button>
              ))}
            </div>
            <p className="mt-2 text-sm text-ink-2"><span className="font-medium text-ink">Rank sentence</span> changes with each student&apos;s position: leaders hear they&apos;re being chased, everyone else hears exactly how much XP moves them up.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" loading={sending} disabled={!canSend} onClick={send}><Send className="size-4" /> {sending ? "Sending" : `Send to ${recipients.length} student${recipients.length === 1 ? "" : "s"}`}</Button>
            {selected && <Button size="lg" variant="outline" loading={savingLib} disabled={!changed} onClick={saveChanges}><Save className="size-4" /> Save changes</Button>}
            <Button size="lg" variant="ghost" disabled={!subject.trim() || !body.trim()} onClick={saveAsNew}><Copy className="size-4" /> Save as new</Button>
            {selected && library.length > 1 && <Button size="lg" variant="danger" onClick={remove}><Trash2 className="size-4" /> Delete</Button>}
          </div>
        </section>

        {/* Preview */}
        <aside className="xl:sticky xl:top-10 xl:self-start">
          <SectionTitle action={(recipients.length || students.length) > 0 && (
            <select value={previewUser?.id ?? ""} onChange={(e) => setPreviewId(e.target.value)} className="h-10 max-w-44 rounded-xl border border-outline bg-surface px-3 text-sm" aria-label="Preview as">
              {(recipients.length ? recipients : students).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          )}>Preview</SectionTitle>
          <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
            {preview && previewUser ? (
              <>
                <div className="border-b border-line pb-3 text-sm">
                  <div className="text-ink-2">To: {previewUser.name}</div>
                  <div className="mt-1 font-medium">{preview.subject}</div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{preview.text}</p>
              </>
            ) : <p className="text-ink-2">No students in this cohort yet.</p>}
          </div>

          {manualSent.length > 0 && (
            <div className="mt-10">
              <SectionTitle>Sent</SectionTitle>
              <ul className="divide-y divide-line border-y border-line">
                {manualSent.slice(0, 8).map((e) => (
                  <li key={e.id} className="py-3">
                    <div className="truncate text-sm font-medium">{e.subject}</div>
                    <div className="text-xs text-ink-2">{e.sent ?? e.recipients.length} of {e.recipients.length} delivered{e.failed?.length ? ` · ${e.failed.length} failed` : ""} · {fmtDateTime(e.sentAt)}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function EmailPage() {
  return <Suspense><EmailInner /></Suspense>;
}
