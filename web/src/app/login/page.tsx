"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck, GraduationCap } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Input } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions } from "@/lib/store";
import { ADMIN_ID, DEMO_STUDENT_ID } from "@/lib/mock";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email || !password) return setError("Enter your email and password.");
    const u = actions.login(email);
    if (!u) return setError("We couldn't find an account with that email.");
    toast(`Welcome back, ${u.name.split(" ")[0]}!`);
    router.push(u.role === "admin" ? "/admin" : "/app");
  }

  function demo(id: string) {
    actions.loginAs(id);
    router.push(id === ADMIN_ID ? "/admin" : "/app");
  }

  return (
    <AuthShell side={{ title: "Welcome back, builder.", body: "Pick up where you left off: this week's lessons, your task and the trivia board are waiting." }}>
      <h1 className="font-display text-headline font-normal lg:text-headline-lg">Log in</h1>
      <p className="mt-2 text-muted">New here? <Link href="/signup" className="font-medium text-primary">Join the bloc</Link></p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Email">
          <Input type="email" inputMode="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input type={show ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-12" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-black/5" aria-label="Toggle password">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <button type="button" onClick={() => toast("A reset link will be emailed once the backend is live.", "info")} className="text-sm font-medium text-primary">Forgot password?</button>
        </div>
        {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">{error}</p>}
        <Button type="submit" size="lg" full>Log in <ArrowRight className="size-4" /></Button>
      </form>

      <div className="mt-8 rounded-2xl border border-dashed border-primary/40 bg-primary-soft/40 p-4">
        <div className="text-xs font-medium uppercase tracking-[0.14em] text-primary">Preview mode</div>
        <p className="mt-1 text-sm text-ink-2">The backend isn&apos;t connected yet. Jump in with demo data:</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={() => demo(DEMO_STUDENT_ID)}><GraduationCap className="size-4" /> Student</Button>
          <Button variant="dark" size="sm" onClick={() => demo(ADMIN_ID)}><ShieldCheck className="size-4" /> Admin</Button>
        </div>
      </div>
    </AuthShell>
  );
}
