"use client";

import { useRef, useState } from "react";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { Button, Field, Input, PageHeader, SectionTitle, Textarea } from "@/components/ui";
import { Certificate } from "@/components/certificate";
import { toast } from "@/components/ui/toast";
import { actions, useCohort, useRawDb } from "@/lib/store";
import type { CertificateSettings, Signatory } from "@/lib/types";

/** Read an image, downscale to maxW, and report whether it has transparency. */
async function readImage(file: File, maxW: number): Promise<{ url: string; transparent: boolean }> {
  const src = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file); });
  if (file.type === "image/svg+xml") return { url: src, transparent: true };
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const scale = Math.min(1, maxW / img.width);
  const cv = document.createElement("canvas");
  cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
  const ctx = cv.getContext("2d")!;
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
  let transparent = false;
  for (let i = 3; i < data.length; i += 16) if (data[i] < 250) { transparent = true; break; }
  return { url: cv.toDataURL("image/png"), transparent };
}

function ImageSlot({ label, hint, value, onChange, maxW }: { label: string; hint: string; value?: string; onChange: (v?: string) => void; maxW: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [warn, setWarn] = useState("");
  return (
    <div>
      <div className="mb-2 text-sm font-medium text-ink-2">{label}</div>
      <div className="flex items-center gap-3">
        <div className="grid h-16 w-40 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-outline bg-[repeating-conic-gradient(#f3f2ee_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="max-h-14 max-w-36 object-contain" /> : <ImagePlus className="size-5 text-ink-2" strokeWidth={1.75} />}
        </div>
        <input ref={ref} type="file" accept="image/png,image/svg+xml,image/webp" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
          if (f.size > 3 * 1024 * 1024) return toast("Image is over 3 MB. Use a smaller file.", "error");
          const { url, transparent } = await readImage(f, maxW);
          setWarn(transparent ? "" : "This image has a solid background, so it may show as a box. A transparent PNG looks best.");
          onChange(url);
        }} />
        <div className="flex flex-col items-start">
          <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}>{value ? "Replace" : "Upload"}</Button>
          {value && <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(undefined); setWarn(""); }}>Remove</Button>}
        </div>
      </div>
      <p className={warn ? "mt-2 text-sm text-danger" : "mt-2 text-sm text-ink-2"}>{warn || hint}</p>
    </div>
  );
}

export default function CertificateAdmin() {
  const db = useRawDb();
  const cohort = useCohort();
  const [s, setS] = useState<CertificateSettings>(db.certificate);
  const [previewName, setPreviewName] = useState("Adaeze Okafor");
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(db.certificate);
  const setSig = (id: string, patch: Partial<Signatory>) => setS({ ...s, signatories: s.signatories.map((x) => (x.id === id ? { ...x, ...patch } : x)) });

  async function save() {
    if (!s.heading.trim() || !s.body.trim() || s.signatories.some((x) => !x.name.trim() || !x.title.trim())) return toast("Fill in the heading, wording and every signatory's name and title", "error");
    setSaving(true);
    try { await actions.updateCertificate(s); toast("Certificate saved. All certificates use this design now."); }
    catch { /* snackbar shown */ }
    setSaving(false);
  }

  return (
    <div>
      <PageHeader title="Certificate" sub="Design the certificate students unlock. Changes apply to every certificate, including ones already earned." action={<Button size="lg" loading={saving} disabled={!dirty} onClick={save}>{dirty ? "Save design" : "Saved"}</Button>} />

      <div className="grid gap-12 xl:grid-cols-[400px_1fr]">
        <div className="space-y-8">
          <section className="space-y-4">
            <SectionTitle>Wording</SectionTitle>
            <Field label="Heading"><Input value={s.heading} onChange={(e) => setS({ ...s, heading: e.target.value })} /></Field>
            <Field label="Programme name"><Input value={s.programme} onChange={(e) => setS({ ...s, programme: e.target.value })} /></Field>
            <Field label="Citation" hint="Use {{name}}, {{programme}} and {{cohort}} (the student's cohort name); they're filled in for each student."><Textarea rows={4} value={s.body} onChange={(e) => setS({ ...s, body: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Session line" hint="Shown after the cohort name"><Input value={s.cohort} onChange={(e) => setS({ ...s, cohort: e.target.value })} placeholder="2026/2027 session" /></Field>
              <Field label="Weeks to unlock" hint="Out of 8"><Input type="number" min={1} max={8} value={s.passWeeks} onChange={(e) => setS({ ...s, passWeeks: Math.min(8, Math.max(1, Number(e.target.value))) })} /></Field>
            </div>
            <Field label="Issuer line"><Input value={s.issuer} onChange={(e) => setS({ ...s, issuer: e.target.value })} /></Field>
          </section>

          <section>
            <SectionTitle>Logo</SectionTitle>
            <ImageSlot label="Logo (optional)" hint="PNG or SVG with a transparent background. If empty, the bloc wordmark is used." value={s.logo} maxW={800} onChange={(v) => setS({ ...s, logo: v })} />
          </section>

          <section>
            <SectionTitle action={<span className="text-sm text-ink-2">{s.signatories.length} of 3</span>}>Signatories</SectionTitle>
            <ul className="space-y-6">
              {s.signatories.map((sig, i) => (
                <li key={sig.id} className="rounded-2xl border border-line p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-medium text-ink-2">Signatory {i + 1}</span>
                    {s.signatories.length > 1 && <button type="button" onClick={() => setS({ ...s, signatories: s.signatories.filter((x) => x.id !== sig.id) })} className="grid size-10 place-items-center rounded-full text-ink-2 hover:bg-black/[0.04]" aria-label="Remove signatory"><Trash2 className="size-4" /></button>}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name"><Input value={sig.name} onChange={(e) => setSig(sig.id, { name: e.target.value })} /></Field>
                    <Field label="Title / role"><Input value={sig.title} onChange={(e) => setSig(sig.id, { title: e.target.value })} /></Field>
                  </div>
                  <div className="mt-4">
                    <ImageSlot label="Signature" hint="Transparent PNG of the signature, dark ink. Scan or photograph on white paper, then remove the background (remove.bg works well)." value={sig.signature} maxW={600} onChange={(v) => setSig(sig.id, { signature: v })} />
                  </div>
                </li>
              ))}
            </ul>
            {s.signatories.length < 3 && <Button type="button" variant="outline" className="mt-4" onClick={() => setS({ ...s, signatories: [...s.signatories, { id: `sig_${Date.now()}`, name: "", title: "" }] })}><Plus className="size-4" /> Add signatory</Button>}
          </section>
        </div>

        <section className="xl:sticky xl:top-10 xl:self-start">
          <SectionTitle action={
            <div className="relative">
              <Input value={previewName} onChange={(e) => setPreviewName(e.target.value)} className="h-10 w-52 pr-10 text-sm" aria-label="Preview name" />
              {previewName && <button onClick={() => setPreviewName("")} className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full hover:bg-black/[0.06]" aria-label="Clear"><X className="size-3" /></button>}
            </div>
          }>Live preview</SectionTitle>
          <Certificate s={s} cohortName={cohort?.name} name={previewName || "Student Name"} date={new Date().toISOString()} certId="FET-AIR-SAMPLE" />
          <p className="mt-4 text-sm text-ink-2">Students can print theirs or save it as a PDF from their certificate page once they&apos;ve completed {s.passWeeks} of 8 weeks.</p>
        </section>
      </div>
    </div>
  );
}
