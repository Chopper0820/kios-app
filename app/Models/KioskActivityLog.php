<?php

namespace App\Models;

use App\Models\Concerns\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class KioskActivityLog extends Model
{
    use BelongsToTenant;

    public $timestamps = false;
    protected $fillable = ['tenant_id', 'kiosk_id', 'activity', 'module', 'item_id', 'item_title', 'occurred_at'];
    protected $casts = ['occurred_at' => 'datetime'];
}
