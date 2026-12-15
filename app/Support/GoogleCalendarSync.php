<?php

namespace App\Support;

use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationSetting;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Sabre\VObject\Reader;
use Throwable;

/**
 * Copies events from an organization's Google Calendar (its public or secret iCal
 * address) into the events table, so the kiosk shows them in its own design, in
 * "Coming up" and search, and keeps them when offline. Repeating events are
 * expanded from 6 months back to 12 months ahead. Synced rows have source = 'google'; a re-sync
 * updates them and removes the ones no longer in the calendar. Manual events are
 * never touched.
 */
class GoogleCalendarSync
{
    public const EVERY_MINUTES = 15;

    /** Sync now. Returns ['count' => n, 'changed' => bool]; throws on a bad address or feed. */
    public static function run(Organization $org): array
    {
        $settings = OrganizationSetting::firstOrCreate(['tenant_id' => $org->id]);
        $url = self::normalizeUrl((string) $settings->calendar_ics_url);

        try {
            $response = Http::timeout(15)
                ->withHeaders(['Accept' => 'text/calendar'])
                ->withOptions(['allow_redirects' => [
                    'max' => 3,
                    'protocols' => ['https'],
                    'on_redirect' => fn ($request, $response, $uri) => self::assertPublicHost($uri->getHost()),
                ]])
                ->get($url);
            if (! $response->successful()) {
                throw new \RuntimeException("Google Calendar answered with error {$response->status()}. Check that the address is the calendar's iCal address and that it is public or the secret address.");
            }
            $result = self::import($org, $response->body());
            $settings->forceFill(['calendar_synced_at' => now(), 'calendar_event_count' => $result['count'], 'calendar_sync_error' => null])->save();

            return $result;
        } catch (Throwable $e) {
            $settings->forceFill(['calendar_synced_at' => now(), 'calendar_sync_error' => Str::limit($e->getMessage(), 480)])->save();
            throw $e;
        }
    }

    /** Called on every kiosk poll: sync in the background when the last sync is older than 15 minutes. */
    public static function runIfDue(Organization $org): void
    {
        $settings = OrganizationSetting::where('tenant_id', $org->id)->first();
        if (! $settings?->calendar_ics_url) {
            return;
        }
        if ($settings->calendar_synced_at && $settings->calendar_synced_at->gt(now()->subMinutes(self::EVERY_MINUTES))) {
            return;
        }
        Cache::lock("calendar-sync-{$org->id}", 120)->get(function () use ($org) {
            $had = app()->bound('currentTenant') ? app('currentTenant') : null;
            app()->instance('currentTenant', $org);
            try {
                self::run($org);
            } catch (Throwable) {
                // Kept in calendar_sync_error for the admin to see.
            } finally {
                $had ? app()->instance('currentTenant', $had) : app()->forgetInstance('currentTenant');
            }
        });
    }

    /**
     * Accepts the iCal address, a "webcal://" address, or Google's embed code / embed
     * link (<iframe src="…/calendar/embed?src=ID…">), which is turned into the
     * calendar's public iCal address. Only web addresses are fetched.
     */
    public static function normalizeUrl(string $url): string
    {
        $url = trim(html_entity_decode($url));
        if (preg_match('#calendar\.google\.com/calendar/(?:u/\d+/)?embed\?[^"\'\s>]*#i', $url, $m)) {
            parse_str((string) parse_url('https://'.$m[0], PHP_URL_QUERY), $q);
            $id = is_array($q['src'] ?? null) ? $q['src'][0] : ($q['src'] ?? null);
            if ($id) {
                return 'https://calendar.google.com/calendar/ical/'.rawurlencode($id).'/public/basic.ics';
            }
        }
        $url = trim(preg_replace('#^webcal://#i', 'https://', $url));
        if (! preg_match('#^https://#i', $url) || ! parse_url($url, PHP_URL_HOST)) {
            throw new \InvalidArgumentException('Enter the calendar\'s iCal address (it starts with https://calendar.google.com/…).');
        }
        self::assertPublicHost((string) parse_url($url, PHP_URL_HOST));

        return $url;
    }

    /**
     * Blocks server-side request forgery: the server only fetches calendars from the
     * public internet, never from itself or the office network (localhost, 10.x,
     * 192.168.x, cloud metadata 169.254.x, and so on). Checked again on every redirect.
     */
    public static function assertPublicHost(string $host): void
    {
        $host = strtolower(trim($host, '[]'));
        $blocked = new \InvalidArgumentException('That address points to a private or local network. Use the calendar\'s public iCal address from Google Calendar.');

        if ($host === '' || $host === 'localhost' || str_ends_with($host, '.localhost') || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
            throw $blocked;
        }
        // An IP typed directly, or every address the name resolves to (if DNS fails, the fetch fails on its own).
        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: []);
        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw $blocked;
            }
        }
    }

    /** Replace this organization's synced events with the ones in the iCal text. */
    public static function import(Organization $org, string $ics): array
    {
        $tz = new DateTimeZone(config('app.timezone'));
        $calendar = Reader::read($ics, Reader::OPTION_FORGIVING);
        // Past 6 months (browsable on the kiosk calendar) through the next 12.
        $expanded = $calendar->expand(new DateTimeImmutable('first day of -6 months midnight'), new DateTimeImmutable('+12 months'), $tz);

        $rows = [];
        foreach ($expanded->VEVENT ?? [] as $ev) {
            if (strtoupper((string) ($ev->STATUS ?? '')) === 'CANCELLED' || ! isset($ev->DTSTART)) {
                continue;
            }
            $allDay = ! $ev->DTSTART->hasTime();
            $start = DateTimeImmutable::createFromInterface($ev->DTSTART->getDateTime($tz))->setTimezone($tz);
            $end = isset($ev->DTEND) ? DateTimeImmutable::createFromInterface($ev->DTEND->getDateTime($tz))->setTimezone($tz) : null;
            if ($allDay) {
                // iCal all-day end dates are exclusive (a one-day event ends "tomorrow").
                $end = ($end ?? $start->modify('+1 day'))->modify('-1 minute');
            }
            $uid = (string) ($ev->UID ?? md5((string) $ev->SUMMARY.$start->format('c')));
            $rows[] = [
                'external_uid' => Str::limit($uid, 200, '').'@'.$start->format('Ymd\THis'),
                'title_en' => Str::limit(trim((string) ($ev->SUMMARY ?? '')) ?: '(No title)', 250),
                'description_en' => Str::limit(trim(html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", (string) ($ev->DESCRIPTION ?? ''))))), 9900) ?: null,
                'venue' => Str::limit(trim((string) ($ev->LOCATION ?? '')), 250) ?: null,
                'starts_at' => $start->format('Y-m-d H:i:s'),
                'ends_at' => $end?->format('Y-m-d H:i:s'),
            ];
        }

        $changed = DB::transaction(function () use ($rows) {
            $changed = false;
            $seen = [];
            foreach ($rows as $row) {
                $seen[] = $row['external_uid'];
                $event = Event::query()->firstOrNew(['source' => 'google', 'external_uid' => $row['external_uid']]);
                $event->fill($row + ['is_published' => $event->exists ? $event->is_published : true]);
                if (! $event->exists || $event->isDirty()) {
                    $event->save();
                    $changed = true;
                }
            }
            $removed = Event::query()->where('source', 'google')->whereNotIn('external_uid', $seen ?: [''])->delete();

            return $changed || $removed > 0;
        });

        if ($changed) {
            $org->bumpContentVersion();
        }

        return ['count' => count($rows), 'changed' => $changed];
    }
}
