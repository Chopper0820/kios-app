<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Video;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class VideoController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Video::class; }

    protected function with(): array { return ['office:id,name_en,acronym']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return ['office_id' => ['nullable', 'integer', $this->tenantExists('offices')]]
            + $this->bilingual('title')
            + $this->bilingual('caption', 'string|max:255', false)
            + ['video_path' => ['required', 'string', 'max:255', 'regex:#^uploads/[A-Za-z0-9/_\-.]+\.(mp4|webm)$#']]
            + $this->image()
            + [
                'starts_at' => 'nullable|date',
                'ends_at' => 'nullable|date|after_or_equal:starts_at',
            ]
            + $this->publishing();
    }
}
