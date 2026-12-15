<?php

namespace Database\Seeders;

use App\Models\Kiosk;
use App\Models\KioskActivityLog;
use App\Models\Organization;
use App\Models\Service;
use Illuminate\Database\Seeder;

/**
 * DEMO ONLY: fills 30 days of made-up kiosk taps so the dashboard has something to show.
 *   php artisan db:seed --class=DemoActivitySeeder
 * Clear it before going live:  DELETE FROM kiosk_activity_logs;
 */
class DemoActivitySeeder extends Seeder
{
    public function run(): void
    {
        $org = Organization::where('slug', 'deped-mimaropa')->firstOrFail();
        $kiosk = Kiosk::withoutGlobalScopes()->where('tenant_id', $org->id)->firstOrFail();
        $services = Service::withoutGlobalScopes()->where('tenant_id', $org->id)->get(['id', 'title_en']);

        // Weighted mix: services dominate, like a real records counter.
        $modules = ['services' => 55, 'offices' => 18, 'announcements' => 12, 'faqs' => 10, 'events' => 5];
        $serviceWeights = [40, 15, 20, 10, 15];
        $rows = [];

        for ($ago = 29; $ago >= 0; $ago--) {
            $day = now()->subDays($ago)->startOfDay();
            if ($day->isWeekend()) {
                $count = random_int(0, 6);
            } else {
                $count = random_int(25, 70) + ($day->isMonday() ? 20 : 0);
            }

            for ($i = 0; $i < $count; $i++) {
                // Morning peak 8–11, smaller after lunch 13–15.
                $hour = $this->pick([7 => 3, 8 => 14, 9 => 18, 10 => 16, 11 => 10, 12 => 4, 13 => 11, 14 => 12, 15 => 8, 16 => 4]);
                $at = $day->copy()->setTime($hour, random_int(0, 59));
                if ($at->isFuture()) {
                    continue;
                }

                $module = $this->pick($modules);
                $item = null;
                if ($module === 'services' && $services->isNotEmpty()) {
                    $item = $services[$this->pick(array_slice($serviceWeights, 0, $services->count()))];
                }

                $rows[] = [
                    'tenant_id' => $org->id, 'kiosk_id' => $kiosk->id, 'activity' => 'view',
                    'module' => $module, 'item_id' => $item?->id, 'item_title' => $item?->title_en,
                    'occurred_at' => $at,
                ];
            }
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            KioskActivityLog::withoutGlobalScopes()->insert($chunk);
        }

        $this->command?->info(count($rows).' demo taps added for '.$org->short_name.'.');
    }

    private function pick(array $weights): int|string
    {
        $r = random_int(1, array_sum($weights));
        foreach ($weights as $key => $w) {
            if (($r -= $w) <= 0) {
                return $key;
            }
        }

        return array_key_first($weights);
    }
}
