<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Staff members of a unit (e.g. Computer Programmer II) show in a smaller list under its head(s). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('org_officials', function (Blueprint $table) {
            $table->boolean('is_staff')->default(false)->after('position_fil');
        });
    }

    public function down(): void
    {
        Schema::table('org_officials', function (Blueprint $table) {
            $table->dropColumn('is_staff');
        });
    }
};
