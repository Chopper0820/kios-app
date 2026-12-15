<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** An office, division or section on the organizational chart. Top-level units (no parent) form the leadership row. */
class OrgUnit extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'parent_id', 'name_en', 'name_fil', 'acronym', 'group_en', 'group_fil', 'group_layout', 'sort_order', 'is_published',
    ];
    public const LAYOUTS = ['row', 'side'];

    protected $casts = ['is_published' => 'boolean', 'parent_id' => 'integer'];
    protected $attributes = ['group_layout' => 'row'];

    public function parent(): BelongsTo { return $this->belongsTo(self::class, 'parent_id'); }

    public function officials(): HasMany { return $this->hasMany(OrgOfficial::class)->orderBy('sort_order')->orderBy('id'); }
}
