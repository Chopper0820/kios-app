<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Service extends Model
{
    use BelongsToTenant;

    protected $fillable = [
        'office_id', 'title_en', 'title_fil', 'description_en', 'description_fil',
        'who_may_avail_en', 'who_may_avail_fil', 'requirements_en', 'requirements_fil',
        'steps_en', 'steps_fil', 'fee_en', 'fee_fil', 'processing_time_en', 'processing_time_fil',
        'online_url', 'online_label_en', 'online_label_fil',
        'sort_order', 'is_published',
    ];
    protected $casts = [
        'requirements_en' => 'array', 'requirements_fil' => 'array',
        'steps_en' => 'array', 'steps_fil' => 'array', 'is_published' => 'boolean',
    ];

    public function office(): BelongsTo { return $this->belongsTo(Office::class); }
}
