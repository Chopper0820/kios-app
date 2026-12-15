<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CustomSection;
use App\Support\Modules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json($this->payload());
    }

    public function update(Request $request): JsonResponse
    {
        $color = ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'];

        $data = $request->validate([
            'organization.name' => 'required|string|max:255',
            'organization.short_name' => 'nullable|string|max:60',
            'organization.tagline' => 'nullable|string|max:255',
            'organization.logo_path' => ['nullable', 'string', 'max:255', 'regex:#^uploads/[A-Za-z0-9/_\-.]+$#'],
            'organization.primary_color' => $color,
            'organization.secondary_color' => $color,
            'organization.address' => 'nullable|string|max:255',
            'organization.contact_phone' => 'nullable|string|max:80',
            'organization.contact_email' => 'nullable|email|max:255',
            'organization.website' => 'nullable|url|max:255',

            'settings.default_language' => 'required|in:en,fil',
            'settings.idle_timeout_seconds' => 'required|integer|min:20|max:900',
            'settings.welcome_en' => 'nullable|string|max:255',
            'settings.welcome_fil' => 'nullable|string|max:255',
            'settings.modules' => 'required|array',
            'settings.modules.*.key' => ['required', 'string', fn ($attr, $value, $fail) => Modules::isValidKey((string) $value) || $fail('Unknown section.')],
            'settings.modules.*.enabled' => 'required|boolean',
            'settings.modules.*.label_en' => 'nullable|string|max:60',
            'settings.modules.*.label_fil' => 'nullable|string|max:60',
        ]);

        $tenant = app('currentTenant');

        DB::transaction(function () use ($tenant, $data) {
            $tenant->update($data['organization']);
            // Custom sections keep their names on their own record; save renames there.
            foreach ($data['settings']['modules'] as $row) {
                if (preg_match(Modules::CUSTOM_PATTERN, $row['key']) && trim($row['label_en'] ?? '') !== '') {
                    CustomSection::whereKey((int) substr($row['key'], 7))->update([
                        'label_en' => trim($row['label_en']),
                        'label_fil' => trim($row['label_fil'] ?? '') ?: null,
                    ]);
                }
            }

            $tenant->settings()->updateOrCreate([], [
                ...$data['settings'],
                'modules' => Modules::forTenant($tenant->id, $data['settings']['modules']),
                'enabled_languages' => ['en', 'fil'],
            ]);
            $tenant->bumpContentVersion();
            AuditLog::record('settings.updated', $tenant);
        });

        return response()->json($this->payload());
    }

    private function payload(): array
    {
        $tenant = app('currentTenant')->fresh('settings');
        $settings = $tenant->settings;

        return [
            'organization' => $tenant,
            'settings' => [
                'default_language' => $settings?->default_language ?? 'en',
                'idle_timeout_seconds' => $settings?->idle_timeout_seconds ?? 90,
                'welcome_en' => $settings?->welcome_en,
                'welcome_fil' => $settings?->welcome_fil,
                'modules' => Modules::forTenant($tenant->id, $settings?->modules ?? []),
                'icons' => CustomSection::ICONS,
            ],
        ];
    }
}
