<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class Organization extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name', 'short_name', 'slug', 'tagline', 'logo_path', 'primary_color', 'secondary_color',
        'address', 'contact_phone', 'contact_email', 'website', 'status',
    ];

    protected $appends = ['logo_url'];

    public function getLogoUrlAttribute(): ?string
    {
        return $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null;
    }

    public function settings(): HasOne { return $this->hasOne(OrganizationSetting::class, 'tenant_id'); }
    public function users(): HasMany { return $this->hasMany(User::class, 'tenant_id'); }
    public function kiosks(): HasMany { return $this->hasMany(Kiosk::class, 'tenant_id'); }

    /** Tell every kiosk of this organization that content changed. */
    public function bumpContentVersion(): void
    {
        static::whereKey($this->id)->increment('content_version');
    }
}
