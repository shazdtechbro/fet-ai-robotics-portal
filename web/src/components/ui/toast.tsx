"use client";

import { useEffect, useState } from "react";

type Toast = { id: number; text: string; tone: "success" | "error" | "info" };
let push: ((t: Omit<Toast, "id">) => void) | null = null;

export function toast(text: string, tone: Toast["tone"] = "success") {
  push?.({ text, tone });
}

/** Material snackbar: bottom on mobile (above the nav bar), bottom-left on desktop. */
export function ToastHost() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random();
      setItems((s) => [...s, { ...t, id }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 3500);
    };
    return () => {
      push = null;
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-6 lg:right-auto lg:items-start">
      {items.map((t) => (
        <div key={t.id} role="status" className={` pointer-events-auto w-full max-w-sm rounded-xl px-4 py-4 text-sm shadow-[var(--shadow-pop)] ${t.tone === "error" ? "bg-danger text-white" : "bg-ink text-white"}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
