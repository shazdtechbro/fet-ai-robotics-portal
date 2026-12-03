"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Avatar, Button, Field, Input, PageHeader, SectionTitle, Select, Sheet } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useRawDb, useMe } from "@/lib/store";
import type { User } from "@/lib/types";

export default function AdminsPage() {
  const db = useRawDb();
  const me = useMe()!;
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [remove, setRemove] = useState<User | null>(null);
  const [membership, setMembership] = useState<User | null>(null);
  const [cohortId, setCohortId] = useState("");
  const [saving, setSaving] = useState(false);
  const eligible = db.cohorts.filter((c) => !c.archived);
  async function saveMembership() {
    if (!membership || !cohortId) return;
    setSaving(true);
    try {
      await actions.setAdminMembership(membership.id, cohortId);
      setMembership(null);
      toast("Cohort membership updated. Admin access is unchanged.");
    } catch { /* snackbar shown by the store */ }
    finally { setSaving(false); }
  }
  const admins = db.users.filter((u) => u.role === "admin");

  const [adding, setAdding] = useState(false);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Enter a valid email address.");
    setErr("");
    setAdding(true);
    let r: Awaited<ReturnType<typeof actions.inviteAdmin>>;
    try { r = await actions.inviteAdmin(email); } catch { setAdding(false); return; }
    setAdding(false);
    if (r === "exists") return setErr("That person is already an admin or already invited.");
    toast(r === "promoted" ? "Done. They have admin access now." : "Invite saved. They become an admin when they sign up with this email.");
    setEmail("");
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="Admins" sub="Admins can manage content, quizzes, students, emails, opportunities and the certificate. Only give access to bloc leads you trust." />

      <form onSubmit={add} className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Field label="Add an admin by email" error={err} hint="If they already have an account, they're promoted immediately." className="flex-1">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="lead@live.unilag.edu.ng" />
        </Field>
        <Button type="submit" size="lg" className="sm:mt-7" loading={adding}><UserPlus className="size-4" /> Add admin</Button>
      </form>

      <section className="mt-12">
        <SectionTitle>Current admins ({admins.length})</SectionTitle>
        <ul className="divide-y divide-line border-y border-line">
          {admins.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar avatar={u.avatar} name={u.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{u.name}{u.id === me.id && " (you)"}</span>
                <span className="block truncate text-sm text-ink-2">{u.email}</span>
                <span className="block truncate text-sm text-ink-2">{db.cohorts.find((c) => c.id === u.cohortId)?.name ?? "Not enrolled in a cohort"}</span>
              </span>
              <Button variant="outline" size="sm" disabled={!eligible.length} onClick={() => {
                setCohortId(eligible.some((c) => c.id === u.cohortId) ? u.cohortId! : eligible.length === 1 ? eligible[0].id : "");
                setMembership(u);
              }}>{u.cohortId ? "Change cohort" : "Join cohort"}</Button>
              {u.id !== me.id && admins.length > 1 && <Button variant="danger" size="sm" onClick={() => setRemove(u)}>Remove</Button>}
            </li>
          ))}
        </ul>
      </section>

      {db.adminInvites.length > 0 && (
        <section className="mt-12">
          <SectionTitle>Pending invites</SectionTitle>
          <p className="-mt-1 mb-4 text-sm text-ink-2">These people become admins when they create an account with this email.</p>
          <ul className="divide-y divide-line border-y border-line">
            {db.adminInvites.map((e) => (
              <li key={e} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1 truncate">{e}</span>
                <Button variant="ghost" size="sm" onClick={() => actions.revokeInvite(e).then(() => toast("Invite cancelled"), () => {})}>Cancel invite</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet open={!!membership} onClose={() => { if (!saving) setMembership(null); }} title="Cohort membership">
        <p className="mb-4 text-ink-2">{membership?.name} will have the same learning access and reminders as other cohort members, and keep admin access.</p>
        <Field label="Learning cohort">
          <Select value={cohortId} onChange={(e) => setCohortId(e.target.value)} disabled={saving}>
            <option value="" disabled>Choose a cohort</option>
            {eligible.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" disabled={saving} onClick={() => setMembership(null)}>Cancel</Button>
          <Button loading={saving} disabled={!cohortId || cohortId === membership?.cohortId} onClick={saveMembership}>Save cohort</Button>
        </div>
      </Sheet>

      <Sheet open={!!remove} onClose={() => setRemove(null)} title="Remove admin access?">
        <p className="text-ink-2">{remove?.name} will become a regular student account and lose access to the admin console. You can add them back later.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setRemove(null)}>Cancel</Button>
          <Button variant="dark" onClick={() => { const u = remove; setRemove(null); if (u) actions.removeAdmin(u.id).then(() => toast("Admin access removed"), () => {}); }}>Remove access</Button>
        </div>
      </Sheet>
    </div>
  );
}
