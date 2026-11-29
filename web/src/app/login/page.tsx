"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { nextPath } from "@/lib/next-path";
import { ArrowRight, Eye, EyeOff, ShieldCheck, GraduationCap } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Input, Sheet } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, isLive } from "@/lib/store";
import { ADMIN_ID, DEMO_STUDENT_ID } from "@/lib/mock";

function LoginInner() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email || !password) return setError("Enter your email and password.");
    setBusy(true);
    try {
      const u = await actions.login(email, password);
      if (!u) return setError("We couldn't find an account with that email.");
      toast(`Welcome back, ${u.name.split(" ")[0]}`);
      router.push(nextPath(next, u.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't log in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(resetEmail)) return;
    setResetBusy(true);
    try { await actions.forgotPassword(resetEmail); setResetSent(true); } catch { /* snackbar shown */ } finally { setResetBusy(false); }
  }

  function demo(id: string) {
    actions.loginAs(id);
    router.push(nextPath(next, id === ADMIN_ID ? "admin" : "student"));
  }

  return (
    <AuthShell side={{ title: "Welcome back, builder.", body: "Pick up where you left off: this week's lessons, your task and the trivia board are waiting." }}>
      <h1 className="font-display text-headline font-normal lg:text-headline-lg">Log in</h1>
      <p className="mt-2 text-ink-2">New here? <Link href="/signup" className="font-medium text-primary">Join the bloc</Link></p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Email">
          <Input type="email" inputMode="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-12" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <button type="button" onClick={() => { setForgot(true); setResetEmail(email); setResetSent(false); }} className="text-sm font-medium text-primary">Forgot password?</button>
        </div>
        {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
        <Button type="submit" size="lg" full loading={busy}>Log in <ArrowRight className="size-4" /></Button>
      </form>

      {!isLive && (
        <div className="mt-8 rounded-2xl border border-dashed border-outline p-4">
          <div className="text-sm font-medium text-ink">Preview mode</div>
          <p className="mt-1 text-sm text-ink-2">The live database isn&apos;t connected yet. Explore with demo data:</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" size="md" onClick={() => demo(DEMO_STUDENT_ID)}><GraduationCap className="size-4" /> Student</Button>
            <Button variant="outline" size="md" onClick={() => demo(ADMIN_ID)}><ShieldCheck className="size-4" /> Admin</Button>
          </div>
        </div>
      )}

      <Sheet open={forgot} onClose={() => setForgot(false)} title="Reset your password">
        {resetSent ? (
          <div>
            <p className="text-ink-2">If an account exists for <span className="font-medium text-ink">{resetEmail}</span>, we&apos;ve emailed a link to choose a new password. It works for one hour. Check your spam folder too.</p>
            <Button className="mt-6" onClick={() => setForgot(false)}>Done</Button>
          </div>
        ) : (
          <form onSubmit={sendReset} className="space-y-4">
            <p className="text-ink-2">Enter the email you signed up with and we&apos;ll send you a reset link.</p>
            <Field label="Email"><Input type="email" autoComplete="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} /></Field>
            <Button type="submit" size="lg" full loading={resetBusy} disabled={!isLive}>{isLive ? "Send reset link" : "Available once the database is connected"}</Button>
          </form>
        )}
      </Sheet>
    </AuthShell>
  );
}

export default function LoginPage() {
  return <Suspense><LoginInner /></Suspense>;
}
