<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\CorrectUploadComments;
use App\Jobs\DescribeUploadImage;
use App\Project;
use App\UploadChunk;
use App\UploadImage;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use RuntimeException;

class ChunkStorage
{
    /**
     * Publish a one-shot upload as a new chunk holding all of its images.
     *
     * @param  array<int, UploadedFile>  $files
     */
    public function store(Project $project, array $files): UploadChunk
    {
        return $this->write($project, $files)['chunk'];
    }

    /**
     * Add one file to an unfinished draft, returning only that new asset (freshly read)
     * and the draft's resulting image count, so earlier assets are never reloaded.
     *
     * @param  bool  $correctComments  Queue dictation clean-up for phone-entered feedback.
     * @return array{image: UploadImage, received: int}
     */
    public function append(Project $project, UploadChunk $draft, UploadedFile $file, string $comments, bool $correctComments): array
    {
        $written = $this->write($project, [$file], $draft, [$comments], $correctComments);

        return ['image' => $written['images']->sole(), 'received' => $written['received']];
    }

    /**
     * @param  array<int, UploadedFile>  $files
     * @param  array<int, string>  $comments
     * @return array{chunk: UploadChunk, images: Collection<int, UploadImage>, received: int}
     */
    private function write(Project $project, array $files, ?UploadChunk $draft = null, array $comments = [], bool $correctComments = false): array
    {
        return Cache::lock('uploadiny:upload-sequence', 600)->block(30, function () use ($project, $files, $draft, $comments, $correctComments): array {
            return app(PrivateFileWrites::class)->transaction(function (PrivateFileWrites $writes) use ($project, $files, $draft, $comments, $correctComments): array {
                // Serialize project deletion and group creation around the same project record.
                $project = Project::query()->lockForUpdate()->findOrFail($project->id);
                $sequence = app(UploadSequence::class)->current();
                $chunk = $draft ? UploadChunk::query()->lockForUpdate()->findOrFail($draft->id) : UploadChunk::create(['completed_at' => now()]);
                if ($draft) {
                    abort_unless($chunk->status === 'uploading' && $chunk->upload_project_id === $project->id, 409, 'This chunk is no longer accepting images.');
                    abort_if($chunk->images()->count() + count($files) > $chunk->expected_images, 409, 'This chunk already contains its expected images.');
                }
                $reports = app(PrivacyReport::class);
                $created = [];
                $pending = [];
                foreach ($files as $index => $file) {
                    $uuid = (string) Str::uuid();
                    $extension = strtolower($file->getClientOriginalExtension());
                    $extension = preg_replace('/[^a-z0-9]/', '', $extension);
                    $name = 'upload-'.(++$sequence).($extension ? '.'.$extension : '');
                    $path = 'images/'.$uuid.'__'.$name;
                    $writes->track($path);
                    $stored = $file->storeAs('images', $uuid.'__'.$name, 'local');
                    if (! is_string($stored)) {
                        throw new RuntimeException('The image could not be stored.');
                    }
                    $report = $reports->accepts($file);
                    $mimeType = $report ? UploadImage::PRIVACY_REPORT_MIME_TYPE : ($file->getMimeType() ?? 'application/octet-stream');
                    $image = $chunk->images()->create([
                        'uuid' => $uuid, 'project_id' => $project->id, 'name' => $name,
                        'original_name' => $file->getClientOriginalName(), 'path' => $path,
                        'mime_type' => $mimeType, 'size' => $file->getSize(),
                        'annotations' => [], 'comments' => $comments[$index] ?? '',
                        'description_status' => $report || str_starts_with($mimeType, 'video/') ? 'not_applicable' : 'pending',
                    ]);
                    $created[] = $image->id;
                    if ($image->description_status === 'pending') {
                        $pending[] = $image->id;
                    }
                    if ($correctComments && trim($image->comments ?? '') !== '') {
                        CorrectUploadComments::schedule($image);
                    }
                }
                app(UploadSequence::class)->publish($sequence);

                if ($draft === null) {
                    foreach ($pending as $id) {
                        DescribeUploadImage::schedule($id);
                    }
                    $images = $chunk->load('images')->images;
                } else {
                    // Read back only this call's images, never the draft's earlier assets.
                    $images = UploadImage::query()->whereKey($created)->orderBy('id')->get();
                }

                return ['chunk' => $chunk, 'images' => $images, 'received' => $chunk->images()->count()];
            });
        });
    }
}
