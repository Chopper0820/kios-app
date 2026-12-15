<?php

namespace App\Support;

use App\Models\CustomSection;

/**
 * The kiosk sections an organization can switch on/off, rename and reorder.
 * Built-in sections are fixed types; custom sections ("custom:{id}") are created by
 * the organization and hold pages.
 */
class Modules
{
    public const DEFAULTS = [
        ['key' => 'announcements', 'enabled' => true, 'label_en' => 'Announcements', 'label_fil' => 'Mga Anunsyo', 'icon' => 'megaphone'],
        ['key' => 'services', 'enabled' => true, 'label_en' => 'Services', 'label_fil' => 'Mga Serbisyo', 'icon' => 'clipboard'],
        ['key' => 'offices', 'enabled' => true, 'label_en' => 'Offices & Directory', 'label_fil' => 'Mga Tanggapan', 'icon' => 'building'],
        ['key' => 'events', 'enabled' => true, 'label_en' => 'Events', 'label_fil' => 'Mga Kaganapan', 'icon' => 'calendar'],
        ['key' => 'faqs', 'enabled' => true, 'label_en' => 'FAQs', 'label_fil' => 'Mga Madalas Itanong', 'icon' => 'question'],
        ['key' => 'pages', 'enabled' => true, 'label_en' => 'About Us', 'label_fil' => 'Tungkol sa Amin', 'icon' => 'info'],
        ['key' => 'orgchart', 'enabled' => true, 'label_en' => 'Organizational Structure', 'label_fil' => 'Istruktura ng Organisasyon', 'icon' => 'orgchart'],
    ];

    public const CUSTOM_PATTERN = '/^custom:\d+$/';

    /** Built-in keys only. */
    public static function keys(): array
    {
        return array_column(self::DEFAULTS, 'key');
    }

    public static function isValidKey(string $key): bool
    {
        return in_array($key, self::keys(), true) || preg_match(self::CUSTOM_PATTERN, $key);
    }

    /** Resolved module list for an organization: built-ins + its custom sections. */
    public static function forTenant(int $tenantId, array $saved): array
    {
        $custom = CustomSection::withoutGlobalScopes()->where('tenant_id', $tenantId)->orderBy('id')->get()
            ->map(fn (CustomSection $s) => [
                'key' => $s->moduleKey(), 'enabled' => true, 'custom' => true,
                'label_en' => $s->label_en, 'label_fil' => $s->label_fil ?: $s->label_en, 'icon' => $s->icon,
                'description_en' => $s->description_en, 'description_fil' => $s->description_fil,
            ])->all();

        return self::merge($saved, $custom);
    }

    /**
     * Overlay saved settings (order, on/off, labels) onto the available sections.
     * Custom-section labels come from the section record itself; unknown keys are dropped.
     */
    public static function merge(array $saved, array $custom = []): array
    {
        $available = collect([...self::DEFAULTS, ...$custom])->keyBy('key');
        $result = [];

        foreach ($saved as $row) {
            $key = $row['key'] ?? null;
            if (! $key || ! $available->has($key) || isset($result[$key])) {
                continue;
            }
            $base = $available[$key];
            $isCustom = ! empty($base['custom']);
            $result[$key] = [
                ...$base,
                'enabled' => (bool) ($row['enabled'] ?? $base['enabled']),
                'label_en' => $isCustom ? $base['label_en'] : (trim($row['label_en'] ?? '') ?: $base['label_en']),
                'label_fil' => $isCustom ? $base['label_fil'] : (trim($row['label_fil'] ?? '') ?: $base['label_fil']),
            ];
        }

        foreach ($available as $key => $base) {
            $result[$key] ??= $base;
        }

        return array_values($result);
    }
}
