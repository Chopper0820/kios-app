<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\HasImageUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class Video extends Model
{
    use BelongsToTenant, HasImageUrl;

    protected $fillable = [
        'office_id', 'title_en', 'title_fil', 'caption_en', 'caption_fil', 'video_path', 'image_path',
        'starts_at', 'ends_at', 'sort_order', 'is_published',
    ];
    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_published' => 'boolean'];
    protected $appends = ['video_url'];

    public function getVideoUrlAttribute(): ?string
    {
        return $this->video_path ? Storage::disk('public')->url($this->video_path) : null;
    }

    public function office(): BelongsTo { return $this->belongsTo(Office::class); }
}
