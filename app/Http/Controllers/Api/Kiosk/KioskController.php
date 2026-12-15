<?php

namespace App\Http\Controllers\Api\Kiosk;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Event;
use App\Support\GoogleCalendarSync;
use function Illuminate\Support\defer;
use App\Models\Faq;
use App\Models\KioskActivityLog;
use App\Models\Office;
use App\Models\OrgUnit;
use App\Models\Page;
use App\Models\Service;
use App\Models\Video;
use App\Support\Modules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public, read-only kiosk API. Returns both languages in one payload so the
 * touchscreen can switch English/Filipino instantly and keep working if the
 * network drops (the front end caches the last payload).
 */
class KioskController extends Controller
{
    public function content(): JsonResponse
    {
        $tenant = app('currentTenant');
        $kiosk = app('currentKiosk');
        $settings = $tenant->settings;
        $modules = collect(Modules::forTenant($tenant->id, $settings?->modules ?? []));
        $on = fn (string $key) => (bool) $modules->firstWhere('key', $key)['enabled'];

        $published = fn ($model) => $model::where('is_published', true);
        $hide = ['tenant_id', 'created_at', 'updated_at', 'is_published', 'created_by', 'image_path'];

        $payload = [
            'version' => (int) $tenant->content_version,
            'kiosk' => [
                'code' => $kiosk->kiosk_code, 'name' => $kiosk->name, 'location' => $kiosk->location,
                'video_placement' => $kiosk->video_placement ?? 'kiosk',
            ],
            'organization' => $tenant->only([
                'name', 'short_name', 'tagline', 'logo_url', 'primary_color', 'secondary_color',
                'address', 'contact_phone', 'contact_email', 'website',
            ]),
            'settings' => [
                'default_language' => $settings?->default_language ?? 'en',
                'idle_timeout_seconds' => $settings?->idle_timeout_seconds ?? 90,
                'welcome_en' => $settings?->welcome_en,
                'welcome_fil' => $settings?->welcome_fil,
            ],
            'modules' => $modules->where('enabled', true)->values(),
            'announcements' => $on('announcements') ? $published(Announcement::class)
                ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
                ->orderByDesc('is_pinned')->latest()->get()->makeHidden($hide) : [],
            'services' => $on('services') ? $published(Service::class)->orderBy('sort_order')->orderBy('title_en')->get()->makeHidden($hide) : [],
            'offices' => ($on('offices') || $on('services')) ? $published(Office::class)->orderBy('sort_order')->orderBy('name_en')->get()->makeHidden($hide) : [],
            'events' => $on('events') ? $published(Event::class)
                ->where(fn ($q) => $q->where('starts_at', '>=', now()->startOfDay())->orWhere('ends_at', '>=', now()))
                ->orderBy('starts_at')->get()->makeHidden($hide) : [],
            // Finished activities from the last 6 months, for browsing past months on the Events calendar.
            'events_past' => $on('events') ? $published(Event::class)
                ->where('starts_at', '<', now()->startOfDay())->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '<', now()))
                ->where('starts_at', '>=', now()->subMonths(6)->startOfMonth())
                ->orderBy('starts_at')->get()->makeHidden($hide) : [],
            'faqs' => $on('faqs') ? $published(Faq::class)->orderBy('sort_order')->get()->makeHidden($hide) : [],
            'pages' => $on('pages') ? $published(Page::class)->whereNull('section_id')->orderBy('sort_order')->get()->makeHidden($hide) : [],
            'orgchart' => $on('orgchart') ? $this->orgChart($hide) : [],
            // Home-screen playlist (not a section). Includes videos scheduled to start later
            // (with their times) so the kiosk switches them on at the right minute by itself,
            // without waiting for a content change.
            'videos' => $published(Video::class)
                ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
                ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()->addDay()))
                ->with('office:id,name_en,name_fil,acronym')
                ->orderBy('sort_order')->orderBy('id')->get()
                ->makeHidden([...$hide, 'video_path']),
            'generated_at' => now()->toIso8601String(),
        ];

        // Each enabled custom section's pages go under its own key ("custom:12"), so the
        // kiosk treats it like any other section.
        $customIds = $modules->where('enabled', true)->filter(fn ($m) => ! empty($m['custom']))
            ->map(fn ($m) => (int) substr($m['key'], 7))->values();
        if ($customIds->isNotEmpty()) {
            $byId = $published(Page::class)->whereIn('section_id', $customIds)->orderBy('sort_order')->get()
                ->makeHidden($hide)->groupBy('section_id');
            foreach ($customIds as $id) {
                $payload["custom:$id"] = $byId->get($id, collect())->values();
            }
        }

        $payload['popular'] = $this->popular($modules->where('enabled', true)->pluck('key')->all());

        return response()->json($payload);
    }

    /**
     * "Most requested" shortcuts: the items visitors opened most in the last 30 days,
     * across all of this organization's kiosks. Returns a few spare candidates because
     * the kiosk only shows ones that are still published (it matches them against the
     * payload); with no history yet the kiosk falls back to the first services.
     */
    private function popular(array $enabledModules): array
    {
        if (! $enabledModules) return [];

        return KioskActivityLog::query()
            ->where('occurred_at', '>=', now()->subDays(30))
            ->whereNotNull('item_id')
            ->whereIn('module', $enabledModules)
            ->whereNotIn('module', ['announcements', 'events']) // time-limited; not "tasks"
            ->selectRaw('module, item_id, COUNT(*) as views')
            ->groupBy('module', 'item_id')
            ->orderByDesc('views')
            ->limit(12)
            ->get()
            ->map(fn ($r) => ['module' => $r->module, 'item_id' => (int) $r->item_id, 'views' => (int) $r->views])
            ->all();
    }

    /**
     * Published units in display order, each with its published officials. Units under
     * an unpublished parent are left out with it. `people` holds names and positions so
     * kiosk search can find a unit by the person who heads it.
     */
    private function orgChart(array $hide): array
    {
        $units = OrgUnit::where('is_published', true)
            ->with(['officials' => fn ($q) => $q->where('is_published', true)])
            ->orderBy('sort_order')->orderBy('id')->get();

        $ids = $units->pluck('id')->flip();
        $visible = fn (OrgUnit $u) => $u->parent_id === null || $ids->has($u->parent_id);
        // Drop whole branches whose parent is hidden (repeat until nothing changes).
        do {
            $before = $units->count();
            $units = $units->filter($visible)->values();
            $ids = $units->pluck('id')->flip();
        } while ($units->count() !== $before);

        return $units->map(function (OrgUnit $u) use ($hide) {
            $officials = $u->officials->map(fn ($o) => $o->makeHidden([...$hide, 'org_unit_id'])->toArray())->values();

            return [
                ...$u->makeHidden([...$hide, 'officials'])->toArray(),
                'officials' => $officials,
                'people' => $u->officials->map(fn ($o) => trim("{$o->name} {$o->position_en} {$o->position_fil}"))->implode(' '),
            ];
        })->all();
    }

    /** Cheap poll so kiosks reload only when something changed. */
    public function version(): JsonResponse
    {
        // Google Calendar sync piggybacks on the kiosks' poll: no separate scheduler to run.
        $org = app('currentTenant');
        defer(fn () => GoogleCalendarSync::runIfDue($org));

        return response()->json(['version' => (int) $org->content_version]);
    }

    public function activity(Request $request): JsonResponse
    {
        $data = $request->validate([
            'module' => ['required', 'string', 'max:40', fn ($attr, $value, $fail) => Modules::isValidKey((string) $value) || $fail('Unknown section.')],
            'item_id' => 'nullable|integer',
            'item_title' => 'nullable|string|max:255',
        ]);

        KioskActivityLog::create($data + [
            'kiosk_id' => app('currentKiosk')->id,
            'activity' => 'view',
            'occurred_at' => now(),
        ]);

        return response()->json(['ok' => true], 201);
    }
}
