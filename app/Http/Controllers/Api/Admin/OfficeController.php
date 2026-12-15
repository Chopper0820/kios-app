<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Office;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class OfficeController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Office::class; }

    protected function rules(Request $request, ?Model $record): array
    {
        return $this->bilingual('name')
            + $this->bilingual('description', 'string|max:5000', false)
            + [
                'acronym' => 'nullable|string|max:30',
                'location' => 'nullable|string|max:255',
                'contact_person' => 'nullable|string|max:255',
                'phone' => 'nullable|string|max:80',
                'email' => 'nullable|email|max:255',
                'office_hours' => 'nullable|string|max:255',
            ]
            + $this->publishing();
    }
}
