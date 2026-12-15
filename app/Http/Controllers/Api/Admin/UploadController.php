<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    /** Max video size in KB (512 MB). PHP's upload_max_filesize/post_max_size must allow it too. */
    public const VIDEO_MAX_KB = 524288;

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            // SVG excluded on purpose: it can carry scripts.
            'file' => 'required|file|image|mimes:jpg,jpeg,png,webp|max:4096',
        ], [
            'file.uploaded' => 'The server could not receive the image. It may be larger than the server allows, or the server has no temp folder. Restart the app with serve.cmd and try again.',
            'file.max' => 'This image is larger than 4 MB. Use a smaller photo.',
        ]);

        return $this->save($request);
    }

    public function video(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|mimetypes:video/mp4,video/webm|max:'.self::VIDEO_MAX_KB,
        ], [
            'file.mimetypes' => 'Upload an MP4 or WebM video. Convert .mov or .avi files to MP4 first.',
            'file.uploaded' => 'The server could not receive the video: it may be larger than PHP allows, or PHP has no writable temp folder. Start the app with serve.cmd, or ask your administrator to check upload_max_filesize, post_max_size and upload_tmp_dir.',
        ]);

        return $this->save($request);
    }

    private function save(Request $request): JsonResponse
    {
        $path = $request->file('file')->store('uploads/'.app('currentTenant')->id, 'public');

        return response()->json(['path' => $path, 'url' => Storage::disk('public')->url($path)], 201);
    }
}
