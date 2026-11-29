// Custom 3D art (public/art). Served through next/image, so phones get resized WebP.
const A = (f: string) => `/art/${f}.png`;

export const ART = {
  hero: A("hero-student-robot-desk"),
  emptyNoResults: A("empty-no-results"),
  emptyNothing: A("empty-nothing-yet"),
  emptySuccess: A("empty-success"),
  emptyTrivia: A("empty-trivia"),
  trophy: A("badge-week-07-trophy"),
  certificate: A("badge-week-08-certificate"),
  robot: A("avatar-robot"),
} as const;

/** Week illustration = its phase badge (weeks in the same phase share art on purpose). */
export const WEEK_BADGE: Record<number, string> = {
  1: A("badge-week-01-ai-foundations"),
  2: A("badge-week-01-ai-foundations"),
  3: A("badge-week-02-how-ai-works"),
  4: A("badge-week-02-how-ai-works"),
  5: A("badge-week-03-robotics"),
  6: A("badge-week-04-circuits-and-sensors"),
  7: A("badge-week-05-build"),
  8: A("badge-week-06-share"),
};

export const AVATARS: Record<string, { src: string; label: string }> = {
  robot: { src: A("avatar-robot"), label: "Robot" },
  braids: { src: A("avatar-student-braids"), label: "Braids" },
  hijab: { src: A("avatar-student-hijab"), label: "Headscarf" },
  glasses: { src: A("avatar-student-glasses"), label: "Glasses" },
  cap: { src: A("avatar-student-cap"), label: "Cap" },
  locs: { src: A("avatar-student-locs"), label: "Locs" },
  natural: { src: A("avatar-student-natural-hair"), label: "Natural hair" },
  cornrows: { src: A("avatar-student-cornrows"), label: "Cornrows" },
  owl: { src: A("avatar-graduation-owl"), label: "Graduate owl" },
  alien: { src: A("avatar-alien-coder"), label: "Alien coder" },
  fox: { src: A("avatar-headphone-fox"), label: "Headphone fox" },
  cat: { src: A("avatar-vr-cat"), label: "VR cat" },
};

export const AVATAR_KEYS = Object.keys(AVATARS);

/** Shown in the picker. Students choose; nothing is assigned by name or presumed identity. */
export const AVATAR_GROUPS = [
  { label: "People", keys: ["braids", "hijab", "glasses", "cap", "locs", "natural", "cornrows"] },
  { label: "Characters", keys: ["robot", "owl", "alien", "fox", "cat"] },
];

export const ASSIGNMENT_LABEL = {
  explain: "Explain it",
  post: "Post it",
  film: "Film it",
  build: "Build it",
} as const;
