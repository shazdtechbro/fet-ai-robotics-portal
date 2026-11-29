"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Select, Textarea } from "@/components/ui";
import { RecipientPicker } from "@/components/recipient-picker";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { overallProgress } from "@/lib/stats";
import { fillTemplate, firstName, fmtDateTime } from "@/lib/utils";
import type { Db, User } from "@/lib/types";

const VARS = [
  { k: "first_name", d: "First name" },
  { k: "name", d: "Full name" },
  { k: "progress", d: "Progress %" },
  { k: "weeks_done", d: "Weeks completed" },
  { k: "department", d: "Department" },
];

const TEMPLATES = [
  { name: "Weekly check-in", subject: "Your week {{weeks_done}} check-in", body: "Hi {{first_name}},\n\nQuick check-in from the AI & Robotics Bloc team. You're {{progress}}% through the released lessons so far.\n\nThis week's lessons, quiz and assignment are on the portal. If anything is unclear, reply to this email or ask in the WhatsApp group.\n\nKeep building,\nThe AI & Robotics Bloc team" },
  { name: "Gentle nudge", subject: "We saved your spot, {{first_name}}", body: "Hi {{first_name}},\n\nWe noticed you haven't been on the portal in a while. No pressure; it's easy to catch up. Each week takes about an hour: a short reading, a video, a quiz and one practical task.\n\nIf something is getting in the way, just reply and let us know.\n\nThe AI & Robotics Bloc team" },
  { name: "Well done", subject: "Great work this week, {{first_name}}", body: "Hi {{first_name}},\n\nYou've completed {{weeks_done}} week(s) so far. That puts you ahead of most of the cohort. Thank you for showing up curious.\n\nThe AI & Robotics Bloc team" },
];

function varsFor(db: Db, u: User) {
  const p = overallProgress(db, u.id);
  return { first_name: firstName(u.name), name: u.name, progress: p.pct, weeks_done: p.completedWeeks, department: u.department };
}

function EmailInner() {
  const db = useDb();
  const cohort = useCohort();
  const params = useSearchParams();
  const to = params.get("to");
  const [ids, setIds] = useState<string[]>(to ? [to] : []);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [previewId, setPreviewId] = useState<string>("");
  const [sending, setSending] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const recipients = ids.map((id) => db.users.find((u) => u.id === id)).filter(Boolean) as User[];
  const previewUser = recipients.find((u) => u.id === previewId) ?? recipients[0];
  const canSend = recipients.length > 0 && subject.trim().length > 0 && body.trim().length > 0;

  function insertVar(k: string) {
    const el = bodyRef.current;
    const token = `{{${k}}}`;
    if (!el) return setBody(body + token);
    const s = el.selectionStart, e = el.selectionEnd;
    setBody(body.slice(0, s) + token + body.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  }

  async function send() {
    setSending(true);
    try {
      const r = await actions.sendEmail(subject, body, ids);
      if (r.failed.length) toast(`Sent ${r.sent}. ${r.failed.length} failed: ${r.failed.map((f) => f.email).join(", ")}`, "error");
      else toast(`Email sent to ${r.sent} student${r.sent === 1 ? "" : "s"}`);
      setSubject(""); setBody(""); setIds([]);
    } catch { /* snackbar shown */ } finally { setSending(false); }
  }

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Email students" sub="Each student receives their own copy, personalised with the fields below. Emails are sent from your connected Gmail." />

      <div className="grid gap-12 lg:grid-cols-[1fr_1fr]">
        <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (canSend) send(); }}>
          <Field label="To"><RecipientPicker db={db} value={ids} onChange={setIds} /></Field>
          <Field label="Start from a template (optional)">
            <Select value="" onChange={(e) => { const t = TEMPLATES.find((x) => x.name === e.target.value); if (t) { setSubject(t.subject); setBody(t.body); } }}>
              <option value="">Choose a template</option>
              {TEMPLATES.map((t) => <option key={t.name}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Week 2 is live" /></Field>
          <div>
            <Field label="Message"><Textarea ref={bodyRef} rows={12} value={body} onChange={(e) => setBody(e.target.value)} placeholder={"Hi {{first_name}},\n\n"} /></Field>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-2">Insert:</span>
              {VARS.map((v) => (
                <button key={v.k} type="button" onClick={() => insertVar(v.k)} className="h-8 rounded-lg border border-outline px-3 text-xs font-medium text-ink-2 hover:bg-black/[0.04]" title={v.d}>{v.d}</button>
              ))}
            </div>
          </div>
          <Button type="submit" size="lg" loading={sending} disabled={!canSend}><Send className="size-4" /> {sending ? "Sending" : `Send to ${recipients.length || 0} student${recipients.length === 1 ? "" : "s"}`}</Button>
        </form>

        <section>
          <SectionTitle action={recipients.length > 1 && (
            <select value={previewUser?.id} onChange={(e) => setPreviewId(e.target.value)} className="h-10 rounded-xl border border-outline bg-surface px-3 text-sm" aria-label="Preview as">
              {recipients.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          )}>Preview</SectionTitle>
          <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
            {previewUser ? (
              <>
                <div className="border-b border-line pb-4 text-sm">
                  <div><span className="text-ink-2">To: </span>{previewUser.name} &lt;{previewUser.email}&gt;</div>
                  <div className="mt-1 font-medium">{fillTemplate(subject || "(no subject)", varsFor(db, previewUser))}</div>
                </div>
                <p className="mt-4 whitespace-pre-wrap leading-relaxed">{fillTemplate(body || "Your message preview appears here.", varsFor(db, previewUser))}</p>
              </>
            ) : <p className="text-ink-2">Choose at least one student to see how the email will look for them.</p>}
          </div>

          {db.emails.length > 0 && (
            <div className="mt-12">
              <SectionTitle>Sent</SectionTitle>
              <ul className="divide-y divide-line border-y border-line">
                {db.emails.slice(0, 10).map((e) => (
                  <li key={e.id} className="py-3">
                    <div className="truncate font-medium">{e.subject}</div>
                    <div className="text-sm text-ink-2">{e.sent ?? e.recipients.length} of {e.recipients.length} delivered{e.failed?.length ? ` · ${e.failed.length} failed` : ""} · {fmtDateTime(e.sentAt)}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function EmailPage() {
  return <Suspense><EmailInner /></Suspense>;
}
