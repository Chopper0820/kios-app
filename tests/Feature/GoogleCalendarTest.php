<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Kiosk;
use App\Models\Organization;
use App\Models\OrganizationSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GoogleCalendarTest extends TestCase
{
    use RefreshDatabase;

    private const URL = 'https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/public/basic.ics';

    private function ics(bool $withMeeting = true): string
    {
        $meeting = $withMeeting ? "BEGIN:VEVENT\r\nUID:meeting-1\r\nSUMMARY:Management Committee Meeting\r\nLOCATION:Conference Room\r\nDESCRIPTION:Bring reports<br>Agenda attached\r\nDTSTART:20270105T010000Z\r\nDTEND:20270105T030000Z\r\nEND:VEVENT\r\n" : '';

        return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Google Inc//Google Calendar 70.9054//EN\r\n"
            .$meeting
            ."BEGIN:VEVENT\r\nUID:holiday-1\r\nSUMMARY:Office closed\r\nDTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270111\r\nEND:VEVENT\r\n"
            ."BEGIN:VEVENT\r\nUID:flag-1\r\nSUMMARY:Flag ceremony\r\nDTSTART;TZID=Asia/Manila:20270104T073000\r\nDTEND;TZID=Asia/Manila:20270104T080000\r\nRRULE:FREQ=WEEKLY;COUNT=3\r\nEND:VEVENT\r\n"
            ."BEGIN:VEVENT\r\nUID:gone-1\r\nSUMMARY:Cancelled seminar\r\nSTATUS:CANCELLED\r\nDTSTART:20270106T010000Z\r\nEND:VEVENT\r\n"
            ."END:VCALENDAR\r\n";
    }

    private function setUpOrg(): array
    {
        $org = Organization::create(['name' => 'Alpha Office', 'slug' => 'alpha', 'status' => 'active']);
        app()->instance('currentTenant', $org);
        Kiosk::create(['kiosk_code' => 'ALPHA-1', 'name' => 'Lobby', 'status' => 'active']);
        Event::create(['title_en' => 'Hand-made event', 'starts_at' => '2027-02-01 09:00:00', 'is_published' => true]);
        app()->forgetInstance('currentTenant');
        $user = User::factory()->create(['tenant_id' => $org->id, 'role' => 'content_editor']);
        Sanctum::actingAs($user);

        return [$org, $user];
    }

    public function test_connecting_a_calendar_copies_its_events_in_kiosk_time(): void
    {
        $this->setUpOrg();
        Http::fake([self::URL => Http::response($this->ics())]);

        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => self::URL])
            ->assertOk()->assertJsonPath('event_count', 5)->assertJsonPath('error', null);

        $events = collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('events'))->keyBy(fn ($e) => $e['title_en'].' '.substr($e['starts_at'], 0, 10));
        $this->assertCount(6, $events); // 5 synced (3 flag ceremonies) + the hand-made one

        $meeting = Event::withoutGlobalScopes()->where('title_en', 'Management Committee Meeting')->first();
        $this->assertSame('2027-01-05 09:00', $meeting->starts_at->format('Y-m-d H:i')); // 01:00 UTC = 9:00 Manila
        $this->assertSame("Bring reports\nAgenda attached", $meeting->description_en);
        $this->assertSame('Conference Room', $meeting->venue);

        $closed = Event::withoutGlobalScopes()->where('title_en', 'Office closed')->first();
        $this->assertSame(['2027-01-10 00:00', '2027-01-10 23:59'], [$closed->starts_at->format('Y-m-d H:i'), $closed->ends_at->format('Y-m-d H:i')]);

        $this->assertSame(['2027-01-04 07:30', '2027-01-11 07:30', '2027-01-18 07:30'],
            Event::withoutGlobalScopes()->where('title_en', 'Flag ceremony')->orderBy('starts_at')->get()->map(fn ($e) => $e->starts_at->format('Y-m-d H:i'))->all());
        $this->assertFalse(Event::withoutGlobalScopes()->where('title_en', 'Cancelled seminar')->exists());
    }

    public function test_resync_removes_deleted_events_and_keeps_manual_ones(): void
    {
        [$org] = $this->setUpOrg();
        Http::fakeSequence(self::URL)->push($this->ics())->push($this->ics(false));
        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => self::URL])->assertOk();
        $version = $org->fresh()->content_version;

        $this->postJson('/api/admin/calendar/sync')->assertOk()->assertJsonPath('event_count', 4);
        $this->assertFalse(Event::withoutGlobalScopes()->where('title_en', 'Management Committee Meeting')->exists());
        $this->assertTrue(Event::withoutGlobalScopes()->where('title_en', 'Hand-made event')->exists());
        $this->assertGreaterThan($version, $org->fresh()->content_version);
    }

    public function test_synced_events_are_read_only_and_disconnecting_removes_them(): void
    {
        $this->setUpOrg();
        Http::fake([self::URL => Http::response($this->ics())]);
        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => self::URL])->assertOk();
        $synced = Event::withoutGlobalScopes()->where('source', 'google')->first();

        $this->putJson("/api/admin/events/{$synced->id}", ['title_en' => 'Changed', 'starts_at' => '2027-01-05 09:00'])->assertStatus(422);
        $this->deleteJson("/api/admin/events/{$synced->id}")->assertStatus(422);

        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => ''])->assertOk()->assertJsonPath('calendar_ics_url', null);
        $this->assertSame(['Hand-made event'], Event::withoutGlobalScopes()->pluck('title_en')->all());
    }

    public function test_bad_address_or_unreachable_calendar_is_reported(): void
    {
        $this->setUpOrg();
        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => 'not a link'])->assertStatus(422)->assertJsonValidationErrors('calendar_ics_url');

        Http::fake([self::URL => Http::response('Not found', 404)]);
        $this->putJson('/api/admin/calendar', ['calendar_ics_url' => self::URL])->assertStatus(422)->assertJsonPath('error', fn ($e) => str_contains($e, '404'));
    }

    public function test_google_embed_code_is_turned_into_the_ical_address(): void
    {
        $embed = '<iframe src="https://calendar.google.com/calendar/embed?src=c_abc123%40group.calendar.google.com&amp;ctz=Asia%2FManila" style="border: 0" width="800" height="600"></iframe>';
        $this->assertSame('https://calendar.google.com/calendar/ical/c_abc123%40group.calendar.google.com/public/basic.ics', \App\Support\GoogleCalendarSync::normalizeUrl($embed));
        $this->assertSame('https://calendar.google.com/calendar/ical/x/basic.ics', \App\Support\GoogleCalendarSync::normalizeUrl('webcal://calendar.google.com/calendar/ical/x/basic.ics'));
    }

    public function test_kiosk_poll_syncs_when_due(): void
    {
        [$org] = $this->setUpOrg();
        OrganizationSetting::create(['tenant_id' => $org->id, 'calendar_ics_url' => self::URL]);
        Http::fake([self::URL => Http::response($this->ics())]);

        $this->getJson('/api/kiosk/ALPHA-1/version')->assertOk();

        $this->assertSame(5, Event::withoutGlobalScopes()->where('source', 'google')->count());
        Http::assertSentCount(1);
        $this->getJson('/api/kiosk/ALPHA-1/version')->assertOk(); // just synced: not again
        Http::assertSentCount(1);
    }
}
