<?php

namespace App\Http\Middleware;

use App\Models\Kiosk;
use App\Models\Organization;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves the organization from the kiosk code in the URL (/api/kiosk/{code}/...).
 * Kiosk endpoints only ever expose published, public information, so the code
 * acts as an identifier rather than a secret.
 */
class SetTenantFromKiosk
{
    public function handle(Request $request, Closure $next): Response
    {
        $code = (string) $request->route('code');

        $kiosk = Kiosk::withoutGlobalScopes()
            ->where('kiosk_code', $code)
            ->where('status', 'active')
            ->first();
        abort_unless($kiosk, 404, 'Unknown or inactive kiosk.');

        $tenant = Organization::whereKey($kiosk->tenant_id)->where('status', 'active')->first();
        abort_unless($tenant, 403, 'Organization is inactive.');

        app()->instance('currentTenant', $tenant);
        app()->instance('currentKiosk', $kiosk);

        // Avoid a DB write on every poll: only refresh "last seen" once a minute.
        // The second-screen display (?screen=display) doesn't count, so a wall TV that's
        // still on can't make a switched-off touchscreen look online on the dashboard.
        $isDisplay = $request->query('screen') === 'display';
        if (! $isDisplay && (! $kiosk->last_seen_at || $kiosk->last_seen_at->lt(now()->subMinute()))) {
            $kiosk->forceFill(['last_seen_at' => now()])->saveQuietly();
        }

        return $next($request);
    }
}
