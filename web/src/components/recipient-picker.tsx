"use client";

import { participants } from "@/lib/cohorts";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import type { Db, User } from "@/lib/types";
import { riskLevel, weekCompletion } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** Multi-select dropdown of students with search, select-all and smart groups. */
export function RecipientPicker({ db, value, onChange }: { db: Db; value: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const students = useMemo(() => participants(db).sort((a, b) => a.name.localeCompare(b.name)), [db]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const visible = students.filter((u) => !q || `${u.name} ${u.email} ${u.department}`.toLowerCase().includes(q.toLowerCase()));
  const allVisibleOn = visible.length > 0 && visible.every((u) => value.includes(u.id));
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  const published = db.weeks.filter((w) => w.published);
  const groups: { label: string; ids: string[] }[] = [
    { label: "All students", ids: students.map((u) => u.id) },
    { label: "Needs attention", ids: students.filter((u) => riskLevel(db, u.id) === "at-risk").map((u) => u.id) },
    ...published.filter((w) => w.assignment).map((w) => ({ label: `Not submitted week ${w.week}`, ids: students.filter((u) => !db.submissions.some((s) => s.userId === u.id && s.week === w.week)).map((u) => u.id) })),
    ...published.map((w) => ({ label: `Not finished week ${w.week}`, ids: students.filter((u) => !weekCompletion(db, u.id, w).complete).map((u) => u.id) })),
    ...db.trivia.map((t) => ({ label: `No week ${t.week} trivia`, ids: students.filter((u) => !db.attempts.some((a) => a.userId === u.id && a.week === t.week)).map((u) => u.id) })),
  ];

  const selected = value.map((id) => students.find((u) => u.id === id)).filter(Boolean) as User[];
  const summary = value.length === 0 ? "Choose students" : value.length === students.length ? `All students (${students.length})` : `${value.length} student${value.length === 1 ? "" : "s"} selected`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-12 w-full items-center justify-between rounded-xl border border-outline bg-surface px-4 text-left text-base hover:border-ink-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      >
        <span className={value.length ? "text-ink" : "text-muted"}>{summary}</span>
        <ChevronDown className={cn("size-5 text-ink-2 transition-transform", open && "rotate-180")} />
      </button>

      {selected.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {selected.slice(0, 8).map((u) => (
            <span key={u.id} className="inline-flex h-8 items-center gap-2 rounded-lg bg-container-high pl-1 pr-1 text-sm">
              <Avatar avatar={u.avatar} name={u.name} size={24} />
              {u.name}
              <button type="button" onClick={() => toggle(u.id)} className="grid size-6 place-items-center rounded-full hover:bg-black/[0.08]" aria-label={`Remove ${u.name}`}><X className="size-3" /></button>
            </span>
          ))}
          {selected.length > 8 && <span className="inline-flex h-8 items-center px-2 text-sm text-ink-2">and {selected.length - 8} more</span>}
          <button type="button" onClick={() => onChange([])} className="inline-flex h-8 items-center px-2 text-sm font-medium text-primary">Clear</button>
        </div>
      )}

      {open && (
        <div className="absolute inset-x-0 top-14 z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-pop)]">
          <div className="border-b border-line p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search students" className="h-10 w-full rounded-lg bg-container pl-10 pr-3 text-sm outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
              {groups.map((g) => (
                <button key={g.label} type="button" onClick={() => onChange(g.ids)} className="h-8 shrink-0 rounded-lg border border-outline px-3 text-xs font-medium text-ink-2 hover:bg-black/[0.04]">
                  {g.label} ({g.ids.length})
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange(allVisibleOn ? value.filter((id) => !visible.some((u) => u.id === id)) : [...new Set([...value, ...visible.map((u) => u.id)])])}
            className="flex h-12 w-full items-center gap-3 border-b border-line px-4 text-sm font-medium hover:bg-black/[0.04]"
          >
            <Box on={allVisibleOn} />
            {allVisibleOn ? "Deselect" : "Select"} all{q ? " matching" : ""} ({visible.length})
          </button>
          <ul role="listbox" aria-multiselectable className="max-h-72 overflow-y-auto">
            {visible.map((u) => {
              const on = value.includes(u.id);
              return (
                <li key={u.id} role="option" aria-selected={on}>
                  <button type="button" onClick={() => toggle(u.id)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-black/[0.04]">
                    <Box on={on} />
                    <Avatar avatar={u.avatar} name={u.name} size={28} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.name}</span><span className="block truncate text-xs text-ink-2">{u.email}</span></span>
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-2">No students match</li>}
          </ul>
          <div className="flex justify-end border-t border-line p-2"><button type="button" onClick={() => setOpen(false)} className="h-10 rounded-full px-4 text-sm font-medium text-primary hover:bg-primary/[0.08]">Done</button></div>
        </div>
      )}
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span className={cn("grid size-5 shrink-0 place-items-center rounded border-2", on ? "border-primary bg-primary text-white" : "border-outline")}>
      {on && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}
