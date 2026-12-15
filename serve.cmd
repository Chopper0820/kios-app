@echo off
REM Starts the kiosk app with upload limits large enough for videos (512 MB),
REM without changing your global php.ini. Usage: double-click, or run "serve" in this folder.
REM Same as "php artisan serve", plus upload settings and a project-local upload temp folder.
cd /d "%~dp0"
if not exist "storage\app\tmp" mkdir "storage\app\tmp"
set "TMPDIR=%~dp0storage\app\tmp"
REM Laravel's router expects to run from inside public\ (artisan serve does the same).
cd public
echo Information Kiosk running at http://127.0.0.1:8001  (Ctrl+C to stop)
php -d upload_max_filesize=512M -d post_max_size=520M -d memory_limit=512M -d "upload_tmp_dir=%TMPDIR%" -S 127.0.0.1:8001 ..\vendor\laravel\framework\src\Illuminate\Foundation\resources\server.php
