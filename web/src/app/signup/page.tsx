"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Avatar, Button, Field, Input } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, useDb } from "@/lib/store";
import { AVATARS } from "@/lib/assets";
import { AvatarPicker } from "@/components/avatar-picker";
import { cn, normalisePhone } from "@/lib/utils";

const LEVELS = ["100L", "200L", "300L", "400L", "500L", "Postgraduate"];

export default function SignupPage() {
  const router = useRouter();
  const db = useDb();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: "", email: "", password: "", whatsapp: "", department: "", level: "", avatar: "initials" });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const [busy, setBusy] = useState(false);
  async function next() {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (f.name.trim().split(" ").length < 2) e.name = "Enter your first and last name.";
      if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email.";
      else if (db.users.some((u) => u.email.toLowerCase() === f.email.toLowerCase())) e.email = "That email already has an account.";
      if (f.password.length < 8) e.password = "Use at least 8 characters.";
    }
    if (step === 1) {
      if (!normalisePhone(f.whatsapp)) e.whatsapp = "Enter a valid Nigerian WhatsApp number, e.g. 0803 123 4567.";
      if (!f.department.trim()) e.department = "Tell us your department.";
      if (!f.level) e.level = "Choose your level.";
    }
    setErr(e);
    if (Object.keys(e).length) return;
    if (step < 2) return setStep(step + 1);
    setBusy(true);
    try {
      const u = await actions.signup({ name: f.name.trim(), email: f.email.trim(), password: f.password, whatsapp: normalisePhone(f.whatsapp)!, department: f.department.trim(), level: f.level, avatar: f.avatar });
      toast("You're in. Welcome to the bloc");
      router.push(u.role === "admin" ? "/admin" : "/app");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't create your account", "error");
    } finally { setBusy(false); }
  }

  const steps = ["Account", "About you", "Your avatar"];

  return (
    <AuthShell side={{ title: "You don't have to know everything to belong here.", body: "Eight weeks of learning, building and sharing with curious students across UNILAG." }}>
      <div className="mb-8 flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium transition", i < step ? "bg-success text-white" : i === step ? "bg-ink text-white" : "bg-black/5 text-muted")}>
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("hidden text-xs font-medium sm:block", i === step ? "text-ink" : "text-muted")}>{s}</span>
            {i < steps.length - 1 && <span className="h-px flex-1 bg-line" />}
          </div>
        ))}
      </div>

      <h1 className="font-display text-headline font-normal lg:text-headline-lg">{["Join the bloc", "A bit about you", "Pick your avatar"][step]}</h1>
      <p className="mt-2 text-muted">
        {step === 0 && <>Already a member? <Link href="/login" className="font-medium text-primary">Log in</Link></>}
        {step === 1 && "Your WhatsApp number lets the bloc team reach you with updates and support."}
        {step === 2 && "This is how you'll appear on leaderboards. Choose what represents you, or keep your initials. You can change it anytime."}
      </p>

      <form onSubmit={(e) => { e.preventDefault(); next(); }} className="mt-8 space-y-4">
        {step === 0 && (
          <>
            <Field label="Full name" error={err.name}><Input autoComplete="name" placeholder="Adaeze Okafor" value={f.name} onChange={set("name")} /></Field>
            <Field label="Email" error={err.email} hint="Your UNILAG student email is preferred."><Input type="email" inputMode="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" value={f.email} onChange={set("email")} /></Field>
            <Field label="Password" error={err.password}><Input type="password" autoComplete="new-password" placeholder="At least 8 characters" value={f.password} onChange={set("password")} /></Field>
          </>
        )}
        {step === 1 && (
          <>
            <Field label="WhatsApp number" error={err.whatsapp}>
              <div className="flex">
                <span className="grid h-12 place-items-center rounded-l-2xl border border-r-0 border-line bg-canvas px-3 text-sm font-medium">+234</span>
                <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="803 123 4567" value={f.whatsapp} onChange={set("whatsapp")} className="rounded-l-none" />
              </div>
            </Field>
            <Field label="Department" error={err.department}><Input placeholder="e.g. Computer Science" value={f.department} onChange={set("department")} /></Field>
            <Field label="Level" error={err.level}>
              <div className="grid grid-cols-3 gap-2">
                {LEVELS.map((l) => (
                  <button type="button" key={l} onClick={() => setF({ ...f, level: l })} className={cn("h-11 rounded-2xl border text-sm font-medium transition", f.level === l ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink/30")}>
                    {l === "Postgraduate" ? "PG" : l}
                  </button>
                ))}
              </div>
            </Field>
          </>
        )}
        {step === 2 && (
          <div>
            <div className="mb-8 flex items-center gap-4">
              <Avatar avatar={f.avatar} name={f.name} size={80} />
              <p className="text-sm text-ink-2">{f.avatar === "initials" ? "Your initials are used until you pick something else." : AVATARS[f.avatar]?.label}</p>
            </div>
            <AvatarPicker value={f.avatar} name={f.name} onChange={(k) => setF({ ...f, avatar: k })} />
          </div>
        )}
        <div className="flex gap-3 pt-2">
          {step > 0 && <Button type="button" variant="outline" size="lg" onClick={() => setStep(step - 1)} aria-label="Back"><ArrowLeft className="size-4" /></Button>}
          <Button type="submit" size="lg" full loading={busy}>{step < 2 ? "Continue" : "Enter the portal"} <ArrowRight className="size-4" /></Button>
        </div>
      </form>
    </AuthShell>
  );
}
