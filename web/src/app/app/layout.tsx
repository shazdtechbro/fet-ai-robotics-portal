import type { Metadata } from "next";
import { Suspense } from "react";
import { ShellSkeleton, StudentShell } from "@/components/student-shell";

export const metadata: Metadata = { title: { default: "Home", template: "%s · AI & Robotics Bloc" }, robots: { index: false } };

// The shell reads the URL and the signed-in user, so it renders on the client inside Suspense.
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}
