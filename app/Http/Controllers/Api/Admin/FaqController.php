<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Faq;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class FaqController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Faq::class; }

    protected function with(): array { return ['category:id,name_en']; }

    protected function rules(Request $request, ?Model $record): array
    {
        return ['category_id' => ['nullable', 'integer', $this->tenantExists('categories')]]
            + $this->bilingual('question')
            + ['answer_en' => 'required|string|max:10000', 'answer_fil' => 'nullable|string|max:10000']
            + $this->publishing();
    }
}
