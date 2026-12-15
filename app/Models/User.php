<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLES = ['org_admin', 'content_editor'];

    protected $fillable = ['tenant_id', 'name', 'email', 'password', 'role', 'is_active'];
    protected $hidden = ['password', 'remember_token'];

    // Mirror the column defaults so freshly created models behave like loaded ones.
    protected $attributes = ['role' => 'content_editor', 'is_active' => true];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'tenant_id');
    }

    public function isAdmin(): bool
    {
        return $this->role === 'org_admin';
    }
}
