/** Where to send someone after logging in: the page they originally opened, if it's safe and allowed for their role. */
export function nextPath(next: string | null | undefined, role: "student" | "admin"): string {
  const fallback = role === "admin" ? "/admin" : "/app";
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.startsWith("/admin") && role !== "admin") return "/app";
  if (!next.startsWith("/app") && !next.startsWith("/admin")) return fallback;
  return next;
}

/** Login URL that brings the user back to the current page afterwards. */
export const loginFor = (path: string) => `/login?next=${encodeURIComponent(path)}`;
