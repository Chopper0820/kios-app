<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    use BelongsToTenant;

    protected $fillable = ['name_en', 'name_fil', 'sort_order', 'is_active'];
    protected $casts = ['is_active' => 'boolean'];
}
