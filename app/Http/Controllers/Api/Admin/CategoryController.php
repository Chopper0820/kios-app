<?php

namespace App\Http\Controllers\Api\Admin;

use App\Models\Category;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class CategoryController extends ResourceController
{
    use CommonRules;

    protected function model(): string { return Category::class; }

    protected function rules(Request $request, ?Model $record): array
    {
        return $this->bilingual('name') + ['sort_order' => 'nullable|integer|min:0', 'is_active' => 'boolean'];
    }
}
