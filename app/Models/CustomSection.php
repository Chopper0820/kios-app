<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomSection extends Model
{
    use BelongsToTenant;

    /** Icons an admin can pick for a custom section (must exist in Icon.jsx). */
    public const ICONS = ['info', 'file', 'book', 'award', 'download', 'clipboard', 'building', 'calendar', 'megaphone', 'question', 'users', 'chart', 'play', 'pin', 'heart', 'tag'];

    protected $fillable = ['label_en', 'label_fil', 'description_en', 'description_fil', 'icon'];

    public function moduleKey(): string
    {
        return 'custom:'.$this->id;
    }

    public function pages(): HasMany
    {
        return $this->hasMany(Page::class, 'section_id');
    }
}
