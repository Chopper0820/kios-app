# RULES — for anyone (human or AI) changing this app

Last updated: 2026-12-15

## Where to run things
- Always run commands from `kiosk-app/`, not the parent `lgu-kiosk-laravel-starter/` folder.
- Start the server with `serve.cmd` (not plain `php artisan serve`) so video uploads work.
- Use Herd's PHP 8.5. The `php` on the bash PATH may be XAMPP's old PHP.
- Skip the Laravel Boost setup in `CLAUDE.md` / `AGENTS.md` — Boost is not installed and the owner declined it.

## Backend
1. Every content model uses `BelongsToTenant`. Never query content without the tenant scope.
2. No implicit route model binding. Use `Model::findOrFail($id)` inside controllers.
3. Every admin write must bump `content_version` (existing controllers do this — keep it when adding new ones).
4. Kiosk endpoints return **published** content only and never personal data.
5. Visitor-facing text fields come in pairs: `name_en` / `name_fil`. Filipino may be empty; fall back to English.
6. Validate enums with `Rule::in(Model::CONSTANT)` (e.g. `Kiosk::VIDEO_PLACEMENTS`, `User::ROLES`).
7. Times are Asia/Manila.
8. Add a feature test for every new behavior. `php artisan test` must pass before calling work done.

## Frontend
1. Every visitor-facing string goes through `i18n.js` with both EN and FIL.
2. Follow [DESIGN.md](DESIGN.md): tokens, one radius, brand gradient, touch sizes.
3. Kiosk screens must not scroll sideways or show scrollbars; check landscape 1920×1080 and portrait 1080×1920.
4. Admin must work down to 375 px wide.
5. Run `npm run build` to check the frontend compiles.
6. Use `Icon.jsx` for icons; add new ones there instead of a library.

## Database / server
1. **Do not re-enable `log_error` in `C:\xampp\mysql\bin\my.ini`.** On MariaDB 10.4.32 it corrupted the system tables (see MEMORY.md, 2026-11-24). Keep `console`.
2. Before touching MySQL data files, back up `C:\xampp\mysql\data` first.
3. HeidiSQL SSH tunnels must use local port **3307**, not 3306 (3306 is XAMPP MySQL).

## Privacy
- Never put the owner's email or personal details in code, commits, docs or requests to outside services.
- Seeded passwords are development-only; change them on any real install.

## Working with the owner
- The owner says "proceed" / "yes" to hand over technical choices — make them and say what you chose.
- Verify UI changes visually (screenshots) before saying they're done.
