import type { Metadata } from "next";
import { StudentShell } from "@/components/student-shell";

export const metadata: Metadata = { title: { default: "Home", template: "%s · AI & Robotics Bloc" }, robots: { index: false } };

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <StudentShell>{children}</StudentShell>;
}
