<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\OrgOfficial;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class OrgOfficialController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return OrgOfficial::class; }

    protected function with(): array { return ['unit:id,name_en,acronym']; }

    protected function orderBy(): array { return ['org_unit_id' => 'asc', 'sort_order' => 'asc', 'id' => 'asc']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return [
            'name' => 'nullable|string|max:255', // blank = vacant post
            'org_unit_id' => ['required', 'integer', $this->tenantExists('org_units')],
            'is_staff' => 'boolean',
        ]
            + $this->bilingual('position', 'string|max:255', false)
            + $this->image()
            + $this->publishing();
    }

    /** No display order given for a new person: put them after the people already in that unit. */
    protected function prepare(array $data, Request $request, ?Model $record): array
    {
        if (! $record && ! isset($data['sort_order'])) {
            $data['sort_order'] = (int) OrgOfficial::query()->where('org_unit_id', $data['org_unit_id'])->max('sort_order') + 1;
        }

        return $data;
    }
}
