<?php

use Illuminate\Support\Facades\Route;

// The React app handles everything outside /api: the kiosk screen (/kiosk/{code})
// and the admin panel (/admin/...).
Route::get('/', fn () => redirect('/admin'));
Route::view('/{any}', 'app')->where('any', '^(?!api|storage|up).*$');
