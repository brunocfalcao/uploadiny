<?php

declare(strict_types=1);
use App\Http\Controllers\AgentAccessController;
use App\Http\Controllers\AgentController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChunkController;
use App\Http\Controllers\DeviceAccessController;
use App\Http\Controllers\ImageController;
use App\Http\Controllers\ProjectController;
use Illuminate\Support\Facades\Route;

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [AuthController::class, 'create'])->name('login');
    Route::post('/login', [AuthController::class, 'store'])->middleware('throttle:login')->name('login.store');
});
Route::middleware('auth')->group(function (): void {
    Route::get('/agent-access', [AgentAccessController::class, 'show'])->name('agent-access.show');
    Route::post('/agent-access', [AgentAccessController::class, 'store'])->name('agent-access.store');
    Route::delete('/agent-access', [AgentAccessController::class, 'destroy'])->name('agent-access.destroy');
    Route::get('/', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('/logout', [AuthController::class, 'destroy'])->name('logout');
    Route::delete('/device-access', [DeviceAccessController::class, 'destroy'])->name('device-access.destroy');
    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('/projects/{project}/latest-chunk', [AgentController::class, 'latest'])->name('projects.latest');
    Route::get('/projects/{project}/last-chunk', [ChunkController::class, 'last'])->name('projects.last-chunk');
    Route::get('/projects/{project}/chunks/{chunk}/files', [ChunkController::class, 'files'])->name('projects.chunk-files');
    Route::patch('/projects/{project}/chunks/{chunk}/project', [ChunkController::class, 'move'])->name('projects.chunks.move');
    Route::get('/projects/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::patch('/projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
    Route::post('/projects/{project}/chunks', [ChunkController::class, 'store'])->name('chunks.store');
    Route::delete('/projects/{project}/chunks', [ProjectController::class, 'destroyChunks'])->name('projects.chunks.destroy');
    Route::get('/chunks', [ChunkController::class, 'index'])->name('chunks.index');
    Route::post('/images/{image}/chunk', [ImageController::class, 'transferChunk'])->name('images.transfer-chunk');
    Route::get('/images/{image}', [ImageController::class, 'show'])->name('images.show');
    Route::get('/images/{image}/preview', [ImageController::class, 'original'])->name('images.preview');
    Route::get('/images/{image}/download', [ImageController::class, 'original'])->name('images.download');
    Route::get('/images/{image}/annotated', [ImageController::class, 'annotated'])->name('images.annotated');
    Route::get('/images/{image}/report', [ImageController::class, 'report'])->name('images.report');
    Route::patch('/images/{image}', [ImageController::class, 'update'])->name('images.update');
    Route::patch('/images/{image}/project', [ImageController::class, 'move'])->name('images.move');
    Route::delete('/images/{image}', [ImageController::class, 'destroy'])->name('images.destroy');
    Route::post('/images/{image}/duplicate', [ImageController::class, 'duplicate'])->name('images.duplicate');
    Route::post('/images/{image}/description', [ImageController::class, 'describe'])->name('images.describe');
    Route::post('/projects/{project}/chunks/start', [ChunkController::class, 'start'])->name('chunks.start');
    Route::post('/chunks/{chunk}/images', [ChunkController::class, 'append'])->name('chunks.append');
    Route::post('/chunks/{chunk}/complete', [ChunkController::class, 'complete'])->name('chunks.complete');
    Route::delete('/chunks/{chunk}', [ChunkController::class, 'cancel'])->name('chunks.cancel');
});
