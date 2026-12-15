<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Event;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Event::class; }

    protected function orderBy(): array { return ['starts_at' => 'desc']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return $this->bilingual('title')
            + $this->bilingual('description', 'string|max:10000', false)
            + $this->image()
            + [
                'venue' => 'nullable|string|max:255',
                'starts_at' => 'required|date',
                'ends_at' => 'nullable|date|after_or_equal:starts_at',
                'is_published' => 'boolean',
            ];
    }

    /** Events copied from Google Calendar are changed there; edits here would be overwritten on the next sync. */
    public function update(Request $request, string $id): JsonResponse
    {
        return $this->fromGoogle($id) ?? parent::update($request, $id);
    }

    public function destroy(string $id): JsonResponse
    {
        return $this->fromGoogle($id) ?? parent::destroy($id);
    }

    private function fromGoogle(string $id): ?JsonResponse
    {
        if ($this->find($id)->source !== 'google') {
            return null;
        }

        return response()->json(['message' => 'This event comes from Google Calendar. Change or delete it in Google Calendar; the kiosk updates within 15 minutes.'], 422);
    }
}
