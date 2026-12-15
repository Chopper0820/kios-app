<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Shared CRUD for tenant-owned content. Records are always looked up through the
 * model's tenant global scope (bound by SetTenantFromUser), never via implicit
 * route model binding, so one organization can never read or edit another's rows.
 */
abstract class ResourceController extends Controller
{
    /** @return class-string<Model> */
    abstract protected function model(): string;

    abstract protected function rules(Request $request, ?Model $record): array;

    protected function with(): array { return []; }

    protected function orderBy(): array { return ['sort_order' => 'asc', 'id' => 'asc']; }

    /** Hook for adjusting validated data before saving. */
    protected function prepare(array $data, Request $request, ?Model $record): array { return $data; }

    /** Hook for follow-up records after a create (runs in the same transaction). */
    protected function created(Model $record): void {}

    public function index(): JsonResponse
    {
        $query = $this->model()::query()->with($this->with());
        foreach ($this->orderBy() as $column => $direction) {
            $query->orderBy($column, $direction);
        }

        return response()->json($query->get());
    }

    public function show(string $id): JsonResponse
    {
        return response()->json($this->find($id)->load($this->with()));
    }

    /** A blank "Display order" means "use the default", not NULL (the column isn't nullable). */
    private function withoutBlankOrder(array $data): array
    {
        if (array_key_exists('sort_order', $data) && $data['sort_order'] === null) {
            unset($data['sort_order']);
        }

        return $data;
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->withoutBlankOrder($this->prepare($request->validate($this->rules($request, null)), $request, null));

        $record = DB::transaction(function () use ($data) {
            $record = $this->model()::create($data);
            $this->created($record);
            $this->touched('created', $record);

            return $record;
        });

        return response()->json($record->load($this->with()), 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $record = $this->find($id);
        $data = $this->withoutBlankOrder($this->prepare($request->validate($this->rules($request, $record)), $request, $record));

        DB::transaction(function () use ($record, $data) {
            $record->update($data);
            $this->touched('updated', $record);
        });

        return response()->json($record->fresh($this->with()));
    }

    public function destroy(string $id): JsonResponse
    {
        $record = $this->find($id);

        DB::transaction(function () use ($record) {
            $record->delete();
            $this->touched('deleted', $record);
        });

        return response()->json(['message' => 'Deleted.']);
    }

    protected function find(string $id): Model
    {
        return $this->model()::query()->findOrFail($id);
    }

    protected function touched(string $verb, Model $record): void
    {
        app('currentTenant')->bumpContentVersion();
        AuditLog::record(class_basename($record).'.'.$verb, $record);
    }

    /** Validation rule for an id that must belong to the current organization. */
    protected function tenantExists(string $table): string
    {
        return 'exists:'.$table.',id,tenant_id,'.app('currentTenant')->id;
    }
}
