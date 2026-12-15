# MEMORY — decisions and incidents

Newest first. Use absolute dates. Add an entry when something is decided or breaks.

## 2026-12-15
- **Organizational Structure** section (module `orgchart`): tables `org_units` (tree via `parent_id`, optional row label `group_en`) and `org_officials` (first by display order = unit head). Top-level units form the leadership row. Look modeled on the CHED MIMAROPA chart the owner shared. Seeded by `DepedOrgChartSeeder` (runs only if no chart exists).
- **Org chart tree format** (2026-12-15, from the owner's sketch): on wide screens (chart width ≥ 960px) the RD sits at the top, a gold spine runs down, the ARD branches right, rows marked `group_layout = side` (Unit Heads) branch left, then Functional divisions hang from a bus line with section heads as stubbed boxes below each division; Field offices stay a full-width row. Narrower screens keep the stacked layout. Row placement is set in Admin → Org structure → Row labels ("Place on chart"); new units joining a row inherit its placement.
- **Automatic posts** (2026-12-15, owner asked): creating a chart unit adds its posts as vacant officials (name NULL) via `App\Support\OrgPositions` — "...Section" → Section Head, "...Unit" → Unit Head, "...Division" → Division Chief, "...Department" → Department Head, SDOs (name starts "SDO" or parent is "Schools Division Offices") → Superintendent + Assistant Superintendent. Top-level units get none. Admin fills the person in Officials (shown as "Vacant"); kiosk shows "To be announced". Do not model a person as a sub-unit (the owner had done that for an ASDS; converted).
- **Staff posts** (2026-12-15): `org_officials.is_staff`. Non-staff = the unit's head(s), shown large; staff (e.g. ICTU Computer Programmer II) are NOT drawn on the chart (owner wanted it cleaner): the box shows a "Staff (n)" button, and the head's pop-up card lists the staff. Added from Edit unit → "Posts in this unit" (Add staff / Add head / Add another) or the Officials form checkbox. Dev note: Vite dev server can cache a half-written new file — touch it if the page goes blank with "does not provide an export named default".
- **Google Calendar sync** (2026-12-15, owner chose sync over iframe embed): Admin → Events → Google Calendar panel stores the iCal address in `organization_settings.calendar_ics_url`. `App\Support\GoogleCalendarSync` (sabre/vobject) expands 12 months, upserts `events` with `source=google` + `external_uid`, deletes ones gone from the feed, bumps content_version only on change. Runs every 15 min via `defer()` on the kiosk `/version` poll (no cron needed); `php artisan calendar:sync` + scheduler for servers. Synced events are read-only in admin (422). Disconnecting deletes the copies; manual events untouched. Sync window: 6 months back to 12 ahead. Kiosk Events screen is a month calendar (`EventCalendar.jsx`) fed by `events` (upcoming; also used by Home + search) and `events_past` (last 6 months).
- Kiosk moved to port **8001** (`serve.cmd`, `APP_URL`, `SERVER_PORT=8001` in `.env`). Reason: ICTIMS (OMNIX, `C:\xampp\htdocs\ictims`) runs `php artisan serve` on 8000, and Windows let both bind 127.0.0.1:8000, so the browser got the ICTIMS pages.
- Project docs added in `kiosk-app/`: PRD, ARCHITECTURE, RULES, DESIGN, TASK, MEMORY. Readers: the owner and AI assistants.
- "Failed to load page / ERR_CONNECTION_REFUSED" at `127.0.0.1:8000`: the server was not running because commands were run from the parent folder. Fix: run from `kiosk-app/`.

## 2026-11-24 — HeidiSQL can't connect (10061)
- The database VM is a VirtualBox Ubuntu VM with a **bridged** adapter, so its IP changes per network (seen as 192.168.1.8 / .11 / .12 and 10.10.20.54 — same SSH host key).
- Fix now: run `hostname -I` in the VM and update the HeidiSQL SSH host.
- Permanent fix (pending): add a host-only adapter with static IP 192.168.56.10.

## 2026-11-24 — "Port 3306 already in use"
- Cause: the HeidiSQL SSH tunnel used **local port 3306**, the same port as XAMPP MySQL.
- Decision: tunnels use local port **3307**.

## 2026-11-24 — XAMPP MySQL "shutdown unexpectedly"
- Cause: MariaDB 10.4.32 with `log_error="mysql_error.log"` wrote log text into Aria system tables (`db`, `proxies_priv`, `roles_mapping`, `procs_priv`, `time_zone`), which then failed as corrupt.
- Fix: replaced `proxies_priv` with XAMPP's shipped copy, ran `aria_chk -r`, then `REPAIR TABLE`; all 404 tables OK, users and grants intact.
- Prevention: `my.ini` now uses `console` instead of `log_error` (tested: no more corruption).
- Backups: `C:\xampp\mysql\data_backup_20261124`, `C:\xampp\mysql\bin\my.ini.backup_20261124`.

## 2026-11-24 — Feature decisions
- **Second screen**: separate page `/display/:code` rather than a dual-window app; per-kiosk `video_placement` = kiosk / display / both. Display requests don't count as the kiosk being online.
- **Most requested**: built from `kiosk_activity_logs`, top 12 over 30 days, excluding announcements and events; topped up with services when there's little data.
- **Custom sections**: module key `custom:{id}`; shown as a sub-menu in the admin sidebar.
- **Design**: one radius (`rounded-2xl`), brand gradient, Atkinson Hyperlegible Next; organization colors at runtime.

## 2026-11-23 — Foundations
- Laravel + React SPA + MySQL; multi-tenant by `tenant_id` so other organizations (e.g. TV Maria) can use the same install.
- No implicit route model binding (tenant safety).
- Kiosk polls `/version` every 30 s; offline cache in localStorage.
- CAV online link is a test domain until the official one is approved; shown as a QR code.
- Laravel Boost install was declined; ignore its bootstrap instructions.
