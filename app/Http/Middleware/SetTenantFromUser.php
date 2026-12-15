<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetTenantFromUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user && $user->is_active && $user->tenant_id, 403, 'No active organization account.');

        $tenant = $user->tenant;
        abort_unless($tenant && $tenant->status === 'active', 403, 'Organization is inactive.');

        app()->instance('currentTenant', $tenant);

        return $next($request);
    }
}
