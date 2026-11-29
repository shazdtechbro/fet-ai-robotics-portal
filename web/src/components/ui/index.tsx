"use client";

import Link from "next/link";
import Image from "next/image";
import { forwardRef, useEffect, type ComponentProps, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { AVATARS } from "@/lib/assets";

/* ---------------- Button (Material 3: filled / tonal / outlined / text) ---------------- */
type Variant = "primary" | "tonal" | "outline" | "ghost" | "dark" | "danger" | "accent";
// Hover/press = state layer only (no movement, no added elevation). See DESIGN.md §7.
const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-deep",
  tonal: "bg-primary-soft text-on-primary-soft hover:bg-[#c3e3d8]",
  outline: "border border-outline bg-transparent text-primary hover:bg-primary/[0.08]",
  ghost: "text-primary hover:bg-primary/[0.08]",
  dark: "bg-ink text-white hover:bg-ink-2",
  danger: "text-danger hover:bg-danger/[0.08]",
  accent: "bg-accent text-ink hover:bg-[#e8a91f]",
};
// Two heights: 40 default, 48 prominent. (sm = 32 for dense admin tables only.)
const SIZES = { sm: "h-8 px-4 text-sm gap-2", md: "h-10 px-6 text-sm gap-2", lg: "h-12 px-6 text-sm gap-2" };

type BtnProps = { variant?: Variant; size?: keyof typeof SIZES; full?: boolean };
const base = "inline-flex shrink-0 select-none items-center whitespace-nowrap justify-center rounded-full font-medium transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;
}

export const Button = forwardRef<HTMLButtonElement, ComponentProps<"button"> & BtnProps & { loading?: boolean }>(function Button(
  { variant = "primary", size = "md", full, loading, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} aria-busy={loading || undefined} disabled={disabled || loading} className={cn(base, VARIANTS[variant], SIZES[size], full && "w-full", loading && "disabled:opacity-100", className)} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  );
});

/** Skeleton block that mirrors final layout while data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-pulse rounded-xl bg-container-high", className)} />;
}

export function ButtonLink({ href, variant = "primary", size = "md", full, className, children, ...rest }: ComponentProps<typeof Link> & BtnProps) {
  return (
    <Link href={href} className={cn(base, VARIANTS[variant], SIZES[size], full && "w-full", className)} {...rest}>
      {children}
    </Link>
  );
}

export function IconButton({ className, ...rest }: ComponentProps<"button">) {
  return <button className={cn("grid size-10 place-items-center rounded-full text-ink-2 transition hover:bg-black/[0.06]", className)} {...rest} />;
}

/* ---------------- Surfaces ---------------- */
/** Use only for independently actionable objects. Prefer whitespace + dividers for grouping. */
export function Card({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-surface shadow-[var(--shadow-card)]", className)} {...rest} />;
}

export function Panel({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-container", className)} {...rest} />;
}

/* ---------------- Chip ---------------- */
export function Chip({ className, tone = "neutral", ...rest }: ComponentProps<"span"> & { tone?: "neutral" | "primary" | "accent" | "outline" | "danger" }) {
  const t = {
    neutral: "bg-container-high text-ink-2",
    primary: "bg-primary-soft text-on-primary-soft",
    accent: "bg-accent-soft text-accent-deep",
    outline: "border border-outline text-ink-2",
    danger: "bg-danger/10 text-danger",
  }[tone];
  return <span className={cn("inline-flex h-7 items-center gap-1 rounded-lg px-3 text-xs font-medium", t, className)} {...rest} />;
}

/* ---------------- 3D art (illustration moments only; art has white backgrounds, so place on white/light surfaces) ---------------- */
export function Art({ src, alt = "", className, float, sizes = "240px", priority }: { src: string; alt?: string; className?: string; float?: boolean; sizes?: string; priority?: boolean }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={1024}
      height={1024}
      sizes={sizes}
      priority={priority}
      draggable={false}
      className={cn("select-none object-contain", className)}
    />
  );
}

/* ---------------- Avatar ---------------- */
/**
 * Students choose their own avatar; the system never assigns a human portrait.
 * "initials" (or any unknown key) renders a neutral monogram from the student's name.
 */
export function Avatar({ avatar, name, size = 40, ring, className }: { avatar: string; name?: string; size?: number; ring?: boolean; className?: string }) {
  const a = AVATARS[avatar];
  const box = cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full", ring && "ring-[3px] ring-surface", className);
  if (!a) {
    const ini = (name ?? "").split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";
    return (
      <span className={cn(box, "bg-primary-soft font-medium text-on-primary-soft")} style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.38)) }} title={name} aria-label={name}>
        {ini}
      </span>
    );
  }
  return (
    <span className={box} style={{ width: size, height: size }} title={a.label}>
      <Image src={a.src} alt={a.label} width={size * 2} height={size * 2} sizes={`${size * 2}px`} className="h-full w-full object-cover" draggable={false} />
    </span>
  );
}

