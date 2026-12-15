<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** An official with no name is a vacant post ("Section Head — to be announced"). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('org_officials', function (Blueprint $table) {
            $table->string('name')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('org_officials', function (Blueprint $table) {
            $table->string('name')->nullable(false)->change();
        });
    }
};
