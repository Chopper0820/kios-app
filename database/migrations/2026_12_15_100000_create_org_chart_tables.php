<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Organizational structure: a tree of offices/divisions/sections (org_units) and the
 * people who head or staff them (org_officials). Editing a name or photo here updates
 * the kiosk chart, so a new officer only needs one change.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('org_units', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('org_units')->nullOnDelete();
            $table->string('name_en');
            $table->string('name_fil')->nullable();
            $table->string('acronym', 30)->nullable();
            // Optional band label that groups sibling boxes on the chart (e.g. "Staff units").
            $table->string('group_en', 80)->nullable();
            $table->string('group_fil', 80)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'parent_id', 'sort_order']);
        });

        Schema::create('org_officials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('org_unit_id')->constrained('org_units')->cascadeOnDelete();
            $table->string('name');
            $table->string('position_en')->nullable();
            $table->string('position_fil')->nullable();
            $table->string('image_path')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'org_unit_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('org_officials');
        Schema::dropIfExists('org_units');
    }
};
