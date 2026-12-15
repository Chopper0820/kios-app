# PRD — Information Kiosk

Last updated: 2026-12-15

## Purpose
A touchscreen information kiosk for the lobby of the **DepEd MIMAROPA Regional Office**.
Visitors find services, requirements, steps, offices, announcements, events and FAQs
without queuing at the information desk. Staff manage everything from a web admin panel.

The same app must also work for other organizations (e.g. a private company such as TV Maria):
each organization has its own content, branding and kiosks in one install (multi-tenant).

## Users
| User | Needs |
|---|---|
| Visitor (public, walk-in) | Find "what do I need / where do I go / how long / how much" in a few taps, in English or Filipino. Many are not tech-savvy; some have low vision. |
| Content editor (staff) | Add and update content quickly; publish or hide items. |
| Organization admin | Everything editors do, plus branding, kiosks, custom sections and user accounts. |
| IT / office staff | Set up kiosk PCs and the second screen; keep the server and database running. |

## In scope (built)
- **Kiosk home**: branded top bar, clock, welcome, "Most requested" items, coming-up event, help line, section tiles, announcement ticker, video player.
- **Sections**: Services, Offices, Announcements, Events, FAQs, About pages (Vision, Mission, Core Values, Mandate), plus **custom sections** admins create.
- **Service detail**: fees, processing time, who can apply, where to go, requirements checklist, numbered steps, and an **online link shown as a QR code** (e.g. CAV request).
- **Search** across all sections.
- **Bilingual** English / Filipino for every visitor-facing text.
- **Videos**: uploaded division videos (MOV/MP4) with auto-advance; can play on the touchscreen, a **second screen** (`/display/{code}`), or both — set per kiosk.
- **Offline resilience**: kiosk keeps showing the last content if the server is unreachable.
- **Auto refresh**: kiosks pick up changes within ~30 seconds without a reload.
- **Admin panel**: dashboard, CRUD for all content, uploads, settings/branding, kiosks, users, custom sections, collapsible sidebar.
- **Usage tracking**: anonymous taps logged per kiosk; feeds "Most requested" and the dashboard.

## Out of scope (for now)
- Queue numbers / ticketing, online payments, appointment booking.
- Visitor accounts or collecting any personal data at the kiosk.
- Printing.
- Native mobile app.

## Requirements
- **Readability**: large type (Atkinson Hyperlegible Next), high contrast, big touch targets, no hover-only actions.
- **Privacy**: kiosk collects no personal data; activity logs hold only module, item and kiosk.
- **Resilience**: works through short network or server outages using cached content.
- **Time**: all dates and times in Asia/Manila.
- **Branding**: organization logo and colors applied at runtime, no rebuild needed.
- **Screens**: landscape (1920×1080) and portrait (1080×1920) kiosks; no scrollbars on the kiosk.

## Success measures
- A visitor finds a service's requirements and office within 3 taps.
- Content changes appear on kiosks within 1 minute.
- Fewer "what do I need for…" questions at the information desk.

## Open items
See [TASK.md](TASK.md) — go-live checklist (official CAV domain, real office locations, clearing demo data).
