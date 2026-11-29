/* eslint-disable @next/next/no-img-element */
import type { CertificateSettings } from "@/lib/types";
import { fillTemplate } from "@/lib/utils";

/*
  A4 landscape certificate. All sizes use container-query width (cqw) so it scales
  identically from a phone preview to a printed page.
*/

const c = (n: number) => `${n}cqw`;

function Seal({ year }: { year: string }) {
  const text = "FORUM FOR EMERGING TECHNOLOGY · UNIVERSITY OF LAGOS · ";
  return (
    <svg viewBox="0 0 200 200" style={{ width: c(11), height: c(11) }} aria-hidden>
      <defs>
        <path id="seal-ring" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
      </defs>
      <circle cx="100" cy="100" r="96" fill="#FDEFCC" />
      <circle cx="100" cy="100" r="92" fill="none" stroke="#8A5A00" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="56" fill="none" stroke="#8A5A00" strokeWidth="1" />
      <text fill="#8A5A00" fontSize="13.5" letterSpacing="2.4" fontFamily="var(--font-gsans), sans-serif">
        <textPath href="#seal-ring">{text}</textPath>
      </text>
      <g fill="none" stroke="#8A5A00" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="translate(76 66)">
        <rect x="6" y="14" width="36" height="26" rx="8" />
        <path d="M24 2v12M17 26v2M31 26v2" />
      </g>
      <text x="100" y="128" textAnchor="middle" fill="#8A5A00" fontSize="11" letterSpacing="1.5" fontFamily="var(--font-gsans), sans-serif">AI &amp; ROBOTICS</text>
      <text x="100" y="142" textAnchor="middle" fill="#8A5A00" fontSize="10" letterSpacing="1.5" fontFamily="var(--font-gsans), sans-serif">{year}</text>
    </svg>
  );
}

export function Certificate({ s, name, date, certId, cohortName }: { s: CertificateSettings; name: string; date: string; certId: string; cohortName?: string }) {
  const cohortLine = [cohortName, s.cohort].filter(Boolean).join(" · ");
  const body = fillTemplate(s.body, { name, programme: s.programme, cohort: cohortName ?? s.cohort });
  const year = new Date(date).getFullYear().toString();
  return (
    <div className="@container w-full">
      <div className="relative aspect-[297/210] w-full overflow-hidden bg-[#FFFDF8] text-ink shadow-[var(--shadow-card)] print:shadow-none" style={{ borderRadius: c(0.8) }}>
        {/* Double rule */}
        <div className="absolute border border-primary/40" style={{ inset: c(2.2) }} />
        <div className="absolute border-primary" style={{ inset: c(2.9), borderWidth: c(0.18) }} />

        <div className="absolute flex flex-col items-center text-center" style={{ inset: c(5.5), paddingTop: c(0.5) }}>
          {/* Issuer */}
          {s.logo ? (
            <img src={s.logo} alt="" style={{ height: c(4.6), maxWidth: c(24) }} className="object-contain" />
          ) : (
            <div className="flex items-center" style={{ gap: c(1) }}>
              <span className="grid place-items-center bg-primary text-white" style={{ width: c(3.4), height: c(3.4), borderRadius: c(0.8) }}>
                <svg viewBox="0 0 24 24" style={{ width: c(2), height: c(2) }} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="8" width="14" height="10" rx="3" /><path d="M12 4v4M9.5 12.5v.5M14.5 12.5v.5" /></svg>
              </span>
              <span className="text-left leading-tight">
                <span className="block font-display" style={{ fontSize: c(1.5) }}>AI &amp; Robotics Bloc</span>
                <span className="block text-ink-2" style={{ fontSize: c(1) }}>Forum for Emerging Technology</span>
              </span>
            </div>
          )}

          <div className="font-medium uppercase text-primary" style={{ marginTop: c(3), fontSize: c(1.35), letterSpacing: "0.32em" }}>{s.heading}</div>
          <div className="text-ink-2" style={{ marginTop: c(2.4), fontSize: c(1.25) }}>This is proudly presented to</div>
          <div className="font-display font-normal leading-none" style={{ marginTop: c(1.4), fontSize: c(5), letterSpacing: "-0.01em" }}>{name}</div>
          <div className="bg-primary/30" style={{ marginTop: c(1.8), height: "1px", width: c(30) }} />
          <p className="text-ink-2" style={{ marginTop: c(1.8), fontSize: c(1.3), lineHeight: 1.6, maxWidth: c(62) }}>{body}</p>
          <div className="text-ink-2" style={{ marginTop: c(1), fontSize: c(1.05) }}>{cohortLine}</div>

          {/* Signatures, seal, date */}
          <div className="mt-auto grid w-full items-end" style={{ gridTemplateColumns: "1fr auto 1fr", columnGap: c(3) }}>
            <div className="flex justify-start" style={{ gap: c(3) }}>
              {s.signatories.slice(0, 2).map((sig) => (
                <div key={sig.id} className="text-left" style={{ width: c(19) }}>
                  <div className="flex items-end" style={{ height: c(5) }}>
                    {sig.signature ? <img src={sig.signature} alt={`Signature of ${sig.name}`} style={{ maxHeight: c(5), maxWidth: c(17) }} className="object-contain" /> : null}
                  </div>
                  <div className="bg-ink/60" style={{ height: "1px", marginTop: c(0.4) }} />
                  <div className="font-medium" style={{ marginTop: c(0.6), fontSize: c(1.1) }}>{sig.name}</div>
                  <div className="text-ink-2" style={{ fontSize: c(0.95) }}>{sig.title}</div>
                </div>
              ))}
            </div>
            <Seal year={year} />
            <div className="flex justify-end" style={{ gap: c(3) }}>
              {s.signatories[2] && (
                <div className="text-left" style={{ width: c(19) }}>
                  <div className="flex items-end" style={{ height: c(5) }}>{s.signatories[2].signature && <img src={s.signatories[2].signature} alt={`Signature of ${s.signatories[2].name}`} style={{ maxHeight: c(5), maxWidth: c(17) }} className="object-contain" />}</div>
                  <div className="bg-ink/60" style={{ height: "1px", marginTop: c(0.4) }} />
                  <div className="font-medium" style={{ marginTop: c(0.6), fontSize: c(1.1) }}>{s.signatories[2].name}</div>
                  <div className="text-ink-2" style={{ fontSize: c(0.95) }}>{s.signatories[2].title}</div>
                </div>
              )}
              <div className="text-right" style={{ width: c(19) }}>
                <div className="flex items-end justify-end" style={{ height: c(5), fontSize: c(1.25) }}>{new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</div>
                <div className="bg-ink/60" style={{ height: "1px", marginTop: c(0.4) }} />
                <div className="font-medium" style={{ marginTop: c(0.6), fontSize: c(1.1) }}>Date of award</div>
                <div className="text-ink-2" style={{ fontSize: c(0.95) }}>Certificate ID {certId}</div>
              </div>
            </div>
          </div>

          <div className="text-ink-2" style={{ marginTop: c(1.6), fontSize: c(0.9) }}>{s.issuer}</div>
        </div>
      </div>
    </div>
  );
}

export function certificateId(userId: string) {
  let h = 0;
  for (const ch of `fet-airb-${userId}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `FET-AIR-${h.toString(36).toUpperCase().padStart(7, "0").slice(0, 7)}`;
}
