<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Announcement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AnnouncementController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Announcement::class; }

    protected function orderBy(): array { return ['is_pinned' => 'desc', 'created_at' => 'desc']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return $this->bilingual('title')
            + $this->bilingual('body', 'string|max:10000', false)
            + $this->image()
            + [
                'starts_at' => 'nullable|date',
                'ends_at' => 'nullable|date|after_or_equal:starts_at',
                'is_pinned' => 'boolean',
                'is_published' => 'boolean',
            ];
    }

    protected function prepare(array $data, Request $request, ?Model $record): array
    {
        if (! $record) {
            $data['created_by'] = $request->user()->id;
        }

        return $data;
    }
}
