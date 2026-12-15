<?php

namespace App\Models;

use App\Support\Modules;
use Illuminate\Database\Eloquent\Model;

class OrganizationSetting extends Model
{
    protected $fillable = [
        'tenant_id', 'default_language', 'enabled_languages', 'idle_timeout_seconds',
        'welcome_en', 'welcome_fil', 'modules',
        'calendar_ics_url', 'calendar_synced_at', 'calendar_event_count', 'calendar_sync_error',
    ];

    protected $casts = ['enabled_languages' => 'array', 'modules' => 'array', 'calendar_synced_at' => 'datetime'];

    /** Built-in + custom sections with saved order/visibility/labels applied. */
    public function resolvedModules(): array
    {
        return Modules::forTenant($this->tenant_id, $this->modules ?? []);
    }
}
