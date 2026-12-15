<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\HasImageUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A person (or vacant post) on the organizational chart. Non-staff are the unit's head(s); staff show in a smaller list. */
class OrgOfficial extends Model
{
    use BelongsToTenant, HasImageUrl;

    protected $fillable = [
        'org_unit_id', 'name', 'position_en', 'position_fil', 'is_staff', 'image_path', 'sort_order', 'is_published',
    ];
    protected $casts = ['is_published' => 'boolean', 'is_staff' => 'boolean', 'org_unit_id' => 'integer'];
    protected $attributes = ['is_staff' => false];

    public function unit(): BelongsTo { return $this->belongsTo(OrgUnit::class, 'org_unit_id'); }
}
