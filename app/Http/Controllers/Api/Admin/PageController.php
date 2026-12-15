<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Page;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Pages for the built-in "About" section (section_id = null) and for custom sections
 * (?section_id=12 when listing; section_id in the body when saving).
 */
class PageController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Page::class; }

    protected function with(): array { return ['category:id,name_en']; }

    public function index(): JsonResponse
    {
        $sectionId = request()->integer('section_id') ?: null;

        return response()->json(
            Page::query()->with($this->with())
                ->when($sectionId, fn ($q) => $q->where('section_id', $sectionId), fn ($q) => $q->whereNull('section_id'))
                ->orderBy('sort_order')->orderBy('id')->get()
        );
    }

    protected function rules(Request $request, ?Model $record): array
    {
        return ['category_id' => ['nullable', 'integer', $this->tenantExists('categories')]]
            + ['section_id' => ['nullable', 'integer', $this->tenantExists('custom_sections')]]
            + $this->bilingual('title')
            + $this->bilingual('content', 'string|max:50000', false)
            + $this->image()
            + ['online_url' => ['nullable', 'url:http,https', 'max:500']]
            + $this->bilingual('online_label', 'string|max:80', false)
            + $this->publishing();
    }
}
