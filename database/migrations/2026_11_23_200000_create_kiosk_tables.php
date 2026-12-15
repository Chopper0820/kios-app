<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // An organization is a tenant: a DepEd office, an LGU, a private company, etc.
        Schema::create('organizations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('short_name', 60)->nullable();
            $table->string('slug')->unique();
            $table->string('tagline')->nullable();
            $table->string('logo_path')->nullable();
            $table->string('primary_color', 20)->default('#1E3A8A');
            $table->string('secondary_color', 20)->default('#F5B700');
            $table->string('address')->nullable();
            $table->string('contact_phone', 80)->nullable();
            $table->string('contact_email')->nullable();
            $table->string('website')->nullable();
            $table->string('status', 20)->default('active')->index();
            // Bumped on every content write so kiosks know to refresh.
            $table->unsignedBigInteger('content_version')->default(1);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('organization_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->unique()->constrained('organizations')->cascadeOnDelete();
            $table->string('default_language', 5)->default('en');
            $table->json('enabled_languages')->nullable();
            $table->unsignedInteger('idle_timeout_seconds')->default(90);
            $table->string('welcome_en')->nullable();
            $table->string('welcome_fil')->nullable();
            // [{key, enabled, label_en, label_fil, sort_order}]
            $table->json('modules')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('tenant_id')->nullable()->after('id')->constrained('organizations')->nullOnDelete();
            $table->string('role', 40)->default('content_editor')->index();
            $table->boolean('is_active')->default(true);
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name_en');
            $table->string('name_fil')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_active', 'sort_order']);
        });

        Schema::create('offices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('name_en');
            $table->string('name_fil')->nullable();
            $table->string('acronym', 30)->nullable();
            $table->text('description_en')->nullable();
            $table->text('description_fil')->nullable();
            $table->string('location')->nullable();
            $table->string('contact_person')->nullable();
            $table->string('phone', 80)->nullable();
            $table->string('email')->nullable();
            $table->string('office_hours')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'sort_order']);
        });

        Schema::create('pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title_en');
            $table->string('title_fil')->nullable();
            $table->longText('content_en')->nullable();
            $table->longText('content_fil')->nullable();
            $table->string('image_path')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'sort_order']);
        });

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('office_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title_en');
            $table->string('title_fil')->nullable();
            $table->text('description_en')->nullable();
            $table->text('description_fil')->nullable();
            $table->string('who_may_avail_en')->nullable();
            $table->string('who_may_avail_fil')->nullable();
            $table->json('requirements_en')->nullable();
            $table->json('requirements_fil')->nullable();
            $table->json('steps_en')->nullable();
            $table->json('steps_fil')->nullable();
            $table->string('fee_en')->nullable();
            $table->string('fee_fil')->nullable();
            $table->string('processing_time_en')->nullable();
            $table->string('processing_time_fil')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'sort_order']);
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title_en');
            $table->string('title_fil')->nullable();
            $table->longText('body_en')->nullable();
            $table->longText('body_fil')->nullable();
            $table->string('image_path')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_pinned')->default(false);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'starts_at', 'ends_at']);
        });

        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('title_en');
            $table->string('title_fil')->nullable();
            $table->longText('description_en')->nullable();
            $table->longText('description_fil')->nullable();
            $table->string('venue')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('image_path')->nullable();
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'starts_at']);
        });

        Schema::create('faqs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('question_en');
            $table->string('question_fil')->nullable();
            $table->longText('answer_en');
            $table->longText('answer_fil')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['tenant_id', 'is_published', 'sort_order']);
        });

        Schema::create('kiosks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('kiosk_code', 80)->unique();
            $table->string('name');
            $table->string('location')->nullable();
            $table->string('status', 20)->default('active')->index();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('kiosk_activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('kiosk_id')->nullable()->constrained()->nullOnDelete();
            $table->string('activity', 40);   // view
            $table->string('module', 40)->nullable();
            $table->unsignedBigInteger('item_id')->nullable();
            $table->string('item_title')->nullable();
            $table->timestamp('occurred_at')->useCurrent();
            $table->index(['tenant_id', 'occurred_at']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->nullable()->constrained('organizations')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 100);
            $table->string('subject_type')->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('kiosk_activity_logs');
        Schema::dropIfExists('kiosks');
        Schema::dropIfExists('faqs');
        Schema::dropIfExists('events');
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('services');
        Schema::dropIfExists('pages');
        Schema::dropIfExists('offices');
        Schema::dropIfExists('categories');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('tenant_id');
            $table->dropColumn(['role', 'is_active']);
        });
        Schema::dropIfExists('organization_settings');
        Schema::dropIfExists('organizations');
    }
};