/* ---------------- Progress ---------------- */
export function Progress({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "accent" | "ink" }) {
  const bar = { primary: "bg-primary", accent: "bg-accent", ink: "bg-ink" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-container-high", className)}>
      <div className={cn("h-full rounded-full transition-[width] duration-700", bar)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 64, stroke = 6, color = "var(--color-primary)", track = "var(--color-container-high)", children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * Math.min(100, value)) / 100} className="transition-[stroke-dashoffset] duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ---------------- Form fields (Material outlined) ---------------- */
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-2 block text-sm font-medium text-ink-2">{label}</span>
      {children}
      {error ? <span className="mt-2 block text-xs text-danger">{error}</span> : hint ? <span className="mt-2 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

const inputCls = "w-full rounded-xl border border-outline bg-surface px-4 text-base text-ink outline-none transition placeholder:text-muted/70 hover:border-ink-2 focus:border-primary focus:ring-1 focus:ring-primary";

export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(inputCls, "h-12", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<"textarea">>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(inputCls, "min-h-28 py-3 leading-relaxed", className)} {...rest} />;
});

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <select className={cn(inputCls, "h-12 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%2345474a%22 stroke-width=%222%22><path d=%22m4 6 4 4 4-4%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10", className)} {...rest}>
      {children}
    </select>
  );
}

/* ---------------- Segmented button ---------------- */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn("no-scrollbar inline-flex max-w-full overflow-x-auto rounded-full border border-outline", className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn("h-10 shrink-0 px-4 text-sm font-medium transition", i > 0 && "border-l border-outline", value === o.value ? "bg-primary-soft text-on-primary-soft" : "text-ink-2 hover:bg-black/[0.04]")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Tabs (underline) ---------------- */
export function Tabs<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn("no-scrollbar flex overflow-x-auto border-b border-line", className)}>
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn("relative h-12 shrink-0 px-4 text-sm font-medium transition", value === o.value ? "text-primary" : "text-ink-2 hover:text-ink")}>
          {o.label}
          {value === o.value && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-primary" />}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Sheet / Dialog ---------------- */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/32" onClick={onClose} />
      <div className={cn(" relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-canvas p-6 pb-safe shadow-[var(--shadow-pop)] sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="mx-auto -mt-2 mb-4 h-1 w-8 rounded-full bg-outline sm:hidden" />
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="font-display text-title-lg font-normal">{title}</div>
          <IconButton onClick={onClose} aria-label="Close" className="-mr-2 -mt-1"><X className="size-5" /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Empty state ---------------- */
export function Empty({ art, title, body, action }: { art: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Art src={art} className="mb-5 size-20" />
      <div className="font-display text-title-lg">{title}</div>
      {body && <p className="mt-2 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ---------------- Headings ---------------- */
export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-3", className)}>
      <h2 className="font-display text-title-lg font-medium">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-2 text-sm font-medium text-primary">{eyebrow}</div>}
        <h1 className="font-display text-headline font-normal lg:text-headline-lg">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-2">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** A row in a Material list. Use inside a <ul className="divide-y divide-line"> */
export function ListRow({ leading, title, sub, trailing, href, onClick, className }: { leading?: ReactNode; title: ReactNode; sub?: ReactNode; trailing?: ReactNode; href?: string; onClick?: () => void; className?: string }) {
  const inner = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium text-ink">{title}</span>
        {sub && <span className="block truncate text-sm text-muted">{sub}</span>}
      </span>
      {trailing && <span className="shrink-0">{trailing}</span>}
    </>
  );
  const cls = cn("flex min-h-16 items-center gap-4 py-3 transition", (href || onClick) && "hover:bg-black/[0.03] -mx-3 px-3 rounded-2xl", className);
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  if (onClick) return <button onClick={onClick} className={cn(cls, "w-full text-left")}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}
