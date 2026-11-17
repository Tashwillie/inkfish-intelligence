# 27 · Design Specification

**Product:** Inkfish Intelligence · **Status:** v1.0 (approved direction) · **Date:** 16 November 2026
**Supersedes:** v0.2 "Warm Glass" (30 October 2026). The rounded, pill-based direction and its 49-board inventory are retired.
**Source of truth:** the 80 approved boards in `design/screens` (HTML) and `design/screenshots`, and the tokens in `design/tokens/tokens.css`. Where this document and a screen disagree, the screen wins and this document gets fixed.

## 1. Design direction: Flat Glass

Inkfish Care's brand (deep teal, orange, the three-diamond mark, real photos of the homes) on flat, square, frosted-glass surfaces.

| Principle | What it means in build |
|---|---|
| Flat | 2px corners. Solid fills on buttons and chips. One hairline shadow. No gradients on controls, no gloss, no pills |
| Glass | Cards, key-figure strips, the top bar, filters, inputs, AI blocks and the AI pop-up are translucent with a backdrop blur. The side navigation is translucent teal |
| Ground | Each app page has a soft teal and orange wash behind the glass so the blur has something to show |
| One accent | Orange is for the single primary action on a page, the active marker, and anything AI. Everything else is teal or neutral |
| Home first | Photos show the building or its rooms only. Never children, never identifiable staff, never a street number |
| AI is visible | Anything drafted by AI sits in a dashed orange block with its sources and Approve, Edit, Reject. Nothing AI-written looks like a signed record |

## 2. Tokens

All values live in `design/tokens/tokens.css` (CSS variables), with `tokens.json` for tooling and `tailwind-theme.css` for Tailwind v4. Do not hard-code hex values in components.

### 2.1 Colour

| Token | Value | Use |
|---|---|---|
| `--ink-deep` | #16323A | Body text and headings |
| `--ink-teal` | #00353F | Navigation, dark buttons, links, chart lines |
| `--ink-orange` | #F79520 | Primary button, active marker, AI border. Fill only |
| `--ink-orange-text` | #9A4B00 | Orange text on light surfaces (eyebrows, AI labels) |
| `--ink-night` | #00090C | Footer and photo-hero base |
| `--ink-slate` | #5A6A72 | Secondary text |
| `--ink-mist` | #7C9BA3 | Muted text on dark |
| `--ink-pale` | #A9C2C8 | Text on teal |
| `--ink-line` | #C6D6DA | Solid hairlines |
| `--ink-steel-100` | #E6EFF3 | Neutral chip, bar track |
| `--ink-steel-50` | #EDF3F5 | Solid page ground (fallback) |

### 2.2 Status

Colour is never the only signal: every chip has a dot and a word.

| Status | Background | Text |
|---|---|---|
| Green (met, on track) | #E3F1EA | #17603F |
| Amber (attention, due) | #FDEBD3 | #8A4A06 |
| Red (overdue, act now) | #FBE4E1 | #9F1C14 |
| Neutral (info) | #E6EFF3 | #3E5A61 |
| AI draft | white, 1px dashed #F79520 | #9A4B00 |

### 2.3 Type

Family: `"Helvetica Neue", Helvetica, Arial, sans-serif` (see open questions).

| Style | Size / line | Weight | Notes |
|---|---|---|---|
| Page title (h1) | 30 / 1.1 | 700 | -0.025em |
| Card title (h2) | 15 / 1.3 | 700 | |
| Key figure | 26 / 1.1 | 700 | -0.02em |
| Body | 14 / 1.45 | 400 | |
| Small, secondary | 12.5 | 400 | slate |
| Chip | 11.5 | 700 | |
| Label, table header | 11 | 700 | uppercase, 0.08em |
| Eyebrow | 11 | 700 | uppercase, 0.14em, orange-text, with an 18 x 2px orange rule before it |
| Public hero | 68 / 1.0 | 700 | 44 below 1000px |
| Public section title | 44 / 1.05 | 700 | 32 below 1000px |
| Public lead | 19 / 1.5 | 400 | |

### 2.4 Shape, space, elevation

- Radius 2px on everything. Circles only for avatars, top-bar icon buttons and status dots.
- Page padding 24px top, 28px sides, 110px bottom (clears the AI pop-up). Grid gap 18px. Card header 14 x 18px, card body 16 x 18px.
- One shadow: `0 1px 2px rgba(0,53,63,.06)`. Only the AI pop-up floats (`0 30px 70px rgba(0,53,63,.32)`).

### 2.5 Glass surfaces

| Surface | Fill | Border | Blur |
|---|---|---|---|
| Card, key-figure strip | white 62% | white 80% | 20px, saturate 150% |
| Dark card | teal 88% | white 14% | same |
| Top bar | white 61% | white 85% | 22px |
| Side navigation | teal 90% | white 16% | 24px |
| Button, filter | white 60% / 55% | teal 16% / 14% | 12px |
| Input | white 72% | teal 22% | none |
| AI draft block | warm white 80% | 1.5px dashed orange | 14px |
| AI pop-up panel | white 68% | white 85% | 28px |
| Table header | white 40% | teal 14% bottom | none |

Row and section dividers inside glass are teal at 8 to 10%.

## 3. App shell

Every signed-in page is: side navigation (left) + top bar + main + Inkfish AI pop-up (bottom right).

