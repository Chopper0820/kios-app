# DESIGN — Information Kiosk

Last updated: 2026-12-15

Goal: calm, enterprise-grade, readable from arm's length by any visitor.

## Tokens (`resources/css/app.css`, `@theme`)
| Token | Value | Use |
|---|---|---|
| `--color-brand` | `#0b3b8c` (default) | Primary; overridden per organization at runtime |
| `--color-accent` | `#f2b705` (default) | Markers, highlights; overridden per organization |
| `--color-ink` | `#16213a` | Main text |
| `--color-ink-soft` | `#4a5672` | Secondary text |
| `--color-paper` | `#f3f5f9` | Page background |
| `--color-line` | `#d8deea` | Borders / rings |
| `--color-ok` | `#1f7a4d` | Success |
| `--color-danger` | `#b42318` | Errors, "Important" |

Organization colors are set as inline CSS variables on the app root — never hard-code DepEd blue.

## Type
- One family: **Atkinson Hyperlegible Next** (fallback Segoe UI, system-ui).
- Kiosk body text ≥ 1.25rem; detail titles ~2.6rem; sentence case; no all-caps labels.

## Surfaces
- One radius everywhere: `rounded-2xl`.
- Cards: white, `ring-1 ring-line`, shadow `0_1px_2px_rgba(22,33,58,0.06)`.
- Brand gradient (sidebar, section intro, hero areas):
  `linear-gradient(160deg, var(--color-brand) 0%, color-mix(in oklab, var(--color-brand) 70%, black) 100%)`
- Decorative `Arcs` only at the top-right corner, never across content.

## Touch & motion
- Touch targets ≥ 48 px. No hover-only actions on the kiosk.
- Motion only in response to a tap (open, expand), plus the ticker (only when 3+ items) and video.
- Kiosk hides scrollbars (`[scrollbar-width:none]`); second screen hides the cursor.

## Screen sizes (added 2026-12-15)
| Screen | Layout |
|---|---|
| Landscape ≥ 1024 wide (kiosk, laptop) | Side by side: welcome panel + tiles, no page scroll. Tile columns follow the real width (≥1100 px → 4, ≥760 → 3, else 2). Tiles step down: large + preview → large → compact; then the tile area scrolls. |
| Portrait, < 1024 wide, or < 540 tall (portrait kiosk, tablet, phone) | One scrolling column: sticky top bar and ticker, welcome + search + Most requested, then cards (2 columns on phones, 3 on tablets) that grow to fill spare height. |
| Phone (< 640) | EN / FIL toggle, no clock, icon-only Home button, 3 top tasks, online links as an "Open it now" button instead of a QR code, phone's own keyboard in search (on-screen keyboard only ≥ 768). |
| Shorter than 960 px | `short:` variant tightens spacing. |

Use `h-dvh` (not `h-screen`) so phone browser bars don't cut the bottom off.

## Kiosk home (`Home.jsx`)
- Landscape: grid `auto / 1fr / auto` — TopBar, content, Ticker.
  - Left aside `minmax(380px, 30%)`: welcome, Most requested (auto-shrinks 4 → 2 items to fit), Coming up, help line.
  - Right: video (if placed on the touchscreen) + section tiles.
  - Tiles on a 12-column plan; last row stretches (7 tiles → 4 + 3); `auto-rows-fr` for equal rows.
  - With video, tiles are compact (horizontal); without, large (with preview).
- Portrait: single column, `h-screen`, inner area scrolls, help box at the bottom.

## Detail screens (`ModuleScreen.jsx`)
- `ScreenHeader`: TopBar + Back, "Home › section" path, Home button.
- Master/detail: list `minmax(360px, 36%)`, active row = tint + ring + accent bar.
- Service detail order: title & chips → fact cards (fee, time, who) → Where to go → Online (QR) → Requirements (checklist + progress) → Steps (numbered timeline).
- Numbered markers only for real sequences (steps).

## Org chart (`OrgChart.jsx`)
- Navy field, gold lines and tabs, round photos in gold rings; vacant posts show a silhouette and "To be announced".
- Chart width ≥ 960 px: **tree** (the office's own format). RD on top → spine → ARD branches right (line ends under the photo), `side` rows (Unit Heads) branch left in one panel → row label → bus line with a drop to each division → section heads hang below their division on short stubs. Divisions wrap into balanced lines of ≤ width/215 per line; the spine runs behind the boxes to the next row. Single-unit rows (Schools Division Offices) span full width.
- Narrower: stacked — leaders side by side, then each row as a grid of boxes with sections nested inside.

## Second screen (`DisplayApp.jsx`)
Header (logo, name, compact clock) / full-screen video with ambient blurred backdrop / ticker. Standby screen when there are no videos.

## Admin
- Brand-gradient sidebar, 280 px wide or 84 px icons-only; collapsible groups; mobile drawer.
- Active item: white pill + accent marker.
- Works down to 375 px.
