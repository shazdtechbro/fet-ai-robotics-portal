"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Input } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions } from "@/lib/store";

function ResetInner() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return setErr("Use at least 8 characters.");
    if (pw !== pw2) return setErr("The passwords don't match.");
    setErr("");
    setBusy(true);
    try {
      await actions.resetPassword(token, pw);
      toast("Password updated. Log in with your new password.");
      router.push("/login");
    } catch { /* snackbar shown */ } finally { setBusy(false); }
  }

  return (
    <AuthShell side={{ title: "Choose a new password.", body: "Pick something you haven't used elsewhere. You'll stay signed in on this device after logging in." }}>
      <h1 className="font-display text-headline font-normal lg:text-headline-lg">New password</h1>
      {!token ? (
        <p className="mt-4 text-ink-2">This link is missing its reset code. Request a new one from the <Link href="/login" className="font-medium text-primary">log in page</Link>.</p>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <Field label="New password" hint="At least 8 characters"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirm new password" error={err}><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          <Button type="submit" size="lg" full loading={busy}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPage() {
  return <Suspense><ResetInner /></Suspense>;
}
