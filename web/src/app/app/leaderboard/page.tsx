"use client";

import { useState } from "react";
import { Avatar, Empty, PageHeader, Segmented } from "@/components/ui";
import { useStudentDb, useMe } from "@/lib/store";
import { leaderboard } from "@/lib/stats";
import { ART } from "@/lib/assets";
import { cn } from "@/lib/utils";

export default function LeaderboardPage() {
  const db = useStudentDb();
  const me = useMe()!;
  const triviaWeeks = [...new Set(db.trivia.map((t) => t.week))].sort((a, b) => b - a);
  const [mode, setMode] = useState<string>("overall");
  const rows = leaderboard(db, mode === "overall" ? "overall" : { week: Number(mode) });
  const mine = rows.find((r) => r.user.id === me.id);
  const metric = (r: (typeof rows)[number]) => (mode === "overall" ? `${r.xp.toLocaleString()} XP` : `${r.trivia.toLocaleString()} pts`);

  return (
    <div>
      <PageHeader
        eyebrow="Leaderboard"
        title="See where you stand"
        sub={mode === "overall" ? "Overall ranks by XP from lessons, quizzes, assignments and trivia." : "Ranks for this week's trivia round. Points reward accuracy first, then speed."}
      />

      <Segmented
        className="mb-8"
        value={mode}
        onChange={setMode}
        options={[{ value: "overall", label: "Overall" }, ...triviaWeeks.map((w) => ({ value: String(w), label: `Week ${w} trivia` }))]}
      />

      {mine && (
        <div className="mb-8 flex items-center gap-4 rounded-2xl bg-primary-soft px-4 py-3 text-on-primary-soft">
          <span className="text-sm">Your position</span>
          <span className="font-display text-title-lg tabular-nums">#{mine.rank}</span>
          <span className="ml-auto text-sm tabular-nums">{metric(mine)}</span>
        </div>
      )}

      {rows.length === 0 ? (
        <Empty art={ART.emptyNothing} title="No scores yet" body="Be the first on the board for this round." />
      ) : (
        <ol className="divide-y divide-line border-y border-line">
          {rows.map((r) => {
            const isMe = r.user.id === me.id;
            return (
              <li key={r.user.id} className={cn("-mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-3", isMe && "bg-primary/[0.06]")}>
                <span className={cn("w-8 text-center font-display text-title tabular-nums", r.rank <= 3 ? "text-accent-deep" : "text-ink-2")}>{r.rank}</span>
                <Avatar avatar={r.user.avatar} name={r.user.name} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{isMe ? `${r.user.name} (you)` : r.user.name}</span>
                  <span className="block truncate text-sm text-ink-2">{r.user.department} · {r.user.level}</span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-ink-2">{metric(r)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
