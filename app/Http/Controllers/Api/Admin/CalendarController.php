<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\OrganizationSetting;
use App\Support\GoogleCalendarSync;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

/** Admin → Events → Google Calendar panel: the iCal address, sync status, "Sync now". */
class CalendarController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json($this->status());
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate(['calendar_ics_url' => 'nullable|string|max:2000']);
        $org = app('currentTenant');
        $settings = OrganizationSetting::firstOrCreate(['tenant_id' => $org->id]);
        $url = trim((string) ($data['calendar_ics_url'] ?? ''));

        if ($url === '') {
            // Turning the sync off removes the copied events (manual events stay).
            $settings->forceFill(['calendar_ics_url' => null, 'calendar_synced_at' => null, 'calendar_event_count' => null, 'calendar_sync_error' => null])->save();
            if (Event::query()->where('source', 'google')->delete()) {
                $org->bumpContentVersion();
            }
            AuditLog::record('Calendar.disconnected');

            return response()->json($this->status());
        }

        try {
            $url = GoogleCalendarSync::normalizeUrl($url);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['calendar_ics_url' => [$e->getMessage()]]], 422);
        }
        $settings->forceFill(['calendar_ics_url' => $url])->save();
        AuditLog::record('Calendar.connected');

        return $this->sync();
    }

    public function sync(): JsonResponse
    {
        $org = app('currentTenant');
        if (! OrganizationSetting::where('tenant_id', $org->id)->value('calendar_ics_url')) {
            return response()->json(['message' => 'Add the Google Calendar address first.'], 422);
        }
        try {
            GoogleCalendarSync::run($org);
        } catch (Throwable $e) {
            return response()->json(['message' => 'Could not read the calendar: '.$e->getMessage()] + $this->status(), 422);
        }

        return response()->json($this->status());
    }

    private function status(): array
    {
        $s = OrganizationSetting::where('tenant_id', app('currentTenant')->id)->first();

        return [
            'calendar_ics_url' => $s?->calendar_ics_url,
            'synced_at' => $s?->calendar_synced_at?->toIso8601String(),
            'event_count' => $s?->calendar_event_count,
            'error' => $s?->calendar_sync_error,
        ];
    }
}
