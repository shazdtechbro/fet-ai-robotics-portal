"use client";

import { useRef, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Select, Tabs, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, isLive, useCohort, useDb } from "@/lib/store";
import { cohortStatus, currentWeek } from "@/lib/cohorts";
import { leaderboard, overallProgress, weekCompletion } from "@/lib/stats";
import { AUDIENCES, CHECKIN_VARS, DEFAULT_CHECKINS, normaliseCheckins, pickMessage, renderCheckin, studentState, type Audience, type CheckinMessage, type CheckinSettings } from "@/lib/checkin-email";
import { weeklyEmail } from "@/lib/weekly-email";
import { personalVars, rankInfo, rankLine } from "@/lib/personalize";
import { cn, firstName, fmtDateTime } from "@/lib/utils";

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn("relative h-6 w-11 shrink-0 rounded-full border-2 transition-colors", checked ? "border-primary bg-primary" : "border-outline bg-container-high")}>
      <span className={cn("absolute top-1/2 size-4 -translate-y-1/2 rounded-full transition-all", checked ? "left-5 bg-white" : "left-1 bg-ink-2")} />
    </button>
  );
}

export default function AutomationsPage() {
  const db = useDb();
  const cohort = useCohort();
  const [tab, setTab] = useState<"checkins" | "weekly">("checkins");
  const running = cohort ? cohortStatus(cohort) === "active" : false;
  const wk = cohort ? currentWeek(cohort) : null;
  const students = db.users.filter((u) => u.role === "student");
  const [previewId, setPreviewId] = useState("");
  const preview = students.find((u) => u.id === previewId) ?? students[0];
  const history = db.emails.filter((e) => e.kind === (tab === "weekly" ? "weekly" : "checkin")).slice(0, 8);

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Automated emails" sub="Emails that go out on their own, personalised for every student. Mondays bring the weekly email; on other days, check-ins go out every few days." />
      {!isLive && <p className="mb-6 rounded-xl bg-container px-4 py-3 text-sm text-ink-2">Preview mode: settings are saved here, but emails only send once the API is connected.</p>}
      <Tabs value={tab} onChange={setTab} options={[{ value: "checkins", label: "Check-ins" }, { value: "weekly", label: "Weekly email" }]} className="mb-8" />

      {tab === "checkins" ? (
        <CheckinsPanel key={JSON.stringify(db.checkins ?? DEFAULT_CHECKINS)} initial={normaliseCheckins(db.checkins)} running={running} preview={preview} setPreviewId={setPreviewId} />
      ) : (
        <WeeklyPanel running={running} week={wk} preview={preview} setPreviewId={setPreviewId} />
      )}

      <section className="mt-16">
        <SectionTitle>Recently sent{cohort ? ` to ${cohort.name}` : ""}</SectionTitle>
        {history.length === 0 ? <p className="text-ink-2">Nothing sent yet.</p> : (
          <ul className="divide-y divide-line border-y border-line">
            {history.map((e) => (
              <li key={e.id} className="py-3">
                <div className="font-medium">{e.subject}</div>
                <div className="text-sm text-ink-2">{e.sent ?? e.recipients.length} sent{e.failed?.length ? ` · ${e.failed.length} failed` : ""}{e.week ? ` · week ${e.week}` : ""} · {fmtDateTime(e.sentAt)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );

}

type Student = { id: string; name: string } | undefined;

function CheckinsPanel({ initial, running, preview, setPreviewId }: { initial: CheckinSettings; running: boolean; preview: Student; setPreviewId: (id: string) => void }) {
  const db = useDb();
  const cohort = useCohort();
  const [s, setS] = useState<CheckinSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [openId, setOpenId] = useState<string>(initial.messages[0]?.id ?? "");
  const focused = useRef<{ id: string; field: "subject" | "body"; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const students = db.users.filter((u) => u.role === "student");
  const setMsg = (id: string, patch: Partial<CheckinMessage>) => setS({ ...s, messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) });

  // Preview: the exact message this student would get today
  const weeks = db.weeks.filter((w) => w.published);
  const wkNow = cohort ? currentWeek(cohort) : null;
  let rendered: { subject: string; text: string } | null = null;
  let audience: Audience | null = null;
  if (preview && weeks.length) {
    const prog = Object.entries(db.progress[preview.id] ?? {}).map(([w, p]) => ({ week: Number(w), readingsDone: p.readingsDone, videosDone: p.videosDone, assessmentScore: p.assessmentScore }));
    const st = studentState(weeks, prog, db.submissions.filter((x) => x.userId === preview.id).map((x) => x.week), wkNow);
    audience = st.audience;
    const board = leaderboard(db, "overall").map((r) => ({ id: r.user.id, xp: r.xp }));
    const current = weeks.find((w) => w.week === wkNow) ?? weeks.at(-1)!;
    const turn = db.emails.filter((e) => e.kind === "checkin").length;
    rendered = renderCheckin(pickMessage(s, st.audience, turn), personalVars({
      firstName: firstName(preview.name), name: preview.name, cohort: cohort?.name ?? "your cohort", week: wkNow, weekTitle: current.title, dueDate: current.assignment?.dueDate,
      progress: st.progress, nextStep: st.nextStep, stepsLeft: st.stepsLeft, rank: rankInfo(board, preview.id), senderName: s.senderName, senderTitle: s.senderTitle,
    }));
  }

  function insertVar(k: string) {
    const f = focused.current;
    if (!f) return toast("Click into a subject or message first", "info");
    const token = `{{${k}}}`;
    const el = f.el;
    const st = el.selectionStart ?? el.value.length, en = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, st) + token + el.value.slice(en);
    setMsg(f.id, { [f.field]: next });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(st + token.length, st + token.length); });
  }

  async function save() {
    if (s.messages.some((m) => m.subject.trim().length < 3 || m.body.trim().length < 20)) return toast("Every message needs a subject and a few sentences", "error");
    setSaving(true);
    try { await actions.saveCheckins(s); toast("Check-ins saved"); } catch { /* snackbar shown */ } finally { setSaving(false); }
  }
  async function sendNow() {
    setSending(true);
    try { const r = await actions.sendCheckinNow(); toast(`Check-in sent to ${r.sent} student${r.sent === 1 ? "" : "s"}${r.failed ? `, ${r.failed} failed` : ""}`); }
    catch { /* snackbar shown */ } finally { setSending(false); }
  }

  return (
    <div className="grid gap-12 xl:grid-cols-[1fr_420px]">
      <div className="min-w-0 space-y-10">
        <section className="divide-y divide-line border-y border-line">
          <div className="flex items-center justify-between gap-4 py-4">
            <span><span className="block font-medium">Send check-ins automatically</span><span className="block text-sm text-ink-2">To every student in a running cohort, at 8:00 Lagos time</span></span>
            <Switch checked={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} label="Send check-ins automatically" />
          </div>
          <div className="flex items-center justify-between gap-4 py-4">
            <span><span className="block font-medium">How often</span><span className="block text-sm text-ink-2">Mondays are skipped; that&apos;s the weekly email day</span></span>
            <Select value={s.intervalDays} onChange={(e) => setS({ ...s, intervalDays: Number(e.target.value) })} className="w-44">
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? "Every day" : `Every ${n} days`}</option>)}
            </Select>
          </div>
          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <Field label="Sent from (your name)" hint="Shown in messages as {{sender_name}}"><Input value={s.senderName} onChange={(e) => setS({ ...s, senderName: e.target.value })} /></Field>
            <Field label="Your title" hint="Used in {{signature}}"><Input value={s.senderTitle} onChange={(e) => setS({ ...s, senderTitle: e.target.value })} /></Field>
          </div>
        </section>

        <section>
          <SectionTitle>Messages for each situation</SectionTitle>
          <p className="-mt-1 mb-4 text-sm text-ink-2">Each student automatically gets the message that fits where they are. Add more than one per situation and they rotate.</p>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-2">Insert:</span>
            {CHECKIN_VARS.map((v) => (
              <button key={v.key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertVar(v.key)} className="h-8 rounded-lg border border-outline px-3 text-xs font-medium text-ink-2 hover:bg-black/[0.04]">{v.label}</button>
            ))}
          </div>
          <div className="space-y-8">
            {AUDIENCES.map((a) => {
              const group = s.messages.filter((m) => m.audience === a.key);
              return (
                <div key={a.key}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-title font-medium">{a.label}</h3>
                    <span className="text-sm text-ink-2">{a.when}</span>
                  </div>
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {group.map((m) => (
                      <li key={m.id} className="py-3">
                        <button type="button" onClick={() => setOpenId(openId === m.id ? "" : m.id)} className="flex w-full items-center justify-between gap-4 text-left">
                          <span className="min-w-0 truncate font-medium">{m.subject}</span>
                          <span className="shrink-0 text-sm text-primary">{openId === m.id ? "Close" : "Edit"}</span>
                        </button>
                        {openId === m.id && (
                          <div className="mt-4 space-y-4">
                            <Field label="Subject"><Input value={m.subject} onFocus={(e) => (focused.current = { id: m.id, field: "subject", el: e.currentTarget })} onChange={(e) => setMsg(m.id, { subject: e.target.value })} /></Field>
                            <Field label="Message"><Textarea rows={12} value={m.body} onFocus={(e) => (focused.current = { id: m.id, field: "body", el: e.currentTarget })} onChange={(e) => setMsg(m.id, { body: e.target.value })} /></Field>
                            <div className="flex justify-between">
                              <Button type="button" variant="danger" size="sm" disabled={s.messages.length <= 1} onClick={() => setS({ ...s, messages: s.messages.filter((x) => x.id !== m.id) })}><Trash2 className="size-4" /> Delete message</Button>
                              <Button type="button" variant="ghost" size="sm" onClick={() => { const d = DEFAULT_CHECKINS.messages.find((x) => x.id === m.id); if (d) setMsg(m.id, { subject: d.subject, body: d.body }); else toast("This is a custom message, so there's no original to restore", "info"); }}>Restore original</Button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                    {group.length === 0 && <li className="py-3 text-sm text-ink-2">No message yet. Students in this situation get one from another group.</li>}
                  </ul>
                  <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => { const id = `m_${Date.now()}`; setS({ ...s, messages: [...s.messages, { id, audience: a.key, subject: "Checking in, {{first_name}}", body: "Hi {{first_name}},\n\n\n\n{{signature}}" }] }); setOpenId(id); }}><Plus className="size-4" /> Add a message</Button>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button size="lg" loading={saving} disabled={!dirty} onClick={save}>{dirty ? "Save check-ins" : "Saved"}</Button>
          <Button size="lg" variant="outline" disabled={!running || dirty} loading={sending} onClick={sendNow}><Send className="size-4" /> Send a check-in now</Button>
        </div>
        {!running && <p className="text-sm text-ink-2">Check-ins only go to cohorts that are running. {cohort?.name ?? "This cohort"} hasn&apos;t started or has finished.</p>}
        {dirty && running && <p className="text-sm text-ink-2">Save your changes before sending.</p>}
      </div>

      <aside className="xl:sticky xl:top-10 xl:self-start">
        <SectionTitle action={students.length > 0 && (
          <select value={preview?.id ?? ""} onChange={(e) => setPreviewId(e.target.value)} className="h-10 max-w-48 rounded-xl border border-outline bg-surface px-3 text-sm" aria-label="Preview for student">
            {students.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}>Preview</SectionTitle>
        <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
          {rendered && preview ? (
            <>
              <div className="mb-2 text-sm text-ink-2">Situation: <span className="font-medium text-ink">{AUDIENCES.find((a) => a.key === audience)?.label}</span></div>
              <div className="border-b border-line pb-3 font-medium">{rendered.subject}</div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{rendered.text}</p>
            </>
          ) : <p className="text-ink-2">{students.length ? "Publish at least one week to preview check-ins." : "No students in this cohort yet."}</p>}
        </div>
      </aside>
    </div>
  );
}

function WeeklyPanel({ running, week, preview, setPreviewId }: { running: boolean; week: number | null; preview: Student; setPreviewId: (id: string) => void }) {
  const db = useDb();
  const cohort = useCohort();
  const enabled = db.weeklyEmails?.enabled ?? true;
  const [sending, setSending] = useState(false);
  const students = db.users.filter((u) => u.role === "student");
  const weeks = db.weeks.filter((w) => w.published);
  const current = week ? db.weeks.find((w) => w.week === week && w.published) : null;
  const trivia = week ? db.trivia.find((t) => t.week === week) : null;

  let mail: { subject: string; text: string } | null = null;
  if (preview && week) {
    const o = overallProgress(db, preview.id);
    const last = db.weeks.find((w) => w.week === week - 1 && w.published);
    const lastC = last ? weekCompletion(db, preview.id, last) : null;
    mail = weeklyEmail({
      firstName: firstName(preview.name), cohortName: cohort?.name ?? "your cohort", week,
      content: current ? { title: current.title, summary: current.summary, readings: current.readings, videos: current.videos, assessment: current.assessment, assignment: current.assignment } : null,
      trivia: trivia ? { title: trivia.title, opensAt: trivia.opensAt } : null,
      weeksDone: o.completedWeeks, weeksReleased: weeks.length, progressPct: o.pct, stepsLeftLastWeek: lastC ? lastC.total - lastC.done : 0,
      rankLine: rankLine(rankInfo(leaderboard(db, "overall").map((r) => ({ id: r.user.id, xp: r.xp })), preview.id), cohort?.name ?? "your cohort"),
    });
  }

  async function sendNow() {
    setSending(true);
    try { const r = await actions.sendWeeklyNow(); toast(`Weekly email sent to ${r.sent} student${r.sent === 1 ? "" : "s"}`); }
    catch { /* snackbar shown */ } finally { setSending(false); }
  }

  return (
    <div className="grid gap-12 xl:grid-cols-[1fr_420px]">
      <div className="space-y-6">
        <section className="divide-y divide-line border-y border-line">
          <div className="flex items-center justify-between gap-4 py-4">
            <span><span className="block font-medium">Send the weekly email every Monday</span><span className="block text-sm text-ink-2">At 8:00 Lagos time, to every student in a running cohort: this week&apos;s topic, their steps, the assignment due date and their progress</span></span>
            <Switch checked={enabled} onChange={(v) => actions.setWeeklyEmails(v).then(() => toast(v ? "Weekly emails on" : "Weekly emails off"), () => {})} label="Send the weekly email every Monday" />
          </div>
        </section>
        <p className="text-sm text-ink-2">The weekly email is written for you from each week&apos;s content, so it stays accurate when you update a week. It also nudges students with steps left over from the week before.</p>
        <Button size="lg" variant="outline" disabled={!running} loading={sending} onClick={sendNow}><Send className="size-4" /> Send this week&apos;s email now</Button>
        {!running && <p className="text-sm text-ink-2">Only running cohorts get weekly emails. {cohort?.name ?? "This cohort"} hasn&apos;t started or has finished.</p>}
      </div>
      <aside className="xl:sticky xl:top-10 xl:self-start">
        <SectionTitle action={students.length > 0 && (
          <select value={preview?.id ?? ""} onChange={(e) => setPreviewId(e.target.value)} className="h-10 max-w-48 rounded-xl border border-outline bg-surface px-3 text-sm" aria-label="Preview for student">
            {students.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}>Preview</SectionTitle>
        <div className="rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
          {mail ? (
            <>
              <div className="border-b border-line pb-3 font-medium">{mail.subject}</div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{mail.text}</p>
            </>
          ) : <p className="text-ink-2">The preview appears once this cohort is running and has students.</p>}
        </div>
      </aside>
    </div>
  );
}
