<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CustomSection;
use App\Models\Page;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Sections an organization creates itself. Org admins only. */
class CustomSectionController extends Controller
{
    private const MAX_SECTIONS = 12;

    public function store(Request $request): JsonResponse
    {
        abort_if(CustomSection::count() >= self::MAX_SECTIONS, 422, 'You can have up to '.self::MAX_SECTIONS.' custom sections.');

        $section = DB::transaction(function () use ($request) {
            $section = CustomSection::create($request->validate($this->rules()));
            app('currentTenant')->bumpContentVersion();
            AuditLog::record('Section.created', $section);

            return $section;
        });

        return response()->json($section, 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $section = CustomSection::findOrFail($id);
        $section->update($request->validate($this->rules()));
        app('currentTenant')->bumpContentVersion();
        AuditLog::record('Section.updated', $section);

        return response()->json($section);
    }

    /** Deleting a section keeps its pages: they move to the built-in "About" section. */
    public function destroy(string $id): JsonResponse
    {
        $section = CustomSection::findOrFail($id);
        $moved = Page::where('section_id', $section->id)->count();

        DB::transaction(function () use ($section) {
            Page::where('section_id', $section->id)->update(['section_id' => null]);
            $section->delete();
            app('currentTenant')->bumpContentVersion();
            AuditLog::record('Section.deleted', $section);
        });

        return response()->json(['message' => 'Deleted.', 'pages_moved' => $moved]);
    }

    private function rules(): array
    {
        return [
            'label_en' => 'required|string|max:60',
            'label_fil' => 'nullable|string|max:60',
            'description_en' => 'nullable|string|max:120',
            'description_fil' => 'nullable|string|max:120',
            'icon' => ['required', Rule::in(CustomSection::ICONS)],
        ];
    }
}
