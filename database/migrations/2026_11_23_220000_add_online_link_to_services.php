<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Optional link to an online system for this service (apply / track request).
        // Shown on the kiosk as a QR code so visitors continue on their own phone.
        Schema::table('services', function (Blueprint $table) {
            $table->string('online_url', 500)->nullable()->after('processing_time_fil');
            $table->string('online_label_en', 80)->nullable()->after('online_url');
            $table->string('online_label_fil', 80)->nullable()->after('online_label_en');
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn(['online_url', 'online_label_en', 'online_label_fil']);
        });
    }
};
