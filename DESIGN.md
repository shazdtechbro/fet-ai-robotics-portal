# AI & Robotics Bloc portal: design system

The single source of truth for every screen. If a value isn't here, it isn't used.
Goal: a calm, specific product that reads like a mature team shipped it. Students are mostly on phones, often on mobile data.

## 1. Principles

1. **Clarity over novelty.** Each screen has one job and one primary action.
2. **Consistency is the premium signal.** Same radius, spacing, type and elevation everywhere.
3. **Group with space and type, not boxes.** A container appears only around something you can act on by itself.
4. **Colour has a job.** If a colour isn't communicating something, it's neutral.
5. **Motion responds to people.** Nothing moves on its own.

## 2. Spacing: 4-point scale

Allowed values only: **4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 96** px
(Tailwind `1 2 3 4 6 8 10 12 16 24`). No `0.5`, `1.5`, `2.5`, `3.5`, `5`, `7` or arbitrary px values.

| Use | Value |
|---|---|
| Inside controls (icon to label) | 8 |
| Control padding (x) | 16 to 24 |
| Between related items (label to field, title to meta) | 4 to 8 |
| Between items in a group | 16 |
| Between groups in a section | 32 |
| Between sections (app) | 48 |
| Between sections (marketing) | 96 desktop / 64 mobile |
| Page gutter | 16 mobile, 24 tablet, 40 desktop |

## 3. Layout

- Marketing container: max 1120px. App content: max 960px. Reading column: 68ch.
- Grid: 4 columns on mobile, 8 on tablet and 12 on desktop. Gutter 16 / 24 / 24.
- Mobile is designed first, at 360 to 390px. Nothing may scroll horizontally except intentional, labelled carousels.
- Left-aligned by default. Centre only for empty states.

## 4. Typography

One heading face, one body face. No other fonts.
- **Headings:** Google Sans Flex
- **Body/UI:** Google Sans
- **Code/JSON:** Google Sans Code (admin JSON editor only)

| Token | Mobile | Desktop | Weight | Use |
|---|---|---|---|---|
| display | 40/48 | 56/64 | 400 | Landing hero only |
| headline | 28/36 | 36/44 | 400 | Page titles, marketing section titles |
| title-lg | 22/28 | 22/28 | 500 | Section titles in app, card titles |
| title | 18/24 | 18/24 | 500 | List item titles, sub-sections |
| body-lg | 18/28 | 18/28 | 400 | Hero/lead paragraph |
| body | 16/24 | 16/24 | 400 | Default text, reading = 17/28 |
| body-sm | 14/20 | 14/20 | 400 | Meta, helper text |
| label | 14/20 | 14/20 | 500 | Buttons, tabs, chips, eyebrow |
| label-sm | 12/16 | 12/16 | 500 | Nav bar labels, tiny meta |

Rules: weights are 400 and 500 only (600 for numbers in stats, at most). Headings never use 700/800. Body is never below 14px. Text on canvas meets WCAG AA (4.5:1). `muted` is for meta only, never for sentences people must read.

## 5. Colour

| Role | Token | Hex | Job |
|---|---|---|---|
| Primary | `primary` | #1E6F5C | Primary actions, active nav, links, progress, selected state |
| Primary container | `primary-soft` / `on-primary-soft` | #D3ECE4 / #0A3A2F | Tonal buttons, the one highlighted block on a screen |
| Accent | `accent` / `accent-soft` / `accent-deep` | #F3B52E / #FDEFCC / #8A5A00 | **Achievement only:** spotlight label, rank #1–3, certificate |
| Surface | `canvas` | #FBFAF7 | Page background |
| Surface | `surface` | #FFFFFF | Cards, dialogs, inputs |
| Surface | `container` / `container-high` | #F3F2EE / #EBEAE4 | Nav bar, inline panels, progress track |
| Text | `ink` / `ink-2` / `muted` | #1B1C1A / #45474A / #6B6D68 | Primary / secondary / meta |
| Lines | `line` / `outline` | #E3E2DC / #C7C6BF | Dividers / control borders |
| Error | `danger` | #BA1A1A | Errors and destructive actions only |

Banned: gradients, glows, neon, purple UI colour, per-item colour cycling, coloured side bars, decorative dots.

## 6. Shape: four radii

| Token | px | Used on |
|---|---|---|
| `rounded-lg` | 8 | Chips, tags, small badges, code |
| `rounded-xl` | 12 | Inputs, selects, quiz options, list hover, snackbar, thumbnails |
| `rounded-2xl` | 16 | Cards, panels, dialogs, video, images |
| `rounded-full` | ∞ | Buttons, icon buttons, avatars, nav indicator, progress bars |

Nothing else: no 24/28/32px corners.

## 7. Elevation: two levels

- **Level 1:** `shadow-card`, on cards only.
- **Level 2:** `shadow-pop`, on dialogs, snackbars and menus only.
- **Hover never adds elevation or moves anything.** Hover = an 8% state layer (`hover:bg-black/[0.04]` or `primary/[0.08]`). Press = 12%.

## 8. Components

- **Buttons:** filled (primary), tonal, outlined, text. Heights 40 (default) and 48 (prominent, mobile primary). Label 14/500. Every async button has a `loading` state (spinner replaces the leading icon, label stays, width stays fixed).
- **Inputs:** outlined, 48 high, radius 12, label above, helper or error below (never both).
- **Lists:** the default container for collections. Rows are at least 56 high and separated by `line` dividers.
- **Cards:** only for independently actionable objects (current week, an opportunity, a live trivia round). Never nested.
- **Tabs:** underline tabs for sections within a page. Segmented buttons for filters.
- **Navigation:** mobile bottom bar (5 items, 24px icons, 12px labels). Desktop rail. The top app bar is **solid**: canvas background with a 1px bottom border, no blur or transparency.
- **Status:** always a **text label** ("Awaiting review", "Closes Fri 6pm"). Icons may support a label but never replace it. No dots.
- **Icons:** Lucide only, stroke 1.75, 20px inline / 24px nav. An icon is never visually larger than the heading it sits beside.
- **Feedback:** snackbars sit at the bottom, auto-dismiss after 4 seconds, no emoji.

## 9. Motion

- State changes: 150 to 200ms, standard easing `cubic-bezier(0.2, 0, 0, 1)`.
- Content arriving: 200ms fade. No slide, bounce, float, scale-on-press or scroll-triggered animation.
- Respect `prefers-reduced-motion`.

## 10. Loading and empty states

- Route-level skeletons that match the final layout (not spinners in empty space).
- Buttons show a loading state for any action that waits on the network.
- Empty states: one illustration (max 120px), one sentence and one action.

## 11. Illustration

- Custom 3D clay renders only, with **transparent backgrounds**, placed directly on `canvas`. No boxes or halos.
- **At most one illustration per screen** (hero, empty state, week badge, certificate). Never used as icons or bullets.
- The palette of new art should lean on the brand: warm neutrals, greens, a touch of amber.

## 12. Copy

- Specific beats clever. Say what the product does, for whom and when.
- Sentence case everywhere. No emoji in UI. No sparkles.
- No fake testimonials, stats or social proof. Demo data is clearly labelled as preview.
- Footer: `© 2026 Forum for Emerging Technology, University of Lagos`.

## 13. Technical

Every page has a unique `<title>` and description. Site-wide: OG image, favicon/app icon, theme colour. No `#` links, no social icons without real URLs, no placeholder text in production.
