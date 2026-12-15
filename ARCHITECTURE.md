# ARCHITECTURE — Information Kiosk

Last updated: 2026-12-15

## Stack
| Layer | Choice |
|---|---|
| Backend | Laravel 13 (PHP 8.5 via Herd), Sanctum bearer tokens |
| Database | MariaDB 10.4.32 (XAMPP), database `org_kiosk` |
| Frontend | React 19, react-router-dom 7, Vite 8, Tailwind CSS v4 (`@theme` tokens), `qrcode` |
| Dev server | `serve.cmd` → `php -S 127.0.0.1:8001` (8000 is used by ICTIMS) with 512 MB upload limits |

One Laravel app serves the API and one React SPA (`resources/js/app.jsx`) with three areas:

| Route | App | File |
|---|---|---|
| `/kiosk/:code` | Touchscreen kiosk | `resources/js/kiosk/KioskApp.jsx` |
| `/display/:code` | Second screen (videos + ticker) | `resources/js/kiosk/DisplayApp.jsx` |
| `/admin/*` | Admin panel | `resources/js/admin/AdminApp.jsx` |

## Multi-tenancy
- Every content table has `tenant_id` (the organization).
- Models use the `BelongsToTenant` trait, which adds `TenantScope` (global scope) and fills `tenant_id` on create.
- The tenant is set by middleware:
  - `tenant.kiosk` (`SetTenantFromKiosk`): from the kiosk `{code}` in the URL.
  - `tenant.user`: from the signed-in admin.
- **No implicit route model binding.** Controllers load records with `Model::findOrFail($id)` so the tenant scope always applies.

## API (`routes/api.php`)
Public kiosk API — middleware `tenant.kiosk`, `throttle:kiosk` (120/min per IP+code):
- `GET /api/kiosk/{code}/content` — all published content, settings, kiosk info, `popular`.
- `GET /api/kiosk/{code}/version` — `content_version` number only.
- `POST /api/kiosk/{code}/activity` — log a tap (module, item_id).
- `?screen=display` marks a second-screen request: it does **not** update the kiosk's `last_seen_at`.

Admin API — `auth:sanctum`, `tenant.user`:
- `POST /api/admin/login` (`throttle:login`), `/me`, `/logout`, `/password`
- `/dashboard`, `/uploads`, `/uploads/video`
- Resources: announcements, services, offices, events, faqs, pages, categories, videos
- `org.admin` only: `/settings`, kiosks, sections (custom), users

## Content refresh
- Every admin write bumps the organization's `content_version`.
- Kiosk (`useKioskContent.js`): polls `/version` every 30 s, refetches `/content` when it changes, and does a full refresh every 5 min.
- Last good content is cached in localStorage (`kiosk_content_{code}`, or `kiosk_content_{code}_display` for the second screen) and used when offline.

## Data model (main tables)
- `organizations` (holds `content_version`), `organization_settings` (branding, colors, contact)
- `users` — roles `org_admin`, `content_editor`
- `kiosks` — `code`, `location`, `video_placement` (`kiosk` | `display` | `both`), `last_seen_at`
- Content: `services` (fees, time, requirements, steps, `online_url`, office), `offices`, `announcements`, `events`, `faqs`, `pages`, `categories`, `videos`, `custom_sections`
- `org_units` (parent_id tree, `group_en/_fil` row label), `org_officials` (name, position, photo) — Organizational Structure
- `kiosk_activity_logs` — module, item_id, kiosk; used for "Most requested" (top 12, last 30 days)
- `audit_logs` — admin changes
- Bilingual fields use `_en` / `_fil` column pairs.

## Modules
Built-in keys: services, offices, announcements, events, faqs, pages (About), orgchart. Custom sections use the key `custom:{id}`. Organization settings choose which modules are enabled and their order.

## Frontend layout
- `resources/js/kiosk/` — `Home.jsx` (TopBar, Clock, Ticker, tiles), `ModuleScreen.jsx` (ScreenHeader, master/detail, ServiceDetail), `SearchScreen.jsx`, `VideoPlayer.jsx`, `OnlineLinkCard.jsx`, `LanguageToggle.jsx`
- `resources/js/admin/` — `Sidebar.jsx`, `ResourcePage.jsx` + `resources.js` (resource definitions drive forms and tables), `Settings.jsx`, `fields.jsx`
- `resources/js/lib/` — `api.js`, `i18n.js` (EN/FIL strings), `format.js`
- `resources/js/components/Icon.jsx` — single inline-SVG icon set

## Tests
`tests/Feature/KioskTest.php` and others — run `php artisan test` with Herd PHP (25 tests as of 2026-11-24).