| Part | Spec |
|---|---|
| Side navigation | 248px panel inside a 264px column with a 12px inset. Logo, scope switcher (home), grouped links with 16px icons, footer note. Active item: white 16% fill, 3px orange left marker, white text. Three modes: provider (Overview, My work, Care, Quality, People, Admin), platform owner, commissioner |
| Top bar | 56px, inset 12px from the top and 28px from the sides. Breadcrumb, search (Ctrl K), sync status, notifications with count, help, user and role |
| Page header | Eyebrow, h1, one-line description, then actions on the right. One primary (orange) action at most |
| Tabs | Text tabs with a 2px orange underline on the active tab |
| Main grid | CSS grid, 18px gap, cards align to the top |

Commissioner pages use the commissioner navigation mode. Public pages use the public header and footer and no side navigation.

## 4. Components

Reference markup for each is in `design/components` and throughout `design/screens`.

| Component | Spec |
|---|---|
| Button | 40px (32px small, 52px on public pages). Default glass white, primary solid orange with deep text, dark solid teal with white text |
| Card | Glass surface, optional header row (title, meta, actions right), body, list rows or table |
| Key-figure strip | Equal columns divided by hairlines: label, figure, optional 60 x 24 sparkline, delta line in status colour |
| Status chip | Dot + word, status colours, 2px radius |
| Table | Label-style header row, 10 x 12px cells, row hairlines, first column never wraps. Wrap in a horizontal scroll container |
| List row | 11 x 18px, title + secondary line, chip or action on the right |
| Filter | 36px glass select with chevron |
| Input | 40px min, glass white 72%, label above in 12.5px bold |
| Progress bar | 6px track (steel-100), teal fill, value printed as text beside it |
| Bar chart | Vertical bars, value above, category label below; amber bar = below threshold |
| Line chart | Solid teal actual with a faint area, dashed orange target or expected |
| Gauge | 180° arc, 14px stroke, orange value on a steel track, figure in the centre |
| AI draft block | Dashed orange border, label "Inkfish AI · draft", text, source chips, then Approve / Edit / Reject (or Use / Edit / Discard) |
| Source chip | 11.5px, neutral fill, links to the source record |
| Photo header | Home photo with a teal caption tab bottom-left |
| Notice | Status-coloured fill with a 3px left border |

## 5. Inkfish AI pop-up

| Property | Spec |
|---|---|
| Position | Bottom right, 20px from each edge, above all content |
| Closed | 54px teal button: diamond mark, "Ask Inkfish AI", orange count badge |
| Open | 384 x 580 glass panel. Teal header "Inkfish AI · Sees only what you can see · UK only", expand (opens `/ai`) and minimise |
| Context | Chip showing the current page or record, and three suggested prompts for that page |
| Answer | AI draft block with source chips and Use draft / Edit / Discard. Nothing saves without a person |
| Input | Text field, dictate, send. Enter sends, Shift+Enter new line, Esc minimises |
| Footer | "AI drafts. People decide. Every answer cites its records." |
| Default | Open on first visit to the House dashboard (G3) and on Book a demo (P8); closed elsewhere. Remembers the last choice per device |
| Permissions | The signed-in user's role and scope only. The public-site version answers from published website content and cannot read tenant data |
| Accessibility | `role="dialog"` with a label. Focus moves into the panel on open and back to the button on close. Announce when a draft is ready |
| States | See board S3 (`AIStates`) |

## 6. Responsive

| Width | Layout |
|---|---|
| 1280 and up | As drawn at 1440 |
| 901 to 1279 (tablet landscape, the main shift device) | Side navigation stays. Grids drop to two columns. See S4 |
| 900 and below (tablet portrait, phone) | Side navigation hides behind a menu. Grids go to one column, key figures two per row. See S5, U5, U6 |

Phone boards replace the pop-up with a floating AI button above a bottom tab bar.

## 7. Accessibility

WCAG 2.2 AA (doc 22). Specific to this style:

- Check text contrast on glass against the darkest and lightest part of the page ground. If a card fails, raise its fill opacity; do not darken the text token.
- Honour `prefers-reduced-transparency` (solid surfaces; already in `tokens.css`) and `prefers-reduced-motion`.
- Orange is never text on a light surface; use `--ink-orange-text`.
- Charts, gauges and bars always print their value as text.
- Touch targets 44px on tablet and phone layouts (desktop controls are 40px).
- Visible focus ring on every interactive element: 2px teal outline, 2px offset (orange on dark surfaces).
- Run axe in CI on every page (doc 13).

## 8. Motion

Minimal. 150ms ease-out for hover and focus, 200ms for the pop-up opening. No looping animation. No motion at all under `prefers-reduced-motion`.

## 9. Imagery and logo

- Logo: three-diamond mark (orange) + "Inkfish" wordmark + "INTELLIGENCE" in small caps tracking. Files in `design/assets`. Use the light wordmark on teal, the teal wordmark on light.
- Photos in `design/assets` come from inkfishcare.com and stand in for approved photos of each home.

## 10. Screen inventory

`design/SCREENS.md` lists all 80 boards with ID, file, proposed route, main users, release and requirement references. `design/screens.json` is the same list for tooling.

## 11. Sample data

Every name, figure, date, reference number, price and status in the screens is invented for layout. Do not treat any of it as a requirement or seed real records from it.

## Open questions

- [ ] Typeface: designs use the Helvetica Neue stack (falls back to Arial on most Windows and Android devices). Confirm with the brand owner, or pick a licensed web font
- [ ] Logo: the PNG marks in `design/assets` were taken from the website. Get SVG originals
- [ ] Approved exterior and interior photos per home
- [ ] Contrast audit of glass surfaces on real devices (not yet measured)
