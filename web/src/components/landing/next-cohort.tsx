"use client";

import { useEffect, useState } from "react";
import { actions, type PublicCohort } from "@/lib/store";
import { startLabel } from "@/lib/cohorts";

/** "Cohort 2 starts Monday, 12 January. Open to students from every faculty." from real data. */
export function NextCohortLine() {
  const [c, setC] = useState<PublicCohort | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    actions.openCohorts().then((l) => alive && setC(l[0] ?? null), () => alive && setC(null));
    return () => { alive = false; };
  }, []);
  if (c === undefined) return <p className="mt-6 h-5 text-sm text-ink-2" aria-hidden />;
  return (
    <p className="mt-6 text-sm text-ink-2">
      {c ? (c.startDate ? `${c.name} starts ${startLabel(c.startDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. ` : `Enrolment is open for ${c.name}. Start date to be announced. `) : "Enrolment for the next cohort opens soon. "}
      Open to students from every faculty.
    </p>
  );
}
