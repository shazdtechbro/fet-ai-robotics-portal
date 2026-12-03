"use client";

import { participants } from "@/lib/cohorts";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Avatar, Button, Field, Input, PageHeader, SectionTitle, Select, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useDb } from "@/lib/store";
import { leaderboard } from "@/lib/stats";
import { JOURNEY } from "@/lib/mock";

const TITLES = ["AI Lead of the Week", "Tech Nerd of the Week"];

export default function SpotlightPage() {
  const db = useDb();
  const cohort = useCohort();
  const students = participants(db).sort((a, b) => a.name.localeCompare(b.name));
  const [week, setWeek] = useState(String(Math.max(1, ...db.weeks.filter((w) => w.published).map((w) => w.week))));
  const [title, setTitle] = useState(TITLES[0]);
  const [custom, setCustom] = useState("");
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const top = leaderboard(db, { week: Number(week) }).slice(0, 3);
  const finalTitle = title === "custom" ? custom.trim() : title;

  async function save() {
    if (!userId || !finalTitle || reason.trim().length < 10) return toast("Choose a student, a title and a short reason", "error");
    try {
      await actions.setSpotlight({ week: Number(week), userId, title: finalTitle, reason: reason.trim() });
      toast("Spotlight published on every student's home page");
      setUserId(""); setReason("");
    } catch { /* snackbar shown */ }
  }

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Spotlight" sub="Celebrate members each week. The latest spotlight shows on the home page of everyone in this cohort." />
      <div className="grid gap-12 lg:grid-cols-2">
        <section className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Week"><Select value={week} onChange={(e) => setWeek(e.target.value)}>{JOURNEY.map((j) => <option key={j.week} value={j.week}>Week {j.week}</option>)}</Select></Field>
            <Field label="Title"><Select value={title} onChange={(e) => setTitle(e.target.value)}>{TITLES.map((t) => <option key={t}>{t}</option>)}<option value="custom">Custom title…</option></Select></Field>
          </div>
          {title === "custom" && <Field label="Custom title"><Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Most Helpful Member" /></Field>}
          <Field label="Student"><Select value={userId} onChange={(e) => setUserId(e.target.value)}><option value="">Choose a student</option>{students.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          {top.length > 0 && (
            <div className="text-sm text-ink-2">Top in week {week} trivia:{" "}
              {top.map((r, i) => <button key={r.user.id} onClick={() => setUserId(r.user.id)} className="font-medium text-primary">{i > 0 && ", "}{r.user.name}</button>)}
            </div>
          )}
          <Field label="Why they're being recognised" hint="One or two sentences, shown publicly"><Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Button size="lg" onClick={save}>Publish spotlight</Button>
        </section>

        <section>
          <SectionTitle>Past spotlights</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {[...db.spotlights].sort((a, b) => b.week - a.week).map((s) => {
              const u = db.users.find((x) => x.id === s.userId);
              return (
                <li key={`${s.week}-${s.title}`} className="flex items-start gap-4 py-4">
                  {u && <Avatar avatar={u.avatar} name={u.name} size={40} />}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-accent-deep">{s.title} · Week {s.week}</div>
                    <div className="font-medium">{u?.name}</div>
                    <p className="text-sm text-ink-2">{s.reason}</p>
                  </div>
                  <button onClick={() => actions.removeSpotlight(s.week, s.title).then(() => toast("Spotlight removed"), () => {})} className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label="Remove spotlight"><Trash2 className="size-4" /></button>
                </li>
              );
            })}
            {db.spotlights.length === 0 && <li className="py-4 text-ink-2">None yet.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
