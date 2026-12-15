<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Sections an organization creates itself (e.g. "Downloadable Forms", "Programs").
        // Their items are pages with section_id set; pages without a section belong to "About".
        Schema::create('custom_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('label_en', 60);
            $table->string('label_fil', 60)->nullable();
            $table->string('description_en', 120)->nullable();
            $table->string('description_fil', 120)->nullable();
            $table->string('icon', 30)->default('info');
            $table->timestamps();
        });

        Schema::table('pages', function (Blueprint $table) {
            $table->foreignId('section_id')->nullable()->after('category_id')->constrained('custom_sections')->nullOnDelete();
            $table->string('online_url', 500)->nullable()->after('image_path');
            $table->string('online_label_en', 80)->nullable()->after('online_url');
            $table->string('online_label_fil', 80)->nullable()->after('online_label_en');
        });
    }

    public function down(): void
    {
        Schema::table('pages', function (Blueprint $table) {
            $table->dropConstrainedForeignId('section_id');
            $table->dropColumn(['online_url', 'online_label_en', 'online_label_fil']);
        });
        Schema::dropIfExists('custom_sections');
    }
};
