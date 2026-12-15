<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\AuditLog;
use App\Models\OrgUnit;
use App\Support\OrgPositions;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrgUnitController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return OrgUnit::class; }

    protected function with(): array { return ['parent:id,name_en,acronym']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return $this->bilingual('name')
            + $this->bilingual('group', 'string|max:80', false)
            + [
                'acronym' => 'nullable|string|max:30',
                'parent_id' => ['nullable', 'integer', $this->tenantExists('org_units')],
                'group_layout' => ['nullable', Rule::in(OrgUnit::LAYOUTS)],
            ]
            + $this->publishing();
    }

    /**
     * Rename a chart row ("Staff units" → "Support units") for every unit in it at
     * once, instead of editing each unit. Rows are identified by their English label.
     */
    public function renameRow(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => 'required|string|max:80',
            'group_en' => 'required|string|max:80',
            'group_fil' => 'nullable|string|max:80',
            'group_layout' => ['nullable', Rule::in(OrgUnit::LAYOUTS)],
        ]);

        $changes = ['group_en' => $data['group_en'], 'group_fil' => $data['group_fil'] ?? null, 'updated_at' => now()];
        if (! empty($data['group_layout'])) {
            $changes['group_layout'] = $data['group_layout'];
        }

        $count = DB::transaction(function () use ($data, $changes) {
            $count = OrgUnit::query()->where('group_en', $data['from'])->update($changes);
            if ($count) {
                app('currentTenant')->bumpContentVersion();
                AuditLog::record('OrgUnit.row_renamed');
            }

            return $count;
        });

        return response()->json(['updated' => $count]);
    }

    /** New sections, units and SDOs start with their posts (vacant) ready to fill in under Officials. */
    protected function created(Model $record): void
    {
        OrgPositions::fill($record);
    }

    /** A unit can't sit under itself or under one of its own sub-units (that would loop the chart). */
    protected function prepare(array $data, Request $request, ?Model $record): array
    {
        if ($record && ! empty($data['parent_id'])) {
            $id = (int) $data['parent_id'];
            for ($guard = 0; $id && $guard < 50; $guard++) {
                if ($id === $record->id) {
                    throw ValidationException::withMessages(['parent_id' => 'A unit cannot be placed under itself or one of its own sections.']);
                }
                $id = (int) OrgUnit::query()->whereKey($id)->value('parent_id');
            }
        }

        // A copy of its own parent is almost always a person entered as a unit (e.g. an Assistant Superintendent).
        $parentName = empty($data['parent_id']) ? null : OrgUnit::query()->whereKey($data['parent_id'])->value('name_en');
        if ($parentName && strcasecmp(trim($parentName), trim($data['name_en'] ?? '')) === 0) {
            throw ValidationException::withMessages(['name_en' => "This has the same name as \"$parentName\", the unit it belongs under. "
                ."To add a person or a second post (e.g. another Assistant Superintendent), close this, open \"$parentName\" and use \"Posts in this unit\"."]);
        }

        // No display order given for a new unit: put it after the others under the same parent.
        if (! $record && ! isset($data['sort_order'])) {
            $data['sort_order'] = (int) OrgUnit::query()->where('parent_id', $data['parent_id'] ?? null)->max('sort_order') + 1;
        }

        // A unit joining an existing row takes that row's placement unless one was chosen.
        if (empty($data['group_layout'])) {
            unset($data['group_layout']);
            if (! empty($data['group_en']) && $data['group_en'] !== $record?->group_en) {
                $data['group_layout'] = OrgUnit::query()->where('group_en', $data['group_en'])->value('group_layout') ?? 'row';
            }
        }

        return $data;
    }
}
