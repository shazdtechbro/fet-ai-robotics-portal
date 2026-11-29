import type { ReactNode } from "react";
import { Logo } from "@/components/brand";
import { Art } from "@/components/ui";
import { ART } from "@/lib/assets";

export function AuthShell({ children, side }: { children: ReactNode; side: { title: string; body: string } }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <aside className="relative hidden flex-col bg-primary-soft p-12 lg:flex">
        <Logo />
        <div className="my-auto">
          <Art src={ART.robot} className="w-56" />
          <h2 className="mt-10 max-w-md font-display text-headline-lg font-normal text-on-primary-soft">{side.title}</h2>
          <p className="mt-3 max-w-md text-body-lg leading-relaxed text-on-primary-soft/75">{side.body}</p>
        </div>
        <p className="text-sm text-on-primary-soft/60">University of Lagos</p>
      </aside>
      <main className="flex flex-col px-6 py-6 sm:px-12">
        <div className="lg:hidden"><Logo /></div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
