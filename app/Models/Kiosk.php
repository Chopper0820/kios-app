<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Kiosk extends Model
{
    use BelongsToTenant;

    /** Where the home-screen video playlist plays: the touchscreen, the second screen, or both. */
    public const VIDEO_PLACEMENTS = ['kiosk', 'display', 'both'];

    protected $fillable = ['kiosk_code', 'name', 'location', 'video_placement', 'status', 'last_seen_at'];
    protected $attributes = ['video_placement' => 'kiosk'];
    protected $casts = ['last_seen_at' => 'datetime'];
}
