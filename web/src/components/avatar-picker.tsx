"use client";

import { Avatar } from "@/components/ui";
import { AVATARS, AVATAR_GROUPS } from "@/lib/assets";
import { cn } from "@/lib/utils";

/** Self-selected avatars only. Initials first so nobody is pushed into a portrait. */
export function AvatarPicker({ value, name, onChange }: { value: string; name: string; onChange: (key: string) => void }) {
  const option = (key: string, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => onChange(key)}
      aria-pressed={value === key}
      aria-label={label}
      title={label}
      className={cn("grid place-items-center rounded-full p-1 transition-colors", value === key ? "ring-2 ring-primary" : "hover:bg-black/[0.04]")}
    >
      <Avatar avatar={key} name={name} size={56} />
    </button>
  );
  return (
    <div className="space-y-6">
      <div>
        <div className="mb-2 text-sm font-medium text-ink-2">Simple</div>
        <div className="flex">{option("initials", "Use my initials")}</div>
      </div>
      {AVATAR_GROUPS.map((g) => (
        <div key={g.label}>
          <div className="mb-2 text-sm font-medium text-ink-2">{g.label}</div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{g.keys.map((k) => option(k, AVATARS[k].label))}</div>
        </div>
      ))}
    </div>
  );
}
