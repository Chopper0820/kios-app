<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Models\Concerns\HasImageUrl;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Page extends Model
{
    use BelongsToTenant, HasImageUrl;

    protected $fillable = [
        'category_id', 'section_id', 'title_en', 'title_fil', 'content_en', 'content_fil', 'image_path',
        'online_url', 'online_label_en', 'online_label_fil', 'sort_order', 'is_published',
    ];
    protected $casts = ['is_published' => 'boolean'];

    public function category(): BelongsTo { return $this->belongsTo(Category::class); }
}
