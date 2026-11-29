"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Avatar, Button, Field, Input, PageHeader, SectionTitle, Sheet } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useRawDb, useMe } from "@/lib/store";
import type { User } from "@/lib/types";

export default function AdminsPage() {
  const db = useRawDb();
  const me = useMe()!;
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [remove, setRemove] = useState<User | null>(null);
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
            <li key={u.id} className="flex items-center gap-4 py-3">
              <Avatar avatar={u.avatar} name={u.name} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{u.name}{u.id === me.id && " (you)"}</span>
                <span className="block truncate text-sm text-ink-2">{u.email}</span>
              </span>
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
              <li key={e} className="flex items-center gap-4 py-3">
                <span className="min-w-0 flex-1 truncate">{e}</span>
                <Button variant="ghost" size="sm" onClick={() => actions.revokeInvite(e).then(() => toast("Invite cancelled"), () => {})}>Cancel invite</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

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
