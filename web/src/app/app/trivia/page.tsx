"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Art, ButtonLink, Empty, PageHeader, SectionTitle } from "@/components/ui";
import { useStudentDb, useMe } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import { ART } from "@/lib/assets";
import { fmtDateTime } from "@/lib/utils";

export default function TriviaList() {
  const db = useStudentDb();
  const me = useMe()!;
  const now = useNow();
  const rounds = [...db.trivia].sort((a, b) => b.week - a.week).map((t) => ({
    t,
    attempt: db.attempts.find((a) => a.userId === me.id && a.week === t.week),
    open: new Date(t.opensAt).getTime() <= now && new Date(t.closesAt).getTime() > now,
    upcoming: new Date(t.opensAt).getTime() > now,
  }));
  const live = rounds.find((r) => r.open && !r.attempt);
  const rest = rounds.filter((r) => r !== live);

  return (
    <div>
      <PageHeader eyebrow="Weekly trivia" title="Beat the clock" sub="One attempt per round. Each correct answer earns 100 points, plus up to 50 more for answering quickly." />

      {rounds.length === 0 && <Empty art={ART.emptyTrivia} title="No trivia rounds yet" body="The first round opens soon. We'll announce it in the WhatsApp group." />}

      {live && (
        <section className="mb-12 flex items-center gap-6 rounded-2xl bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-primary">Open now · Week {live.t.week}</div>
            <h2 className="mt-1 font-display text-title-lg font-medium">{live.t.title}</h2>
            <p className="mt-1 text-sm text-ink-2">{live.t.questions.length} questions · {live.t.secondsPerQuestion} seconds each · closes {fmtDateTime(live.t.closesAt)}</p>
            <ButtonLink href={`/app/trivia/${live.t.week}`} size="lg" className="mt-6">Start round</ButtonLink>
          </div>
          <Art src={ART.emptyTrivia} className="hidden size-32 shrink-0 sm:block" sizes="128px" />
        </section>
      )}

      {rest.length > 0 && (
        <section>
          <SectionTitle>All rounds</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {rest.map(({ t, attempt, upcoming, open }) => (
              <li key={t.week}>
                <Link href={`/app/trivia/${t.week}`} className="-mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-3 hover:bg-black/[0.04]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.title}</span>
                    <span className="block text-sm text-ink-2">
                      {attempt ? `You scored ${attempt.correct} of ${attempt.total} · ${attempt.points.toLocaleString()} points` : upcoming ? `Opens ${fmtDateTime(t.opensAt)}` : open ? "Open now" : "Closed · not attempted"}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-ink-2" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
