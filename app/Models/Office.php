<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Office extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'name_en', 'name_fil', 'acronym', 'description_en', 'description_fil', 'location',
        'contact_person', 'phone', 'email', 'office_hours', 'sort_order', 'is_published',
    ];
    protected $casts = ['is_published' => 'boolean'];

    public function services(): HasMany { return $this->hasMany(Service::class); }
}
