import Link from "next/link";
import { cn } from "@/lib/utils";

export function Mark({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-xl bg-primary text-white", className)}>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="5" y="8" width="14" height="10" rx="3" />
        <path d="M12 4v4M9.5 12.5v.5M14.5 12.5v.5" />
      </svg>
    </span>
  );
}

export function Logo({ className, href = "/", light }: { className?: string; href?: string; light?: boolean }) {
  return (
    <Link href={href} className={cn("flex items-center gap-3", className)}>
      <Mark />
      <span className={cn("leading-tight", light ? "text-white" : "text-ink")}>
        <span className="block whitespace-nowrap font-display text-base font-medium">AI &amp; Robotics Bloc</span>
        <span className={cn("hidden whitespace-nowrap text-xs sm:block", light ? "text-white/70" : "text-ink-2")}>Forum for Emerging Technology</span>
      </span>
    </Link>
  );
}
