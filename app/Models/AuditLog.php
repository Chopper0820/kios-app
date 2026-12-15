<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    protected $fillable = ['tenant_id', 'user_id', 'action', 'subject_type', 'subject_id', 'ip_address'];

    public static function record(string $action, ?Model $subject = null): void
    {
        $user = request()->user();

        static::create([
            'tenant_id' => app()->bound('currentTenant') ? app('currentTenant')->id : $user?->tenant_id,
            'user_id' => $user?->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'ip_address' => request()->ip(),
        ]);
    }
}
