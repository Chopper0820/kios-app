<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Kiosk;
use App\Models\Office;
use App\Models\Organization;
use App\Models\OrgOfficial;
use App\Models\OrgUnit;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class KioskTest extends TestCase
{
    use RefreshDatabase;

    private function org(string $slug, array $modules = []): Organization
    {
        $org = Organization::create(['name' => ucfirst($slug), 'slug' => $slug, 'status' => 'active']);
        $org->settings()->create(['modules' => $modules]);
        Kiosk::withoutGlobalScopes()->forceCreate(['tenant_id' => $org->id, 'kiosk_code' => strtoupper($slug).'-1', 'name' => 'Lobby', 'status' => 'active']);

        return $org;
    }

    /** Create tenant-owned rows as if we were inside that organization. */
    private function as(Organization $org, callable $fn)
    {
        app()->instance('currentTenant', $org);
        try { return $fn(); } finally { app()->forgetInstance('currentTenant'); }
    }

    private function user(Organization $org, string $role = 'org_admin'): User
    {
        return User::create(['tenant_id' => $org->id, 'name' => 'U', 'email' => uniqid().'@t.test', 'password' => 'secret-password', 'role' => $role]);
    }

    public function test_kiosk_content_only_includes_published_items_of_its_own_organization(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $this->as($a, function () {
            Announcement::create(['title_en' => 'Alpha visible', 'is_published' => true]);
            Announcement::create(['title_en' => 'Alpha draft', 'is_published' => false]);
            Announcement::create(['title_en' => 'Alpha expired', 'is_published' => true, 'ends_at' => now()->subDay()]);
        });
        $this->as($b, fn () => Announcement::create(['title_en' => 'Beta news', 'is_published' => true]));

        $titles = collect($this->getJson('/api/kiosk/ALPHA-1/content')->assertOk()->json('announcements'))->pluck('title_en');

        $this->assertEquals(['Alpha visible'], $titles->all());
    }

    public function test_disabled_modules_are_hidden_from_the_kiosk(): void
    {
        $org = $this->org('media', [['key' => 'services', 'enabled' => false]]);
        $this->as($org, fn () => Service::create(['title_en' => 'Hidden', 'is_published' => true]));

        $res = $this->getJson('/api/kiosk/MEDIA-1/content')->assertOk();

        $this->assertNotContains('services', collect($res->json('modules'))->pluck('key'));
        $this->assertSame([], $res->json('services'));
    }

    public function test_unknown_or_inactive_kiosk_is_rejected(): void
    {
        $org = $this->org('alpha');
        Kiosk::withoutGlobalScopes()->where('tenant_id', $org->id)->update(['status' => 'inactive']);

        $this->getJson('/api/kiosk/NOPE/content')->assertNotFound();
        $this->getJson('/api/kiosk/ALPHA-1/content')->assertNotFound();
    }

    public function test_content_changes_bump_the_version_kiosks_poll(): void
    {
        $org = $this->org('alpha');
        $before = $this->getJson('/api/kiosk/ALPHA-1/version')->json('version');

        Sanctum::actingAs($this->user($org, 'content_editor'));
        $this->postJson('/api/admin/announcements', ['title_en' => 'New', 'is_published' => true])->assertCreated();

        $this->assertGreaterThan($before, $this->getJson('/api/kiosk/ALPHA-1/version')->json('version'));
    }

    public function test_kiosk_activity_is_logged_for_the_dashboard(): void
    {
        $org = $this->org('alpha');
        $this->postJson('/api/kiosk/ALPHA-1/activity', ['module' => 'services', 'item_id' => 1, 'item_title' => 'CAV'])->assertCreated();

        Sanctum::actingAs($this->user($org));
        $this->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('kpis.taps_period', 1)
            ->assertJsonPath('kpis.taps_today', 1)
            ->assertJsonPath('by_module.0.module', 'services')
            ->assertJsonPath('top_items.0.item_title', 'CAV');

        $this->getJson('/api/admin/dashboard?days=7&module=faqs')->assertOk()
            ->assertJsonPath('range_days', 7)
            ->assertJsonCount(7, 'series')
            ->assertJsonCount(0, 'top_items');
    }

    public function test_admin_cannot_see_or_edit_another_organizations_records(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $foreign = $this->as($b, fn () => Office::create(['name_en' => 'Beta office']));

        Sanctum::actingAs($this->user($a));

        $this->getJson('/api/admin/offices')->assertOk()->assertJsonCount(0);
        $this->getJson("/api/admin/offices/{$foreign->id}")->assertNotFound();
        $this->putJson("/api/admin/offices/{$foreign->id}", ['name_en' => 'Hijacked'])->assertNotFound();
        $this->deleteJson("/api/admin/offices/{$foreign->id}")->assertNotFound();
        $this->assertSame('Beta office', $foreign->fresh()->name_en);
    }

    public function test_service_cannot_reference_another_organizations_office(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $foreign = $this->as($b, fn () => Office::create(['name_en' => 'Beta office']));

        Sanctum::actingAs($this->user($a));
        $this->postJson('/api/admin/services', ['title_en' => 'X', 'office_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('office_id');
    }

    public function test_service_requirements_are_saved_as_lists(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        $this->postJson('/api/admin/services', [
            'title_en' => 'CAV', 'requirements_en' => ['Form 137', 'Valid ID'], 'steps_en' => ['Submit', 'Pay'], 'is_published' => true,
        ])->assertCreated();

        $this->getJson('/api/kiosk/ALPHA-1/content')->assertJsonPath('services.0.requirements_en', ['Form 137', 'Valid ID']);
    }

    public function test_service_online_link_must_be_a_web_address(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        foreach (['javascript:alert(1)', 'file:///c:/x', 'not a url'] as $bad) {
            $this->postJson('/api/admin/services', ['title_en' => 'CAV', 'online_url' => $bad])
                ->assertUnprocessable()->assertJsonValidationErrors('online_url');
        }

        $this->postJson('/api/admin/services', [
            'title_en' => 'CAV', 'online_url' => 'https://example.test/cav', 'online_label_en' => 'Track your CAV', 'is_published' => true,
        ])->assertCreated();

        $this->getJson('/api/kiosk/ALPHA-1/content')
            ->assertJsonPath('services.0.online_url', 'https://example.test/cav')
            ->assertJsonPath('services.0.online_label_en', 'Track your CAV');
    }

    public function test_admin_can_add_a_custom_section_with_pages_shown_on_the_kiosk(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        $id = $this->postJson('/api/admin/sections', ['label_en' => 'Downloadable Forms', 'label_fil' => 'Mga Form', 'icon' => 'file'])
            ->assertCreated()->json('id');
        $this->postJson('/api/admin/pages', ['title_en' => 'Leave Form', 'section_id' => $id, 'online_url' => 'https://example.test/leave', 'is_published' => true])->assertCreated();
        $this->postJson('/api/admin/pages', ['title_en' => 'About us page', 'is_published' => true])->assertCreated();

        $content = $this->getJson('/api/kiosk/ALPHA-1/content')->assertOk();
        $section = collect($content->json('modules'))->firstWhere('key', "custom:$id");
        $this->assertSame('Downloadable Forms', $section['label_en']);
        $this->assertSame('file', $section['icon']);
        $this->assertSame(['Leave Form'], array_column($content->json("custom:$id"), 'title_en'));
        // Built-in "About" only has pages that aren't in a custom section.
        $this->assertSame(['About us page'], array_column($content->json('pages'), 'title_en'));

        // Admin page list is split the same way.
        $this->getJson("/api/admin/pages?section_id=$id")->assertJsonCount(1)->assertJsonPath('0.title_en', 'Leave Form');
        $this->getJson('/api/admin/pages')->assertJsonCount(1)->assertJsonPath('0.title_en', 'About us page');

        // Hiding it in settings removes it from the kiosk.
        $settings = $this->getJson('/api/admin/settings')->json();
        $settings['settings']['modules'] = collect($settings['settings']['modules'])
            ->map(fn ($m) => $m['key'] === "custom:$id" ? [...$m, 'enabled' => false, 'label_en' => 'Forms'] : $m)->all();
        $settings['organization'] = collect($settings['organization'])->only(['name', 'primary_color', 'secondary_color'])->all();
        $this->putJson('/api/admin/settings', $settings)->assertOk();

        $this->assertNull(collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('modules'))->firstWhere('key', "custom:$id"));
        $this->assertSame('Forms', \App\Models\CustomSection::withoutGlobalScopes()->find($id)->label_en);
    }

    public function test_blank_display_order_is_accepted(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        // The admin form sends sort_order: null when the box is left empty.
        foreach (['pages' => 'title_en', 'services' => 'title_en', 'offices' => 'name_en'] as $endpoint => $field) {
            $id = $this->postJson("/api/admin/$endpoint", [$field => 'X', 'sort_order' => null])->assertCreated()->json('id');
            $this->putJson("/api/admin/$endpoint/$id", [$field => 'Y', 'sort_order' => null])->assertOk()->assertJsonPath('sort_order', 0);
        }
    }

    public function test_deleting_a_custom_section_moves_its_pages_to_about(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));
        $id = $this->postJson('/api/admin/sections', ['label_en' => 'Programs', 'icon' => 'award'])->json('id');
        $this->postJson('/api/admin/pages', ['title_en' => 'Brigada Eskwela', 'section_id' => $id, 'is_published' => true])->assertCreated();

        $this->deleteJson("/api/admin/sections/$id")->assertOk()->assertJsonPath('pages_moved', 1);

        $this->assertSame(['Brigada Eskwela'], array_column($this->getJson('/api/kiosk/ALPHA-1/content')->json('pages'), 'title_en'));
    }

    public function test_custom_sections_are_isolated_and_admin_only(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $foreign = $this->as($b, fn () => \App\Models\CustomSection::create(['label_en' => 'Beta forms', 'icon' => 'file']));

        Sanctum::actingAs($this->user($a));
        $this->deleteJson("/api/admin/sections/{$foreign->id}")->assertNotFound();
        $this->postJson('/api/admin/pages', ['title_en' => 'X', 'section_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('section_id');
        $this->assertNull(collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('modules'))->firstWhere('key', "custom:{$foreign->id}"));

        Sanctum::actingAs($this->user($a, 'content_editor'));
        $this->postJson('/api/admin/sections', ['label_en' => 'Nope', 'icon' => 'file'])->assertForbidden();
    }

    public function test_content_editors_cannot_change_settings_kiosks_or_users(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org, 'content_editor'));

        $this->getJson('/api/admin/settings')->assertForbidden();
        $this->getJson('/api/admin/kiosks')->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/announcements')->assertOk();
    }

    public function test_admin_can_rename_and_toggle_sections(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));
        $settings = $this->getJson('/api/admin/settings')->assertOk()->json();

        $settings['settings']['modules'] = collect($settings['settings']['modules'])->map(fn ($m) => match ($m['key']) {
            'events' => [...$m, 'label_en' => 'Program Schedule'],
            'services' => [...$m, 'enabled' => false],
            default => $m,
        })->all();
        $settings['organization'] = collect($settings['organization'])->only(['name', 'primary_color', 'secondary_color'])->all();

        $this->putJson('/api/admin/settings', $settings)->assertOk();

        $modules = collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('modules'));
        $this->assertSame('Program Schedule', $modules->firstWhere('key', 'events')['label_en']);
        $this->assertNull($modules->firstWhere('key', 'services'));
    }

    public function test_login_returns_token_and_rejects_bad_password(): void
    {
        $org = $this->org('alpha');
        $user = $this->user($org);

        $this->postJson('/api/admin/login', ['email' => $user->email, 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson('/api/admin/login', ['email' => $user->email, 'password' => 'secret-password'])
            ->assertOk()->assertJsonStructure(['token', 'user' => ['organization', 'modules']]);
    }

    public function test_kiosk_playlist_only_includes_published_videos_within_their_schedule(): void
    {
        $org = $this->org('alpha');
        $this->as($org, function () {
            \App\Models\Video::create(['title_en' => 'Playing', 'video_path' => 'uploads/1/a.mp4', 'is_published' => true]);
            \App\Models\Video::create(['title_en' => 'Hidden', 'video_path' => 'uploads/1/b.mp4', 'is_published' => false]);
            \App\Models\Video::create(['title_en' => 'Later', 'video_path' => 'uploads/1/c.mp4', 'is_published' => true, 'starts_at' => now()->addWeek()]);
            \App\Models\Video::create(['title_en' => 'Over', 'video_path' => 'uploads/1/d.mp4', 'is_published' => true, 'ends_at' => now()->subDay()]);
        });

        $this->as($org, fn () => \App\Models\Video::create(['title_en' => 'Soon', 'video_path' => 'uploads/1/e.mp4', 'is_published' => true, 'starts_at' => now()->addHour()]));

        $videos = $this->getJson('/api/kiosk/ALPHA-1/content')->assertOk()->json('videos');

        // "Soon" (starts within a day) is sent with its start time so the kiosk can switch it on;
        // drafts, ended videos, and ones starting next week are not sent.
        $this->assertSame(['Playing', 'Soon'], array_column($videos, 'title_en'));
        $this->assertNotNull($videos[1]['starts_at']);
        $this->assertStringEndsWith('/storage/uploads/1/a.mp4', $videos[0]['video_url']);
        $this->assertArrayNotHasKey('video_path', $videos[0]);
    }

    public function test_video_records_require_an_uploaded_mp4_or_webm_path(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org, 'content_editor'));

        $this->postJson('/api/admin/videos', ['title_en' => 'X', 'video_path' => 'https://evil.test/x.mp4'])
            ->assertUnprocessable()->assertJsonValidationErrors('video_path');
        $this->postJson('/api/admin/videos', ['title_en' => 'X', 'video_path' => 'uploads/1/x.exe'])
            ->assertUnprocessable()->assertJsonValidationErrors('video_path');
        $this->postJson('/api/admin/videos', ['title_en' => 'HRDD 2026', 'video_path' => 'uploads/1/x.mp4'])
            ->assertCreated();
    }

    public function test_video_upload_rejects_non_video_files(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        $this->post('/api/admin/uploads/video', ['file' => \Illuminate\Http\UploadedFile::fake()->image('x.png')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
    }

    public function test_uploads_reject_non_images(): void
    {
        $org = $this->org('alpha');
        Sanctum::actingAs($this->user($org));

        $this->post('/api/admin/uploads', ['file' => \Illuminate\Http\UploadedFile::fake()->create('x.php', 1, 'text/x-php')], ['Accept' => 'application/json'])
            ->assertUnprocessable();
    }

    public function test_admin_can_move_videos_to_the_second_screen(): void
    {
        $org = $this->org('alpha');
        $kiosk = Kiosk::withoutGlobalScopes()->where('kiosk_code', 'ALPHA-1')->first();
        $this->getJson('/api/kiosk/ALPHA-1/content')->assertJsonPath('kiosk.video_placement', 'kiosk');
        $before = $this->getJson('/api/kiosk/ALPHA-1/version')->json('version');

        Sanctum::actingAs($this->user($org));
        $this->putJson("/api/admin/kiosks/{$kiosk->id}", ['name' => 'Lobby', 'kiosk_code' => 'ALPHA-1', 'status' => 'active', 'video_placement' => 'nowhere'])
            ->assertUnprocessable()->assertJsonValidationErrors('video_placement');
        $this->putJson("/api/admin/kiosks/{$kiosk->id}", ['name' => 'Lobby', 'kiosk_code' => 'ALPHA-1', 'status' => 'active', 'video_placement' => 'display'])
            ->assertOk();

        // Both screens pick up the change on their next version poll.
        $this->assertGreaterThan($before, $this->getJson('/api/kiosk/ALPHA-1/version')->json('version'));
        $this->getJson('/api/kiosk/ALPHA-1/content?screen=display')->assertJsonPath('kiosk.video_placement', 'display');
    }

    public function test_most_requested_lists_the_items_visitors_open_most(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        [$cav, $coe] = $this->as($a, fn () => [
            Service::create(['title_en' => 'CAV', 'is_published' => true]),
            Service::create(['title_en' => 'COE', 'is_published' => true]),
        ]);

        foreach ([$cav, $cav, $cav, $coe] as $s) {
            $this->postJson('/api/kiosk/ALPHA-1/activity', ['module' => 'services', 'item_id' => $s->id])->assertCreated();
        }
        // Another organization's taps and plain section opens don't count.
        $this->postJson('/api/kiosk/BETA-1/activity', ['module' => 'services', 'item_id' => $coe->id])->assertCreated();
        $this->postJson('/api/kiosk/ALPHA-1/activity', ['module' => 'faqs'])->assertCreated();

        $popular = $this->getJson('/api/kiosk/ALPHA-1/content')->assertOk()->json('popular');
        $this->assertSame([[$cav->id, 3], [$coe->id, 1]], array_map(fn ($p) => [$p['item_id'], $p['views']], $popular));
    }

    public function test_second_screen_does_not_mark_the_touchscreen_as_online(): void
    {
        $this->org('alpha');

        $this->getJson('/api/kiosk/ALPHA-1/version?screen=display')->assertOk();
        $this->assertNull(Kiosk::withoutGlobalScopes()->where('kiosk_code', 'ALPHA-1')->value('last_seen_at'));

        $this->getJson('/api/kiosk/ALPHA-1/version')->assertOk();
        $this->assertNotNull(Kiosk::withoutGlobalScopes()->where('kiosk_code', 'ALPHA-1')->value('last_seen_at'));
    }

    public function test_org_chart_shows_published_units_with_their_officials(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $this->as($a, function () {
            $ord = OrgUnit::create(['name_en' => 'Office of the Regional Director', 'is_published' => true]);
            OrgOfficial::create(['org_unit_id' => $ord->id, 'name' => 'Juan D. Cruz', 'position_en' => 'Regional Director', 'is_published' => true]);
            OrgOfficial::create(['org_unit_id' => $ord->id, 'name' => 'Former Director', 'is_published' => false]);
            $div = OrgUnit::create(['parent_id' => $ord->id, 'name_en' => 'Finance Division', 'group_en' => 'Functional divisions', 'is_published' => true]);
            // A hidden division takes its sections with it.
            $hidden = OrgUnit::create(['parent_id' => $ord->id, 'name_en' => 'Old Division', 'is_published' => false]);
            OrgUnit::create(['parent_id' => $hidden->id, 'name_en' => 'Old Section', 'is_published' => true]);
            OrgUnit::create(['parent_id' => $div->id, 'name_en' => 'Budget Section', 'is_published' => true]);
        });
        $this->as($b, fn () => OrgUnit::create(['name_en' => 'Beta HQ', 'is_published' => true]));

        $chart = collect($this->getJson('/api/kiosk/ALPHA-1/content')->assertOk()->json('orgchart'));

        $this->assertSame(['Office of the Regional Director', 'Finance Division', 'Budget Section'], $chart->pluck('name_en')->all());
        $this->assertSame(['Juan D. Cruz'], collect($chart[0]['officials'])->pluck('name')->all());
        $this->assertStringContainsString('Regional Director', $chart[0]['people']);
        $this->assertSame('Functional divisions', $chart[1]['group_en']);
    }

    public function test_admin_can_replace_an_officer_and_kiosks_pick_it_up(): void
    {
        $org = $this->org('alpha');
        $unit = $this->as($org, fn () => OrgUnit::create(['name_en' => 'Finance Division', 'is_published' => true]));
        Sanctum::actingAs($this->user($org, 'content_editor'));

        $id = $this->postJson('/api/admin/org-officials', ['name' => 'Old Chief', 'position_en' => 'Chief', 'org_unit_id' => $unit->id, 'is_published' => true])
            ->assertCreated()->json('id');
        $before = $this->getJson('/api/kiosk/ALPHA-1/version')->json('version');

        $this->putJson("/api/admin/org-officials/$id", ['name' => 'New Chief', 'position_en' => 'Chief', 'org_unit_id' => $unit->id, 'is_published' => true])
            ->assertOk();

        $this->assertGreaterThan($before, $this->getJson('/api/kiosk/ALPHA-1/version')->json('version'));
        $this->getJson('/api/kiosk/ALPHA-1/content')->assertJsonPath('orgchart.0.officials.0.name', 'New Chief');
    }

    public function test_org_units_cannot_loop_or_point_at_another_organization(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        [$top, $child] = $this->as($a, function () {
            $top = OrgUnit::create(['name_en' => 'Top', 'is_published' => true]);

            return [$top, OrgUnit::create(['name_en' => 'Child', 'parent_id' => $top->id, 'is_published' => true])];
        });
        $foreign = $this->as($b, fn () => OrgUnit::create(['name_en' => 'Beta HQ', 'is_published' => true]));
        Sanctum::actingAs($this->user($a));

        $this->putJson("/api/admin/org-units/{$top->id}", ['name_en' => 'Top', 'parent_id' => $child->id])
            ->assertUnprocessable()->assertJsonValidationErrors('parent_id');
        $this->postJson('/api/admin/org-units', ['name_en' => 'Sneaky', 'parent_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('parent_id');
        $this->postJson('/api/admin/org-officials', ['name' => 'X', 'org_unit_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('org_unit_id');
    }

    public function test_renaming_a_chart_row_updates_every_unit_in_it_and_only_this_organizations(): void
    {
        $a = $this->org('alpha');
        $b = $this->org('beta');
        $this->as($a, function () {
            OrgUnit::create(['name_en' => 'Legal', 'group_en' => 'Staff units', 'is_published' => true]);
            OrgUnit::create(['name_en' => 'ICT', 'group_en' => 'Staff units', 'is_published' => true]);
            OrgUnit::create(['name_en' => 'Finance', 'group_en' => 'Functional divisions', 'is_published' => true]);
        });
        $this->as($b, fn () => OrgUnit::create(['name_en' => 'Beta Legal', 'group_en' => 'Staff units', 'is_published' => true]));
        Sanctum::actingAs($this->user($a, 'content_editor'));

        $this->postJson('/api/admin/org-units/rename-row', ['from' => 'Staff units', 'group_en' => 'Support units', 'group_fil' => 'Mga yunit'])
            ->assertOk()->assertJsonPath('updated', 2);

        $groups = collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('orgchart'))->pluck('group_en', 'name_en');
        $this->assertSame(['Legal' => 'Support units', 'ICT' => 'Support units', 'Finance' => 'Functional divisions'], $groups->all());
        $this->assertSame('Staff units', collect($this->getJson('/api/kiosk/BETA-1/content')->json('orgchart'))->first()['group_en']);
    }

    public function test_a_chart_row_can_branch_to_the_side_and_new_units_join_its_placement(): void
    {
        $a = $this->org('alpha');
        $this->as($a, function () {
            OrgUnit::create(['name_en' => 'Legal', 'group_en' => 'Unit heads', 'is_published' => true]);
            OrgUnit::create(['name_en' => 'Finance', 'group_en' => 'Functional divisions', 'is_published' => true]);
        });
        Sanctum::actingAs($this->user($a, 'content_editor'));

        $this->postJson('/api/admin/org-units/rename-row', ['from' => 'Unit heads', 'group_en' => 'Unit heads', 'group_layout' => 'side'])
            ->assertOk()->assertJsonPath('updated', 1);
        $this->postJson('/api/admin/org-units/rename-row', ['from' => 'Unit heads', 'group_en' => 'Unit heads', 'group_layout' => 'diagonal'])
            ->assertUnprocessable();

        // A unit added to the row later takes the row's placement without being told.
        $this->postJson('/api/admin/org-units', ['name_en' => 'ICT', 'group_en' => 'Unit heads', 'is_published' => true])->assertCreated();

        $layouts = collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('orgchart'))->pluck('group_layout', 'name_en');
        $this->assertSame(['Legal' => 'side', 'Finance' => 'row', 'ICT' => 'side'], $layouts->all());
    }

    public function test_new_sections_units_and_sdos_get_their_posts_as_vacancies(): void
    {
        $a = $this->org('alpha');
        $sdo = $this->as($a, fn () => OrgUnit::create(['name_en' => 'Schools Division Offices', 'is_published' => true]));
        $root = $this->as($a, fn () => OrgUnit::create(['name_en' => 'Office of the Director', 'is_published' => true]));
        Sanctum::actingAs($this->user($a, 'content_editor'));

        $id = fn (string $name, int $parent) => $this->postJson('/api/admin/org-units', ['name_en' => $name, 'parent_id' => $parent, 'is_published' => true])->assertCreated()->json('id');
        $calapan = $id('SDO Calapan City', $sdo->id);
        $cash = $id('Cash Section', $root->id);
        $legal = $id('Legal Unit', $root->id);
        $id('Somewhere Else', $root->id); // no known post: nothing added

        $posts = collect($this->getJson('/api/admin/org-officials')->assertOk()->json())
            ->groupBy('org_unit_id')->map(fn ($p) => $p->pluck('position_en')->all());
        $this->assertSame(['Schools Division Superintendent', 'Assistant Schools Division Superintendent'], $posts[$calapan]);
        $this->assertSame(['Section Head'], $posts[$cash]);
        $this->assertSame(['Unit Head'], $posts[$legal]);
        $this->assertCount(3, $posts);
        $this->assertNull($this->getJson('/api/admin/org-officials')->json('0.name'));

        // Filling the post later is an ordinary edit.
        $first = $this->getJson('/api/admin/org-officials')->json('0.id');
        $this->putJson("/api/admin/org-officials/$first", ['name' => 'Juan D. Cruz', 'org_unit_id' => $calapan, 'position_en' => 'Schools Division Superintendent', 'is_published' => true])->assertOk();
        $this->assertSame('Juan D. Cruz', collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('orgchart'))->firstWhere('id', $calapan)['officials'][0]['name']);
    }

    public function test_new_units_and_people_go_last_and_a_unit_cannot_copy_its_parent(): void
    {
        $a = $this->org('alpha');
        $root = $this->as($a, fn () => OrgUnit::create(['name_en' => 'Schools Division Offices', 'is_published' => true]));
        $this->as($a, fn () => OrgUnit::create(['name_en' => 'SDO Romblon', 'parent_id' => $root->id, 'sort_order' => 7, 'is_published' => true]));
        Sanctum::actingAs($this->user($a, 'content_editor'));

        $palawan = $this->postJson('/api/admin/org-units', ['name_en' => 'SDO Palawan', 'parent_id' => $root->id, 'is_published' => true])
            ->assertCreated()->assertJsonPath('sort_order', 8)->json('id');

        $this->postJson('/api/admin/org-units', ['name_en' => 'sdo palawan ', 'parent_id' => $palawan, 'is_published' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('name_en');

        // SDS and ASDS were added as 1 and 2; a third person goes after them.
        $this->postJson('/api/admin/org-officials', ['name' => 'Juan D. Cruz', 'org_unit_id' => $palawan, 'position_en' => 'Chief, CID', 'is_published' => true])
            ->assertCreated()->assertJsonPath('sort_order', 3);
    }

    public function test_staff_posts_are_marked_and_reach_the_kiosk(): void
    {
        $a = $this->org('alpha');
        $ict = $this->as($a, fn () => OrgUnit::create(['name_en' => 'ICT Unit', 'is_published' => true]));
        Sanctum::actingAs($this->user($a, 'content_editor'));

        $this->postJson('/api/admin/org-officials', ['name' => 'Anthony R. Taroy', 'org_unit_id' => $ict->id, 'position_en' => 'Unit Head', 'is_published' => true])->assertCreated()->assertJsonPath('is_staff', false);
        $this->postJson('/api/admin/org-officials', ['org_unit_id' => $ict->id, 'position_en' => 'Computer Programmer II', 'is_staff' => true, 'is_published' => true])->assertCreated();

        $people = collect($this->getJson('/api/kiosk/ALPHA-1/content')->json('orgchart'))->firstWhere('id', $ict->id)['officials'];
        $this->assertSame([false, true], array_column($people, 'is_staff'));
        $this->assertSame([null, 2], [$people[1]['name'], $people[1]['sort_order']]);
    }
}
