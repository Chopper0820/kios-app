<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Kiosk;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class KioskController extends ResourceController
{
    protected function model(): string { return Kiosk::class; }

    protected function orderBy(): array { return ['name' => 'asc']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return [
            'kiosk_code' => [
                'required', 'string', 'max:80', 'regex:/^[A-Za-z0-9\-_]+$/',
                Rule::unique('kiosks', 'kiosk_code')->ignore($record?->id),
            ],
            'name' => 'required|string|max:255',
            'location' => 'nullable|string|max:255',
            'video_placement' => ['required', Rule::in(Kiosk::VIDEO_PLACEMENTS)],
            'status' => 'required|in:active,inactive',
        ];
    }
}
