<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Events can come from a Google Calendar (its public iCal address). Synced events
 * carry source = 'google' and the calendar's id for that occurrence, so a re-sync
 * updates them in place and removes the ones deleted in Google.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('source', 20)->nullable()->after('is_published');
            $table->string('external_uid', 255)->nullable()->after('source');
            $table->index(['tenant_id', 'source']);
        });
        Schema::table('organization_settings', function (Blueprint $table) {
            $table->text('calendar_ics_url')->nullable();
            $table->timestamp('calendar_synced_at')->nullable();
            $table->unsignedInteger('calendar_event_count')->nullable();
            $table->string('calendar_sync_error', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropIndex(['tenant_id', 'source']);
            $table->dropColumn(['source', 'external_uid']);
        });
        Schema::table('organization_settings', function (Blueprint $table) {
            $table->dropColumn(['calendar_ics_url', 'calendar_synced_at', 'calendar_event_count', 'calendar_sync_error']);
        });
    }
};
