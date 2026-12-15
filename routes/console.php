<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Google Calendar → kiosk events. Kiosk polls already trigger this every 15 minutes;
// on a server running the scheduler (cron: php artisan schedule:run) it also runs here.
Artisan::command('calendar:sync', function () {
    $ids = \App\Models\OrganizationSetting::whereNotNull('calendar_ics_url')->pluck('tenant_id');
    foreach (\App\Models\Organization::whereIn('id', $ids)->get() as $org) {
        app()->instance('currentTenant', $org);
        try {
            $r = \App\Support\GoogleCalendarSync::run($org);
            $this->info("{$org->name}: {$r['count']} events");
        } catch (\Throwable $e) {
            $this->error("{$org->name}: {$e->getMessage()}");
        } finally {
            app()->forgetInstance('currentTenant');
        }
    }
})->purpose('Copy events from each organization\'s Google Calendar');

\Illuminate\Support\Facades\Schedule::command('calendar:sync')->everyFifteenMinutes()->withoutOverlapping();

// Clear out admin sign-in tokens that have expired (see config/sanctum.php).
\Illuminate\Support\Facades\Schedule::command('sanctum:prune-expired --hours=24')->daily();
