<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Staff accounts of the current organization (org admins only). */
class UserController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json($this->query()->orderBy('name')->get(['id', 'name', 'email', 'role', 'is_active', 'created_at']));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules(null) + ['password' => 'required|string|min:10']);
        $user = User::create($data + ['tenant_id' => app('currentTenant')->id]);
        AuditLog::record('User.created', $user);

        return response()->json($user, 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $user = $this->query()->findOrFail($id);
        $data = $request->validate($this->rules($user) + ['password' => 'nullable|string|min:10']);

        if (empty($data['password'])) {
            unset($data['password']);
        }
        if ($user->is($request->user())) {
            // Don't let admins lock themselves out.
            unset($data['role'], $data['is_active']);
        }

        $user->update($data);
        AuditLog::record('User.updated', $user);

        return response()->json($user->fresh());
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $user = $this->query()->findOrFail($id);
        abort_if($user->is($request->user()), 422, 'You cannot delete your own account.');

        $user->tokens()->delete();
        $user->delete();
        AuditLog::record('User.deleted', $user);

        return response()->json(['message' => 'Deleted.']);
    }

    private function query()
    {
        return User::where('tenant_id', app('currentTenant')->id);
    }

    private function rules(?User $user): array
    {
        return [
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'role' => ['required', Rule::in(User::ROLES)],
            'is_active' => 'boolean',
        ];
    }
}
