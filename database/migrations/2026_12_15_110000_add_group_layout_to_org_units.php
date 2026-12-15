<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Where a chart row sits: 'row' = its own row of boxes under the leadership line;
 * 'side' = a branch to the left of the line (e.g. staff units beside the Director).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('org_units', function (Blueprint $table) {
            $table->string('group_layout', 10)->default('row')->after('group_fil');
        });
    }

    public function down(): void
    {
        Schema::table('org_units', function (Blueprint $table) {
            $table->dropColumn('group_layout');
        });
    }
};
