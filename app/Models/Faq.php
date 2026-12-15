<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Faq extends Model
{
    use BelongsToTenant;

    protected $fillable = ['category_id', 'question_en', 'question_fil', 'answer_en', 'answer_fil', 'sort_order', 'is_published'];
    protected $casts = ['is_published' => 'boolean'];

    public function category(): BelongsTo { return $this->belongsTo(Category::class); }
}
