<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\Faq;
use App\Models\Kiosk;
use App\Models\KioskActivityLog;
use App\Models\Office;
use App\Models\Page;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $days = in_array((int) $request->query('days'), [7, 14, 30], true) ? (int) $request->query('days') : 14;
        $module = $request->query('module');

        $start = now()->subDays($days - 1)->startOfDay();
        $prevStart = $start->copy()->subDays($days);

        // Logs are timestamped in app time; group in PHP so the SQL works on MySQL and SQLite alike.
        $logs = KioskActivityLog::where('occurred_at', '>=', $prevStart)
            ->get(['module', 'item_title', 'occurred_at']);

        $current = $logs->filter(fn ($l) => $l->occurred_at->gte($start));
        $previous = $logs->filter(fn ($l) => $l->occurred_at->lt($start));
        $scoped = $module ? $current->where('module', $module) : $current;

        $byDay = $scoped->groupBy(fn ($l) => $l->occurred_at->toDateString())->map->count();
        $series = collect(range($days - 1, 0))->map(function ($ago) use ($byDay) {
            $day = now()->subDays($ago)->toDateString();

            return ['day' => $day, 'views' => (int) ($byDay[$day] ?? 0)];
        })->values();

        // Weekday (0 = Mon) x hour heatmap, office hours focus 7:00–18:59.
        $heat = array_fill(0, 7, array_fill(0, 24, 0));
        foreach ($scoped as $l) {
            $heat[($l->occurred_at->dayOfWeekIso - 1)][$l->occurred_at->hour]++;
        }

        $today = now()->toDateString();
        $yesterday = now()->subDay()->toDateString();

        return response()->json([
            'range_days' => $days,
            'module' => $module,
            'kpis' => [
                'taps_today' => $current->filter(fn ($l) => $l->occurred_at->toDateString() === $today)->count(),
                'taps_yesterday' => $logs->filter(fn ($l) => $l->occurred_at->toDateString() === $yesterday)->count(),
                'taps_period' => $current->count(),
                'taps_previous_period' => $previous->count(),
            ],
            'series' => $series,
            'by_module' => $current->groupBy('module')->map->count()->sortDesc()
                ->map(fn ($n, $k) => ['module' => $k, 'views' => $n])->values(),
            'heatmap' => $heat,
            'top_items' => $scoped->whereNotNull('item_title')
                ->groupBy(fn ($l) => $l->module.'|'.$l->item_title)
                ->map(fn ($g) => ['module' => $g->first()->module, 'item_title' => $g->first()->item_title, 'views' => $g->count()])
                ->sortByDesc('views')->take(8)->values(),
            'counts' => [
                'announcements' => Announcement::count(),
                'services' => Service::count(),
                'offices' => Office::count(),
                'events' => Event::where('starts_at', '>=', now()->startOfDay())->count(),
                'faqs' => Faq::count(),
                'pages' => Page::count(),
            ],
            'drafts' => Announcement::where('is_published', false)->count()
                + Service::where('is_published', false)->count()
                + Event::where('is_published', false)->count(),
            'next_event' => Event::where('is_published', true)->where('starts_at', '>=', now())
                ->orderBy('starts_at')->first(['id', 'title_en', 'starts_at', 'venue']),
            'kiosks' => Kiosk::orderBy('name')->get()->map(fn ($k) => [
                'id' => $k->id, 'name' => $k->name, 'kiosk_code' => $k->kiosk_code,
                'location' => $k->location, 'status' => $k->status,
                'last_seen_at' => $k->last_seen_at,
                'online' => $k->last_seen_at && $k->last_seen_at->gt(now()->subMinutes(3)),
                'taps_today' => KioskActivityLog::where('kiosk_id', $k->id)->where('occurred_at', '>=', now()->startOfDay())->count(),
            ]),
            'recent_changes' => AuditLog::where('audit_logs.tenant_id', app('currentTenant')->id)
                ->leftJoin('users', 'users.id', '=', 'audit_logs.user_id')
                ->latest('audit_logs.created_at')->limit(8)
                ->get(['audit_logs.action', 'audit_logs.created_at', 'users.name as user_name']),
            'generated_at' => now()->toIso8601String(),
        ]);
    }
}
