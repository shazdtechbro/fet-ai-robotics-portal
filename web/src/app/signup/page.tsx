"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Avatar, Button, Field, Input, Skeleton } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { actions, type PublicCohort } from "@/lib/store";
import { AVATARS } from "@/lib/assets";
import { AvatarPicker } from "@/components/avatar-picker";
import { cn, normalisePhone } from "@/lib/utils";
import { startLabel } from "@/lib/cohorts";

const LEVELS = ["100L", "200L", "300L", "400L", "500L", "Postgraduate"];
const starts = (c: PublicCohort) => (c.startDate ? `starts ${startLabel(c.startDate)}` : "start date to be announced");

function SignupInner() {
  const router = useRouter();
  const code = useSearchParams().get("cohort") ?? undefined;
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: "", email: "", password: "", whatsapp: "", department: "", level: "", avatar: "initials" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [cohorts, setCohorts] = useState<PublicCohort[] | null>(null);
  const [cohortId, setCohortId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [adminSetup, setAdminSetup] = useState(false); // bloc admins can sign up before any cohort exists
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    let alive = true;
    actions.openCohorts(code).then((list) => {
      if (!alive) return;
      setCohorts(list);
      const invited = code ? list.find((c) => c.invited) : undefined;
      if (invited) setCohortId(invited.id);
      else if (list.length === 1) setCohortId(list[0].id);
    }, () => alive && setCohorts([]));
    return () => { alive = false; };
  }, [code]);

  const chosen = cohorts?.find((c) => c.id === cohortId);
  const invited = cohorts?.find((c) => c.invited);
  const closed = cohorts !== null && cohorts.length === 0 && !adminSetup;

  async function next() {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (!cohortId && !adminSetup) e.cohort = "Choose the cohort you're joining.";
      if (f.name.trim().split(/\s+/).length < 2) e.name = "Enter your first and last name.";
      if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email.";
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
      const u = await actions.signup({ name: f.name.trim(), email: f.email.trim(), password: f.password, whatsapp: normalisePhone(f.whatsapp)!, department: f.department.trim(), level: f.level, avatar: f.avatar, cohortId: cohortId || undefined, cohortCode: invited?.id === cohortId ? code : undefined });
      toast(u.role === "admin" ? "Welcome. You have admin access." : `You're in ${chosen?.name ?? "the bloc"}. Welcome.`);
      router.push(u.role === "admin" ? "/admin" : "/app");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't create your account", "error");
    } finally { setBusy(false); }
  }

  const steps = ["Account", "About you", "Your avatar"];

  return (
    <AuthShell side={{ title: "You don't have to know everything to belong here.", body: "Eight weeks of learning, building and sharing with curious students across UNILAG." }}>
      <ol className="mb-8 flex items-center gap-2" aria-label="Sign-up steps">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium", i < step ? "bg-primary text-white" : i === step ? "border-2 border-primary text-primary" : "border border-outline text-ink-2")}>
              {i < step ? <Check className="size-3" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn("hidden text-sm sm:block", i === step ? "font-medium text-ink" : "text-ink-2")}>{s}</span>
            {i < steps.length - 1 && <span className="h-px flex-1 bg-line" />}
          </li>
        ))}
      </ol>

      <h1 className="font-display text-headline font-normal lg:text-headline-lg">{["Join the bloc", "A bit about you", "Pick your avatar"][step]}</h1>
      <p className="mt-2 text-ink-2">
        {step === 0 && <>Already a member? <Link href="/login" className="font-medium text-primary">Log in</Link></>}
        {step === 1 && "Your WhatsApp number lets the bloc team reach you with updates and support."}
        {step === 2 && "This is how you'll appear on leaderboards. Choose what represents you, or keep your initials. You can change it anytime."}
      </p>

      {closed ? (
        <div className="mt-8 rounded-2xl bg-container p-6">
          <div className="font-display text-title font-medium">Enrolment is closed right now</div>
          <p className="mt-2 text-ink-2">The next cohort hasn&apos;t opened yet. Follow the bloc&apos;s WhatsApp group for the announcement, or ask the team for a join link.</p>
          <button type="button" onClick={() => setAdminSetup(true)} className="mt-4 text-sm font-medium text-primary">Setting up the portal as the bloc admin? Continue</button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); next(); }} className="mt-8 space-y-4">
          {step === 0 && (
            <>
              {adminSetup && cohorts?.length === 0 ? (
                <div className="rounded-xl bg-container px-4 py-3 text-sm text-ink-2">Admin setup: use the email listed as an admin. Other emails can join once a cohort opens.</div>
              ) : cohorts === null ? <Skeleton className="h-16 w-full" /> : invited || cohorts.length === 1 ? (
                <div className="rounded-xl bg-primary-soft px-4 py-3 text-on-primary-soft">
                  <div className="text-sm">You&apos;re joining</div>
                  <div className="font-medium">{(invited ?? cohorts[0]).name} · {starts(invited ?? cohorts[0])}</div>
                </div>
              ) : (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-ink-2">Choose your cohort</legend>
                  <div className="space-y-2" role="radiogroup">
                    {cohorts.map((c) => (
                      <button key={c.id} type="button" role="radio" aria-checked={cohortId === c.id} onClick={() => setCohortId(c.id)}
                        className={cn("flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left", cohortId === c.id ? "border-primary bg-primary/[0.05]" : "border-outline hover:bg-black/[0.04]")}>
                        <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", cohortId === c.id ? "border-primary" : "border-outline")}>{cohortId === c.id && <span className="size-2 rounded-full bg-primary" />}</span>
                        <span><span className="block font-medium">{c.name}</span><span className="block text-sm text-ink-2">{starts(c).replace(/^s/, "S")}</span></span>
                      </button>
                    ))}
                  </div>
                  {err.cohort && <p className="mt-2 text-xs text-danger">{err.cohort}</p>}
                </fieldset>
              )}
              <Field label="Full name" error={err.name}><Input autoComplete="name" value={f.name} onChange={set("name")} /></Field>
              <Field label="Email" error={err.email} hint="Your UNILAG student email is preferred."><Input type="email" inputMode="email" autoComplete="email" placeholder="you@live.unilag.edu.ng" value={f.email} onChange={set("email")} /></Field>
              <Field label="Password" error={err.password} hint="At least 8 characters"><Input type="password" autoComplete="new-password" value={f.password} onChange={set("password")} /></Field>
            </>
          )}
          {step === 1 && (
            <>
              <Field label="WhatsApp number" error={err.whatsapp} hint="Nigerian number, e.g. 0803 123 4567">
                <Input type="tel" inputMode="tel" autoComplete="tel" value={f.whatsapp} onChange={set("whatsapp")} />
              </Field>
              <Field label="Department" error={err.department}><Input placeholder="e.g. Computer Science" value={f.department} onChange={set("department")} /></Field>
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-ink-2">Level</legend>
                <div className="grid grid-cols-3 gap-2" role="radiogroup">
                  {LEVELS.map((l) => (
                    <button type="button" key={l} role="radio" aria-checked={f.level === l} onClick={() => setF({ ...f, level: l })}
                      className={cn("h-12 rounded-xl border text-sm font-medium", f.level === l ? "border-primary bg-primary-soft text-on-primary-soft" : "border-outline hover:bg-black/[0.04]")}>
                      {l === "Postgraduate" ? "PG" : l}
                    </button>
                  ))}
                </div>
                {err.level && <p className="mt-2 text-xs text-danger">{err.level}</p>}
              </fieldset>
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
            <Button type="submit" size="lg" full loading={busy} disabled={cohorts === null}>{step < 2 ? "Continue" : "Enter the portal"} <ArrowRight className="size-4" /></Button>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

export default function SignupPage() {
  return <Suspense><SignupInner /></Suspense>;
}
