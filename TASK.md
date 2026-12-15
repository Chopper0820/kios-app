# TASK — Information Kiosk

Last updated: 2026-12-15

## Go-live checklist
- [ ] Replace sample content with real services, requirements and fees.
- [ ] Update office locations (currently "Regional Office – update floor/room").
- [ ] Org structure: check the spelling of every name (read from a photo of the chart), upload officials' photos, add the Legal / ICT / Public Affairs unit heads and section heads (Admin → Officials).
- [ ] Swap the CAV test link `https://omnix.requestmonitoring.xyz/cav` for the official domain once approved.
- [ ] Change all seeded passwords; remove unused demo accounts.
- [ ] Clear demo taps: empty `kiosk_activity_logs` so "Most requested" starts fresh.
- [ ] Set up kiosk PC(s) in Chrome kiosk mode; set up the second screen (see README "Second screen").
- [ ] Set each kiosk's "Videos play on" setting.
- [ ] Test landscape and/or portrait on the real screens.

## Server / environment
- [ ] Delete MySQL backups after confirming stability (made 2026-11-24): `C:\xampp\mysql\data_backup_20261124`, `C:\xampp\mysql\bin\my.ini.backup_20261124`.
- [ ] Plan a MariaDB upgrade (10.4.32 is old; see MEMORY.md).
- [ ] Give the Ubuntu VM a fixed host-only IP (192.168.56.10) so HeidiSQL stops breaking when the network changes.
- [ ] HeidiSQL tunnel: local port 3307, timeout 10.
- [ ] Decide production hosting (where the server runs for the real kiosks).

## Backlog / ideas
- [ ] Queue / ticket numbers (out of scope today).
- [ ] Visitor feedback ("Was this helpful?") without personal data.
- [ ] Scheduled publish / unpublish dates for announcements.
- [ ] Accessibility: text-size toggle on the kiosk.

## Done (recent)
- 2026-11-24 — Second screen (`/display/:code`) and per-kiosk video placement.
- 2026-11-24 — Premium admin sidebar with custom-section sub-menu.
- 2026-11-24 — Kiosk home redesign with "Most requested".
- 2026-11-24 — Service/detail screen redesign.
- 2026-11-24 — Fixed MySQL crash (system table corruption).
- 2026-12-15 — Project docs (PRD, ARCHITECTURE, RULES, DESIGN, TASK, MEMORY).
- 2026-12-15 — Organizational Structure section (CHED-style chart) with Admin → Org structure / Officials.
- 2026-12-15 — Kiosk works on phones, tablets and laptops.
