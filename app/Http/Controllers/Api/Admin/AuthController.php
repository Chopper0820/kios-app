<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! $user->is_active || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => ['The email or password is incorrect.']]);
        }

        abort_unless($user->tenant && $user->tenant->status === 'active', 403, 'Organization is inactive.');

        $token = $user->createToken('admin-panel')->plainTextToken;
        $request->setUserResolver(fn () => $user);
        AuditLog::record('auth.login', $user);

        return response()->json(['token' => $token, 'user' => $this->profile($user)]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->profile($request->user()));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password:sanctum'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);

        $request->user()->update(['password' => $data['password']]);
        AuditLog::record('auth.password_changed', $request->user());

        return response()->json(['message' => 'Password updated.']);
    }

    private function profile(User $user): array
    {
        $user->load('tenant.settings');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'organization' => $user->tenant,
            'modules' => \App\Support\Modules::forTenant($user->tenant_id, $user->tenant->settings?->modules ?? []),
        ];
    }
}
