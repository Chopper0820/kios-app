# Information Kiosk (Laravel + React + MySQL)

A touchscreen information kiosk with an admin panel. One installation can serve several
organizations (e.g. DepEd MIMAROPA Regional Office and a private company), each with its own
branding, content, kiosks and staff accounts.

- **Kiosk screen:** `/kiosk/{KIOSK-CODE}` — services with tick-off requirement checklists,
  offices, announcements ticker, events, FAQs, about pages, English/Filipino, on-screen-keyboard
  search, auto-return to home when idle, keeps working from saved data if the network drops,
  and refreshes itself within 30 seconds when content changes.
- **Admin panel:** `/admin` — dashboard (kiosk online/offline, visitor taps, most viewed),
  content editors, kiosk devices, staff accounts, and branding & sections.

Each organization can switch sections on/off, rename them ("Services" → "Citizen's Charter
Services", "Events" → "Program Schedule") and reorder them under **Branding & sections**.

## Requirements
PHP 8.2+, Composer, Node 20+, MySQL 8 / MariaDB 10.4+ (XAMPP works).

## Setup
```bash
composer install
npm install
cp .env.example .env        # then set DB_DATABASE=org_kiosk, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
npm run build
php artisan serve           # http://127.0.0.1:8001 (or run serve.cmd)
```
During development, run `npm run dev` alongside `php artisan serve` for hot reload.

## Custom sections
Admin → **Branding & sections** → *Add section* (name, short description, icon). The section
appears on the kiosk home screen and in the admin menu, where staff add its pages (text, image,
optional online link shown as a QR code). Sections can be hidden, renamed, reordered or deleted;
deleting one moves its pages to the About section.

## Video playlist (home screen)
Admin → **Video playlist** → *Add video*. Upload MP4 (H.264) or WebM, landscape 16:9,
up to 512 MB; tag the division/office, and optionally set play-from/until dates. Videos loop
muted on the kiosk home screen; visitors can tap **Turn sound on**. With no videos, the home
screen uses the large-tile layout instead.

PHP's default upload limit is 2 MB, so start the app with **`serve.cmd`** (in this folder)
instead of `php artisan serve` — it raises the limits for this app only. On XAMPP/Apache, set
in `php.ini`: `upload_max_filesize = 512M` and `post_max_size = 520M`, then restart Apache.
Convert `.mov` files to MP4 first (e.g. with HandBrake).

## Demo accounts (seeded — change the passwords)
| Organization | Email | Role |
|---|---|---|
| DepEd MIMAROPA | admin@deped-mimaropa.test | Administrator |
| DepEd MIMAROPA | editor@deped-mimaropa.test | Content editor |
| Sample Media Network | admin@sample-media.test | Administrator |

Password for all: `ChangeMe-2026!`

Kiosks: `/kiosk/DEPED-MIMAROPA-LOBBY` and `/kiosk/SAMPLE-MEDIA-LOBBY`.

Optional demo analytics (30 days of made-up kiosk taps so the dashboard charts have data):
```bash
php artisan db:seed --class=DemoActivitySeeder
```
Clear them before going live: `DELETE FROM kiosk_activity_logs;`

The kiosk home screen's **Most requested** shortcuts come from the same taps: the services and
pages visitors opened most in the last 30 days, across all of the organization's kiosks. Until
there's real history, it shows the first services in display order. Demo taps change these
shortcuts too, which is another reason to clear them before going live.

> The DepEd offices and services in the seeder are **sample text** to show the layout.
> Replace them with your official Citizen's Charter before going live.

## Running on the kiosk hardware
Open the kiosk URL full-screen in Chrome/Edge kiosk mode, e.g.
```
chrome.exe --kiosk --noerrdialogs --disable-pinch --overscroll-history-navigation=0 http://SERVER/kiosk/DEPED-MIMAROPA-LOBBY
```
Point it at the server's LAN address, set the PC to auto-login and start Chrome on boot.

### Second screen (TV or monitor for the video playlist)
In Admin → **Kiosk devices**, edit the kiosk and set **Videos play on**:
- *Touchscreen only* (default)
- *Second screen only*: the touchscreen goes back to the large buttons.
- *Both screens*

The second screen opens `/display/{KIOSK-CODE}`. It shows the playlist full-screen with the logo,
clock and announcements ticker, has no buttons, and updates within 30 seconds of a change. When there's
nothing to play, it shows the welcome message and the next event. It doesn't affect the kiosk's
online/offline status on the dashboard.

**TV on its own small PC or smart-TV browser:** open the display URL full-screen.

**TV plugged into the kiosk PC (HDMI, extended desktop):** start two Chrome windows, one per
screen. Each needs its own `--user-data-dir`, and `--window-position` puts the second one on
the second screen (here, the TV is to the right of a 1920-pixel-wide touchscreen):
```
chrome.exe --kiosk --user-data-dir=C:\kiosk\touch --window-position=0,0 http://SERVER/kiosk/DEPED-MIMAROPA-LOBBY
chrome.exe --kiosk --user-data-dir=C:\kiosk\tv --window-position=1920,0 --autoplay-policy=no-user-gesture-required http://SERVER/display/DEPED-MIMAROPA-LOBBY
```
`--autoplay-policy=no-user-gesture-required` lets the second screen play with sound. Without it,
the videos play muted and a note asks staff to click the screen once to turn the sound on.
The touchscreen always starts muted.

## Roles
- **Administrator** — everything, including branding, sections, kiosk devices and staff accounts.
- **Content editor** — announcements, services, offices, events, FAQs, pages, categories.

## Tests
```bash
php artisan test
```
Covers organization isolation (no cross-organization reads/edits), kiosk content filtering,
disabled sections, version bumping, activity logging, role permissions, and upload validation.

## Before production
- Set `APP_ENV=production`, `APP_DEBUG=false`, a real `APP_URL`, and serve over HTTPS.
- Change all seeded passwords (or don't run the seeder in production).
- Kiosk codes identify a kiosk; they are not secrets. Kiosk endpoints only return published,
  public information, so that's acceptable — but don't put private data in kiosk content.
- Back up the MySQL database and `storage/app/public/uploads`.
- There is no "super admin" screen yet for creating new organizations; add them via the
  seeder pattern in `database/seeders/DatabaseSeeder.php` or `php artisan tinker`.
