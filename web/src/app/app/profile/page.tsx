"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, LogOut } from "lucide-react";
import { Avatar, Button, Field, Input, PageHeader, Progress, SectionTitle, Select, Sheet, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useDb, useMe } from "@/lib/store";
import { level, overallProgress, userXp, weekCompletion } from "@/lib/stats";
import { AVATARS, AVATAR_KEYS } from "@/lib/assets";
import { JOURNEY } from "@/lib/mock";
import { cn, fmtPhone, normalisePhone } from "@/lib/utils";

const LEVELS = ["100L", "200L", "300L", "400L", "500L", "Postgraduate"];

export default function ProfilePage() {
  const db = useDb();
  const me = useMe()!;
  const router = useRouter();
  const xp = userXp(db, me.id);
  const lv = level(xp);
  const overall = overallProgress(db, me.id);
  const [picker, setPicker] = useState(false);
  const [f, setF] = useState({ name: me.name, whatsapp: fmtPhone(me.whatsapp), department: me.department, level: me.level, bio: me.bio ?? "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const dirty = f.name !== me.name || normalisePhone(f.whatsapp) !== me.whatsapp || f.department !== me.department || f.level !== me.level || f.bio !== (me.bio ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().split(/\s+/).length < 2) er.name = "Enter your first and last name.";
    if (!normalisePhone(f.whatsapp)) er.whatsapp = "Enter a valid Nigerian number, e.g. 0803 123 4567.";
    if (!f.department.trim()) er.department = "Enter your department.";
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 400)); // replaced by the API call in phase 2
    actions.updateProfile(me.id, { name: f.name.trim(), whatsapp: normalisePhone(f.whatsapp)!, department: f.department.trim(), level: f.level, bio: f.bio.trim() || undefined });
    setSaving(false);
    toast("Profile saved");
  }

  return (
    <div>
      <PageHeader title="Profile" />

      <section className="flex items-center gap-4">
        <button onClick={() => setPicker(true)} className="group relative rounded-full" aria-label="Change avatar">
          <Avatar avatar={me.avatar} size={80} />
        </button>
        <div className="min-w-0">
          <div className="font-display text-title-lg font-medium">{me.name}</div>
          <div className="text-sm text-ink-2">{me.department} · {me.level}</div>
          <button onClick={() => setPicker(true)} className="mt-1 text-sm font-medium text-primary">Change avatar</button>
        </div>
      </section>

      <dl className="mt-8 grid grid-cols-3 border-y border-line py-4">
        <div><dt className="text-sm text-ink-2">Level</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{lv.lvl}</dd></div>
        <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">XP</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{xp.toLocaleString()}</dd></div>
        <div className="border-l border-line pl-4"><dt className="text-sm text-ink-2">Weeks done</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{overall.completedWeeks} of 8</dd></div>
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section>
          <SectionTitle>Progress</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {JOURNEY.map((j) => {
              const w = db.weeks.find((x) => x.week === j.week && x.published);
              const c = w ? weekCompletion(db, me.id, w) : null;
              return (
                <li key={j.week} className="flex items-center gap-4 py-3">
                  <span className="w-16 shrink-0 text-sm text-ink-2">Week {j.week}</span>
                  {c ? <Progress value={c.pct} className="flex-1" /> : <span className="flex-1 text-sm text-ink-2">Not released</span>}
                  <span className="w-20 shrink-0 text-right text-sm tabular-nums text-ink-2">{c ? (c.complete ? "Complete" : `${c.pct}%`) : ""}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/app/certificate" className="-mx-3 mt-4 flex min-h-14 items-center justify-between rounded-xl px-3 hover:bg-black/[0.04]">
            <span>
              <span className="block font-medium">Certificate</span>
              <span className="block text-sm text-ink-2">{overall.eligible ? "Ready to view" : `${overall.certPct}% of the way there`}</span>
            </span>
            <ChevronRight className="size-5 text-ink-2" />
          </Link>
        </section>

        <section>
          <SectionTitle>Your details</SectionTitle>
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name" error={err.name}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></Field>
            <Field label="Email" hint="Contact the bloc team to change your email."><Input value={me.email} disabled className="bg-container text-ink-2" /></Field>
            <Field label="WhatsApp number" error={err.whatsapp} hint="Used by the bloc team for updates and support."><Input type="tel" inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Department" error={err.department}><Input value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} /></Field>
              <Field label="Level">
                <Select value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
                  {LEVELS.map((l) => <option key={l}>{l}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Bio (optional)" hint={`${f.bio.length}/160`}><Textarea rows={3} maxLength={160} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="What are you curious about?" /></Field>
            <Button type="submit" size="lg" loading={saving} disabled={!dirty}>{saving ? "Saving" : "Save changes"}</Button>
          </form>
        </section>
      </div>

      <div className="mt-12 border-t border-line pt-6">
        <Button variant="ghost" onClick={() => { actions.logout(); router.push("/"); }}><LogOut className="size-4" /> Log out</Button>
      </div>

      <Sheet open={picker} onClose={() => setPicker(false)} title="Choose your avatar">
        <div className="grid grid-cols-4 gap-4">
          {AVATAR_KEYS.map((k) => (
            <button
              key={k}
              onClick={() => { actions.updateProfile(me.id, { avatar: k }); setPicker(false); toast("Avatar updated"); }}
              aria-label={AVATARS[k].label}
              aria-pressed={me.avatar === k}
              className={cn("grid place-items-center rounded-full p-1", me.avatar === k ? "ring-2 ring-primary" : "hover:bg-black/[0.04]")}
            >
              <Avatar avatar={k} size={64} />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
