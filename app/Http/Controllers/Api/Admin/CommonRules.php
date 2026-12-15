<?php

namespace App\Http\Controllers\Api\Admin;

trait CommonRules
{
    protected function bilingual(string $field, string $type = 'string|max:255', bool $required = true): array
    {
        return [
            "{$field}_en" => ($required ? 'required|' : 'nullable|').$type,
            "{$field}_fil" => 'nullable|'.$type,
        ];
    }

    protected function publishing(): array
    {
        return ['sort_order' => 'nullable|integer|min:0', 'is_published' => 'boolean'];
    }

    protected function image(): array
    {
        return ['image_path' => ['nullable', 'string', 'max:255', 'regex:#^uploads/[A-Za-z0-9/_\-.]+$#']];
    }
}
