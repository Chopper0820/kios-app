<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\HasImageUrl;
use Illuminate\Database\Eloquent\Model;

class Announcement extends Model
{
    use BelongsToTenant, HasImageUrl;

    protected $fillable = ['created_by', 'title_en', 'title_fil', 'body_en', 'body_fil', 'image_path', 'starts_at', 'ends_at', 'is_pinned', 'is_published'];
    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_pinned' => 'boolean', 'is_published' => 'boolean'];
}
