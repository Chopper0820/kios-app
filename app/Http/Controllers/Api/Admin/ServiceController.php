<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Service;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class ServiceController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Service::class; }

    protected function with(): array { return ['office:id,name_en,acronym']; }

    protected function rules(Request $request, ?Model $record): array
    {
        $list = fn ($key) => [$key => 'nullable|array|max:50', "{$key}.*" => 'string|max:500'];

        return ['office_id' => ['nullable', 'integer', $this->tenantExists('offices')]]
            + $this->bilingual('title')
            + $this->bilingual('description', 'string|max:5000', false)
            + $this->bilingual('who_may_avail', 'string|max:255', false)
            + $list('requirements_en') + $list('requirements_fil')
            + $list('steps_en') + $list('steps_fil')
            + $this->bilingual('fee', 'string|max:255', false)
            + $this->bilingual('processing_time', 'string|max:255', false)
            // Only web links: no javascript:, file:, etc.
            + ['online_url' => ['nullable', 'url:http,https', 'max:500']]
            + $this->bilingual('online_label', 'string|max:80', false)
            + $this->publishing();
    }
}
