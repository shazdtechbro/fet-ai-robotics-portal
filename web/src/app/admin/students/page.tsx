"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Mail, MessageCircle, Search } from "lucide-react";
import { Avatar, ButtonLink, Empty, Input, PageHeader, Progress, Segmented, Sheet } from "@/components/ui";
import { actions, useCohort, useDb, useRawDb } from "@/lib/store";
import { toast } from "@/components/ui/toast";
import { participants, STATUS_LABEL, cohortStatus } from "@/lib/cohorts";
import { lastActive, overallProgress, riskLevel, userXp, weekCompletion } from "@/lib/stats";
import { ART } from "@/lib/assets";
import { JOURNEY } from "@/lib/mock";
import { cn, firstName, fmtDateTime, fmtPhone, timeAgo, whatsappLink } from "@/lib/utils";

const RISK_LABEL = { "on-track": "On track", slipping: "Slipping", "at-risk": "Needs attention" } as const;
type Filter = "all" | keyof typeof RISK_LABEL;

function StudentsInner() {
  const db = useDb();
  const raw = useRawDb();
  const cohort = useCohort();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>((params.get("filter") as Filter) ?? "all");
  const openId = params.get("id");

  const rows = useMemo(() => participants(db).map((u) => ({
    u, p: overallProgress(db, u.id), risk: riskLevel(db, u.id), last: lastActive(db, u.id), xp: userXp(db, u.id),
  })), [db]);
  const list = rows
    .filter((r) => filter === "all" || r.risk === filter)
    .filter((r) => !q || `${r.u.name} ${r.u.email} ${r.u.department} ${r.u.whatsapp}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.p.pct - b.p.pct || a.u.name.localeCompare(b.u.name));
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => r.risk === f).length);
  const open = rows.find((r) => r.u.id === openId);
  const waText = (name: string) => `Hi ${firstName(name)}, it's the AI & Robotics Bloc team. Just checking in on how this week's lessons are going. Anything we can help with?`;

  return (
    <div>
      <PageHeader eyebrow={cohort?.name} title="Students" sub="Track progress and reach out. Sorted by lowest progress first." action={<ButtonLink href="/admin/email" variant="tonal"><Mail className="size-4" /> Email students</ButtonLink>} />

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="relative lg:w-80">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-2" strokeWidth={1.75} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, department" className="pl-12" aria-label="Search students" />
        </div>
        <Segmented value={filter} onChange={setFilter} options={(["all", "on-track", "slipping", "at-risk"] as Filter[]).map((f) => ({ value: f, label: `${f === "all" ? "All" : RISK_LABEL[f]} (${count(f)})` }))} />
      </div>

      {list.length === 0 ? <Empty art={ART.emptyNoResults} title="No students match" body="Try a different search or filter." /> : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-2">
                <tr>
                  <th className="py-3 pr-4 font-medium">Student</th>
                  <th className="py-3 pr-4 font-medium">Department</th>
                  <th className="w-48 py-3 pr-4 font-medium">Progress</th>
                  <th className="py-3 pr-4 font-medium">Status</th>
                  <th className="py-3 pr-4 font-medium">Last active</th>
                  <th className="py-3 font-medium"><span className="sr-only">Contact</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map(({ u, p, risk, last }) => (
                  <tr key={u.id} className="hover:bg-black/[0.02]">
                    <td className="py-3 pr-4">
                      <button onClick={() => router.push(`/admin/students?id=${u.id}`, { scroll: false })} className="flex items-center gap-3 text-left">
                        <Avatar avatar={u.avatar} name={u.name} size={36} />
                        <span><span className="block font-medium text-ink">{u.name}</span><span className="block text-ink-2">{u.email}</span></span>
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-ink-2">{u.department}<br />{u.level}</td>
                    <td className="py-3 pr-4"><div className="flex items-center gap-3"><Progress value={p.pct} className="flex-1" /><span className="w-10 text-right tabular-nums text-ink-2">{p.pct}%</span></div></td>
                    <td className={cn("py-3 pr-4", risk === "at-risk" ? "font-medium text-danger" : "text-ink-2")}>{RISK_LABEL[risk]}</td>
                    <td className="py-3 pr-4 text-ink-2">{last ? timeAgo(last) : "No activity"}</td>
                    <td className="py-3">
                      <div className="flex justify-end gap-1">
                        <a href={whatsappLink(u.whatsapp, waText(u.name))} target="_blank" rel="noopener noreferrer" className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={`WhatsApp ${u.name}`} title={fmtPhone(u.whatsapp)}><MessageCircle className="size-5" strokeWidth={1.75} /></a>
                        <Link href={`/admin/email?to=${u.id}`} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={`Email ${u.name}`}><Mail className="size-5" strokeWidth={1.75} /></Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <ul className="divide-y divide-line border-y border-line lg:hidden">
            {list.map(({ u, p, risk }) => (
              <li key={u.id} className="flex items-center gap-3 py-3">
                <button onClick={() => router.push(`/admin/students?id=${u.id}`, { scroll: false })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Avatar avatar={u.avatar} name={u.name} size={40} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{u.name}</span>
                    <span className={cn("block truncate text-sm", risk === "at-risk" ? "text-danger" : "text-ink-2")}>{p.pct}% · {RISK_LABEL[risk]}</span>
                  </span>
                </button>
                <a href={whatsappLink(u.whatsapp, waText(u.name))} target="_blank" rel="noopener noreferrer" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label={`WhatsApp ${u.name}`}><MessageCircle className="size-5" strokeWidth={1.75} /></a>
              </li>
            ))}
          </ul>
        </>
      )}

      <Sheet open={!!open} onClose={() => router.push("/admin/students", { scroll: false })} title={open?.u.name} wide>
        {open && (
          <div>
            <div className="flex items-center gap-4">
              <Avatar avatar={open.u.avatar} name={open.u.name} size={64} />
              <div className="min-w-0 text-sm">
                <div className="text-ink-2">{open.u.department} · {open.u.level}</div>
                <div className="truncate">{open.u.email}</div>
                <div>{fmtPhone(open.u.whatsapp)}</div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href={whatsappLink(open.u.whatsapp, waText(open.u.name))} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" /> WhatsApp</ButtonLink>
              <ButtonLink href={`/admin/email?to=${open.u.id}`} variant="outline"><Mail className="size-4" /> Email</ButtonLink>
            </div>
            <dl className="mt-6 grid grid-cols-3 border-y border-line py-4 text-sm">
              <div><dt className="text-ink-2">Progress</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{open.p.pct}%</dd></div>
              <div className="border-l border-line pl-4"><dt className="text-ink-2">XP</dt><dd className="mt-1 font-display text-title-lg tabular-nums">{open.xp.toLocaleString()}</dd></div>
              <div className="border-l border-line pl-4"><dt className="text-ink-2">Status</dt><dd className="mt-1 font-display text-title-lg">{RISK_LABEL[open.risk]}</dd></div>
            </dl>
            <h3 className="mt-6 font-display text-title font-medium">Weekly progress</h3>
            <ul className="mt-2 divide-y divide-line">
              {JOURNEY.map((j) => {
                const w = db.weeks.find((x) => x.week === j.week && x.published);
                if (!w) return null;
                const c = weekCompletion(db, open.u.id, w);
                const t = db.attempts.find((a) => a.userId === open.u.id && a.week === j.week);
                return (
                  <li key={j.week} className="py-3 text-sm">
                    <div className="flex items-center gap-4"><span className="w-16 text-ink-2">Week {j.week}</span><Progress value={c.pct} className="flex-1" /><span className="w-20 text-right tabular-nums text-ink-2">{c.done} of {c.total}</span></div>
                    <div className="mt-1 pl-20 text-ink-2">
                      Quiz {c.progress?.assessmentScore != null ? `${c.progress.assessmentScore}%` : "not taken"} · Assignment {c.submission ? (c.submission.status === "reviewed" ? `reviewed ${c.submission.score}/10` : "awaiting review") : "not submitted"} · Trivia {t ? `${t.correct}/${t.total}` : "not taken"}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 border-t border-line pt-6">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-ink-2">Cohort</span>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={open.u.cohortId ?? ""}
                    onChange={(e) => { const to = raw.cohorts.find((c) => c.id === e.target.value); if (to && confirm(`Move ${open.u.name} to ${to.name}? Their progress starts fresh there; their ${cohort?.name ?? "current"} record is kept.`)) (open.u.role === "admin" ? actions.setAdminMembership : actions.moveStudent)(open.u.id, to.id).then(() => { toast(`Moved to ${to.name}`); router.push("/admin/students", { scroll: false }); }, () => {}); }}
                    className="h-12 rounded-xl border border-outline bg-surface px-4 text-sm"
                    aria-label="Move to cohort"
                  >
                    {raw.cohorts.filter((c) => !c.archived || c.id === open.u.cohortId).map((c) => <option key={c.id} value={c.id}>{c.name} · {STATUS_LABEL[cohortStatus(c)]}</option>)}
                  </select>
                  <span className="text-sm text-ink-2">Change to move this student to another cohort.</span>
                </div>
              </label>
            </div>
            <p className="mt-4 text-sm text-ink-2">Joined {fmtDateTime(open.u.joinedAt)}{open.last ? ` · last active ${timeAgo(open.last)}` : ""}</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export default function StudentsPage() {
  return <Suspense><StudentsInner /></Suspense>;
}
