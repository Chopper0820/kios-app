<?php

use App\Http\Controllers\Api\Admin;
use App\Http\Controllers\Api\Kiosk\KioskController;
use Illuminate\Support\Facades\Route;

// ---- Public kiosk API (read-only, published content only) -------------------
Route::middleware(['tenant.kiosk', 'throttle:kiosk'])
    ->prefix('kiosk/{code}')
    ->group(function () {
        Route::get('/content', [KioskController::class, 'content']);
        Route::get('/version', [KioskController::class, 'version']);
        Route::post('/activity', [KioskController::class, 'activity']);
    });

// ---- Admin panel API ---------------------------------------------------------
Route::post('/admin/login', [Admin\AuthController::class, 'login'])->middleware('throttle:login');

Route::middleware(['auth:sanctum', 'tenant.user'])->prefix('admin')->group(function () {
    Route::get('/me', [Admin\AuthController::class, 'me']);
    Route::post('/logout', [Admin\AuthController::class, 'logout']);
    Route::put('/password', [Admin\AuthController::class, 'changePassword']);

    Route::get('/dashboard', Admin\DashboardController::class);
    Route::post('/uploads', [Admin\UploadController::class, 'store']);
    Route::post('/uploads/video', [Admin\UploadController::class, 'video']);

    // Content editors and admins
    Route::apiResource('announcements', Admin\AnnouncementController::class);
    Route::apiResource('services', Admin\ServiceController::class);
    Route::apiResource('offices', Admin\OfficeController::class);
    Route::get('calendar', [Admin\CalendarController::class, 'show']);
    Route::put('calendar', [Admin\CalendarController::class, 'update']);
    Route::post('calendar/sync', [Admin\CalendarController::class, 'sync']);
    Route::apiResource('events', Admin\EventController::class);
    Route::apiResource('faqs', Admin\FaqController::class);
    Route::post('org-units/rename-row', [Admin\OrgUnitController::class, 'renameRow']);
    Route::apiResource('org-units', Admin\OrgUnitController::class);
    Route::apiResource('org-officials', Admin\OrgOfficialController::class);
    Route::apiResource('pages', Admin\PageController::class);
    Route::apiResource('categories', Admin\CategoryController::class);
    Route::apiResource('videos', Admin\VideoController::class);

    // Organization admins only
    Route::middleware('org.admin')->group(function () {
        Route::get('/settings', [Admin\SettingsController::class, 'show']);
        Route::put('/settings', [Admin\SettingsController::class, 'update']);
        Route::apiResource('kiosks', Admin\KioskController::class);
        Route::apiResource('sections', Admin\CustomSectionController::class)->only(['store', 'update', 'destroy']);
        Route::apiResource('users', Admin\UserController::class)->except('show');
    });
});
