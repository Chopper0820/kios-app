<?php

namespace Tests\Feature;

use App\Models\Kiosk;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    private function org(): Organization
    {
        $org = Organization::create(['name' => 'Alpha Office', 'slug' => 'alpha', 'status' => 'active']);
        app()->instance('currentTenant', $org);
        Kiosk::create(['kiosk_code' => 'ALPHA-1', 'name' => 'Lobby', 'status' => 'active']);
        app()->forgetInstance('currentTenant');

        return $org;
    }

    public function test_calendar_address_cannot_point_at_the_server_or_office_network(): void
    {
        $org = $this->org();
        Sanctum::actingAs(User::factory()->create(['tenant_id' => $org->id, 'role' => 'content_editor']));
        Http::fake(); // nothing may actually be fetched

        foreach ([
            'https://localhost/admin',
            'https://127.0.0.1/calendar.ics',
            'https://192.168.1.10/calendar.ics',
            'https://10.0.0.5/calendar.ics',
            'https://169.254.169.254/latest/meta-data/',
            'https://[::1]/calendar.ics',
            'http://calendar.google.com/calendar/ical/x/public/basic.ics', // plain http
            'file:///etc/passwd',
        ] as $url) {
            $this->putJson('/api/admin/calendar', ['calendar_ics_url' => $url])
                ->assertStatus(422)->assertJsonValidationErrors('calendar_ics_url');
        }
        Http::assertNothingSent();
    }

    public function test_responses_carry_browser_security_headers(): void
    {
        $this->org();

        $this->getJson('/api/kiosk/ALPHA-1/version')
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    }

    public function test_admin_sign_in_expires(): void
    {
        $org = $this->org();
        $user = User::factory()->create(['tenant_id' => $org->id, 'role' => 'org_admin']);
        $token = $user->createToken('admin-panel')->plainTextToken;

        $this->withToken($token)->getJson('/api/admin/me')->assertOk();

        $this->travel(config('sanctum.expiration') + 1)->minutes();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/admin/me')->assertUnauthorized();
    }

    public function test_search_style_injection_text_is_stored_as_plain_text(): void
    {
        $org = $this->org();
        Sanctum::actingAs(User::factory()->create(['tenant_id' => $org->id, 'role' => 'content_editor']));
        $payload = "x' OR 1=1; DROP TABLE faqs; -- <script>alert(1)</script>";

        $id = $this->postJson('/api/admin/faqs', ['question_en' => $payload, 'answer_en' => 'a', 'is_published' => true])
            ->assertCreated()->json('id');

        $this->getJson("/api/admin/faqs/{$id}")->assertOk()->assertJsonPath('question_en', $payload);
        $this->assertDatabaseCount('faqs', 1);
    }
}
