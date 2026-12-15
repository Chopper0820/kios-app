<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Console\ServeCommand;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // `php artisan serve` starts PHP with only a few environment variables. Without
        // TEMP/TMP, PHP on Windows has no temp folder and every upload fails with
        // "unable to create a temporary file" (422 "The file failed to upload").
        array_push(ServeCommand::$passthroughVariables, 'TEMP', 'TMP', 'TMPDIR');

        // Kiosks poll /version every 30s and log taps; generous but bounded.
        RateLimiter::for('kiosk', fn (Request $request) => Limit::perMinute(120)->by($request->ip().'|'.$request->route('code')));

        // Slow down password guessing on the admin login.
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(5)->by(strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(20)->by($request->ip()),
        ]);
    }
}
