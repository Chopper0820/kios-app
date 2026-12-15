<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\HasImageUrl;
use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    use BelongsToTenant, HasImageUrl;

    protected $fillable = ['title_en', 'title_fil', 'description_en', 'description_fil', 'venue', 'starts_at', 'ends_at', 'image_path', 'is_published', 'source', 'external_uid'];
    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_published' => 'boolean'];
}
