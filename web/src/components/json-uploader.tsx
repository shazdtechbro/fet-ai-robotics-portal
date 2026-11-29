"use client";

import { useRef, useState } from "react";
import { AlertCircle, Download, Upload } from "lucide-react";
import type { z } from "zod";
import { Button, Textarea } from "@/components/ui";
import { formatIssues } from "@/lib/schemas";

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Paste or upload JSON → parse → validate with a zod schema → hand back typed data, or show precise errors. */
export function JsonUploader<S extends z.ZodTypeAny>({ schema, template, templateName, fields, onValid, transform }: {
  schema: S;
  template: unknown;
  templateName: string;
  fields: { field: string; type: string; req: boolean; note: string }[];
  onValid: (data: z.infer<S>) => void;
  transform?: (raw: Record<string, unknown>) => Record<string, unknown>;
}) {
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);

  function validate(src = text) {
    setErrors([]);
    let raw: unknown;
    try { raw = JSON.parse(src); } catch (e) {
      return setErrors([`That isn't valid JSON: ${(e as Error).message}. Check for missing commas, quotes or brackets.`]);
    }
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return setErrors(["The file must contain one JSON object { … }, not a list."]);
    const res = schema.safeParse(transform ? transform(raw as Record<string, unknown>) : raw);
    if (!res.success) return setErrors(formatIssues(res.error));
    onValid(res.data);
  }

  return (
    <div className="space-y-6">
      <details className="group rounded-2xl bg-container p-4 open:pb-6">
        <summary className="cursor-pointer list-none text-sm font-medium marker:hidden">
          <span className="text-primary group-open:hidden">Show what the file should contain</span>
          <span className="hidden text-primary group-open:inline">Hide the format guide</span>
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-ink-2"><tr><th className="py-2 pr-4 font-medium">Field</th><th className="py-2 pr-4 font-medium">Type</th><th className="py-2 pr-4 font-medium">Required</th><th className="py-2 font-medium">Notes</th></tr></thead>
            <tbody className="divide-y divide-line">
              {fields.map((f) => (
                <tr key={f.field}><td className="py-2 pr-4 font-mono text-xs">{f.field}</td><td className="py-2 pr-4 text-ink-2">{f.type}</td><td className="py-2 pr-4 text-ink-2">{f.req ? "Yes" : "No"}</td><td className="py-2 text-ink-2">{f.note}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => downloadJson(templateName, template)}><Download className="size-4" /> Download template</Button>
          <Button type="button" variant="ghost" size="md" onClick={() => { setText(JSON.stringify(template, null, 2)); setErrors([]); }}>Paste template below</Button>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          const t = await f.text(); setText(t); validate(t); e.target.value = "";
        }} />
        <Button type="button" variant="tonal" onClick={() => file.current?.click()}><Upload className="size-4" /> Upload .json file</Button>
        <span className="text-sm text-ink-2">or paste it below</span>
      </div>

      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={12} spellCheck={false} placeholder='{ "title": "…" }' className="font-mono text-sm" aria-label="JSON" />

      {errors.length > 0 && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/[0.05] p-4">
          <div className="flex items-center gap-2 font-medium text-danger"><AlertCircle className="size-4" /> {errors.length} problem{errors.length === 1 ? "" : "s"} to fix</div>
          <ul className="mt-2 space-y-1 font-mono text-xs text-ink">
            {errors.slice(0, 20).map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      <Button type="button" size="lg" disabled={!text.trim()} onClick={() => validate()}>Check and preview</Button>
    </div>
  );
}
