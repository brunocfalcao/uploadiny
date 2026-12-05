<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Project;
use App\UploadChunk;
use App\UploadImage;
use App\UploadinyTokenAbility;
use App\User;
use Illuminate\Console\Command;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use RuntimeException;
use Throwable;

final class SmokeUploadinyMcp extends Command
{
    protected $signature = 'uploadiny:mcp-smoke {--ca= : Trusted CA certificate bundle for local HTTPS}';

    protected $description = 'Smoke-test the configured HTTPS MCP endpoint with disposable private fixtures and credentials';

    /** @var list<int> */
    private array $tokenIds = [];

    private string $step = 'fixture setup';

    public function handle(): int
    {
        $project = null;
        $chunk = null;
        $images = [];
        $disk = Storage::disk('local');
        $fixture = 'mcp-smoke/'.Str::uuid();
        try {
            $user = User::query()->sole();
            $project = Project::create(['name' => 'MCP smoke '.Str::uuid(), 'slug' => 'mcp-smoke-'.Str::uuid()]);
            $chunk = UploadChunk::create(['upload_project_id' => $project->id, 'status' => 'complete', 'expected_images' => 2, 'completed_at' => now()]);
            $canvas = imagecreatetruecolor(1320, 2868);
            ob_start();
            imagepng($canvas);
            $png = (string) ob_get_clean();
            unset($canvas);
            $disk->put($fixture.'/original.png', $png);
            $disk->put($fixture.'/annotated.png', $png);
            $videoPath = $fixture.'/recording.mp4';
            $process = Process::timeout(10)->run([
                config('services.uploadiny.ffmpeg_binary'), '-nostdin', '-v', 'error', '-f', 'lavfi',
                '-i', 'color=c=blue:s=64x64:d=2', '-an', '-c:v', 'mpeg4', '-pix_fmt', 'yuv420p', '-y', $disk->path($videoPath),
            ]);
            $this->require($process->successful(), 'The recording fixture needs a working FFmpeg installation.');
            foreach ([['original.png', 'image/png', 'Make the buttons bigger.'], ['recording.mp4', 'video/mp4', 'At half a second, inspect the menu.']] as [$file, $mime, $comment]) {
                $images[] = UploadImage::create([
                    'uuid' => (string) Str::uuid(), 'project_id' => $project->id, 'chunk_id' => $chunk->id,
                    'name' => 'mcp-smoke-'.$file, 'original_name' => $file, 'path' => $fixture.'/'.$file,
                    'mime_type' => $mime, 'size' => $disk->size($fixture.'/'.$file), 'comments' => $comment,
                    'feedback_revision' => 2, 'description_status' => 'ready',
                    'description' => 'Smoke AI description.',
                    'annotations' => $mime === 'image/png' ? [['tool' => 'rectangle', 'points' => [['x' => 0.1, 'y' => 0.2], ['x' => 0.3, 'y' => 0.4]]]] : [],
                    'annotated_path' => $mime === 'image/png' ? $fixture.'/annotated.png' : null,
                ]);
            }
            $agent = $this->token($user, UploadinyTokenAbility::agent());
            $phone = $this->token($user, UploadinyTokenAbility::phone());

            $this->step = 'authentication';
            $this->require($this->rpc(null, 'tools/list')->status() === 401, 'Unauthenticated requests must be rejected.');
            $this->require($this->rpc('invalid-smoke-key', 'tools/list')->status() === 401, 'Invalid keys must be rejected.');
            $this->require($this->rpc($phone, 'tools/list')->status() === 403, 'Phone keys must not read feedback.');

            $this->step = 'initialization';
            $initialized = $this->rpc($agent, 'initialize', ['protocolVersion' => '2025-11-25', 'capabilities' => (object) [], 'clientInfo' => ['name' => 'Uploadiny smoke', 'version' => '1.0']]);
            $this->require($initialized->successful() && $initialized->json('result.serverInfo.name') === 'Uploadiny', 'The MCP initialization handshake failed.');
            $this->require($this->rpc($agent, 'notifications/initialized', [], false)->status() === 202, 'The initialized notification failed.');

            $this->step = 'tool discovery';
            $tools = $this->rpc($agent, 'tools/list');
            $this->require(array_column($tools->json('result.tools') ?? [], 'name') === ['list_projects', 'list_chunks', 'get_feedback', 'get_asset', 'get_recording_frames', 'delete_chunk'], 'Unexpected MCP tools.');
            $deleteTool = [];
            foreach ($tools->json('result.tools') ?? [] as $definition) {
                if (($definition['name'] ?? null) === 'delete_chunk') {
                    $deleteTool = $definition;
                }
            }
            $this->require(in_array('review_token', $deleteTool['inputSchema']['required'] ?? [], true), 'Reviewed-content cleanup is not enforced.');

            $this->step = 'project and feedback retrieval';
            $projects = $this->callTool($agent, 'list_projects');
            $this->require(in_array($project->canonical, array_column($projects['structuredContent']['projects'], 'canonical'), true), 'The fixture project code was not listed.');
            $feedback = $this->callTool($agent, 'get_feedback', ['project_canonical' => $project->canonical]);
            $assets = $feedback['structuredContent']['chunk']['images'];
            $reviewToken = $feedback['structuredContent']['chunk']['review_token'] ?? null;
            $this->require(is_string($reviewToken) && preg_match('/^[a-f0-9]{64}\z/', $reviewToken) === 1, 'The reviewed feedback token was not delivered.');
            $this->require(count($assets) === 2 && $assets[0]['id'] === $images[0]->uuid && $assets[0]['comments'] === 'Make the buttons bigger.' && $assets[0]['revision'] === 2, 'Exact feedback was not delivered.');
            $this->require(($feedback['content'][2]['type'] ?? null) === 'image' && base64_decode($feedback['content'][2]['data'], true) === $png, 'The annotated screenshot was not included in the first feedback call.');

            $this->step = 'retrieval options';
            $compact = $this->callTool($agent, 'get_feedback', ['project_canonical' => $project->canonical, 'image_width' => 900, 'include_descriptions' => false]);
            $size = getimagesizefromstring(base64_decode($compact['content'][2]['data'], true));
            $this->require($size !== false && $size[0] === 900 && $size[1] === 1955, 'The annotated preview did not preserve its aspect ratio at 900 pixels wide.');
            $this->require(! array_key_exists('description', $compact['structuredContent']['chunk']['images'][0])
                && ! str_contains($compact['content'][0]['text'], 'Smoke AI description.')
                && $compact['structuredContent']['chunk']['review_token'] === $reviewToken, 'Description omission changed review identity or leaked AI context.');
            $metadataOnly = $this->callTool($agent, 'get_feedback', ['project_canonical' => $project->canonical, 'include_annotated_images' => false]);
            $this->require(count($metadataOnly['content']) === 1, 'Metadata-only feedback included image content.');
            $noNewBatch = $this->callTool($agent, 'get_feedback', ['project_canonical' => $project->canonical, 'after_chunk' => $chunk->uuid]);
            $this->require($noNewBatch['structuredContent']['chunk'] === null, 'The already reviewed batch was returned as new.');

            $this->step = 'private image delivery';
            foreach (['original', 'annotated'] as $variant) {
                $asset = $this->callTool($agent, 'get_asset', ['asset_id' => $images[0]->uuid, 'variant' => $variant]);
                $this->require($asset['content'][1]['type'] === 'image' && base64_decode($asset['content'][1]['data'], true) === $png, 'Image bytes did not match the fixture.');
            }
            $preview = $this->callTool($agent, 'get_asset', ['asset_id' => $images[0]->uuid, 'image_width' => 900, 'include_descriptions' => false]);
            $size = getimagesizefromstring(base64_decode($preview['content'][1]['data'], true));
            $this->require($size !== false && $size[0] === 900 && $size[1] === 1955 && ! array_key_exists('description', $preview['structuredContent']['asset']), 'Original preview options were not honored.');

            $this->step = 'recording frame delivery';
            $frames = $this->callTool($agent, 'get_recording_frames', ['asset_id' => $images[1]->uuid, 'timestamps' => [0, 0.5]]);
            foreach ([2, 4] as $index) {
                $size = getimagesizefromstring(base64_decode($frames['content'][$index]['data'], true));
                $this->require($size !== false && $size[0] === 64 && $size[1] === 64 && $size['mime'] === 'image/jpeg', 'Recording frames were not valid JPEGs.');
            }
            $this->require($frames['structuredContent']['frames'][1]['timestamp_seconds'] === 0.5, 'Frame timestamps were lost.');

            $this->step = 'explicit fixture deletion';
            $deleted = $this->callTool($agent, 'delete_chunk', ['project_canonical' => $project->canonical, 'chunk_id' => $chunk->uuid, 'review_token' => $reviewToken]);
            $this->require($deleted['structuredContent'] === [
                'project_canonical' => $project->canonical, 'chunk_id' => $chunk->uuid,
                'deleted_asset_ids' => array_map(static fn (UploadImage $image): string => $image->uuid, $images),
                'chunk_deleted' => true,
            ], 'Deletion did not acknowledge the exact fixture assets.');
            $this->require(! UploadChunk::whereKey($chunk->id)->exists(), 'The fixture chunk remains.');
            foreach ($images as $image) {
                $this->require(! UploadImage::whereKey($image->id)->exists() && ! $disk->exists($image->path)
                    && ($image->annotated_path === null || ! $disk->exists($image->annotated_path)), 'A fixture asset or private file remains.');
            }
            $this->require($this->callTool($agent, 'get_feedback', ['project_canonical' => $project->canonical])['structuredContent']['chunk'] === null, 'Deleted feedback is still visible.');

            $this->step = 'credential revocation';
            PersonalAccessToken::findToken($agent)?->delete();
            $this->require($this->rpc($agent, 'tools/list')->status() === 401, 'A revoked key still worked.');
            $this->info('MCP HTTPS smoke passed: authentication, initialization, five tools, exact feedback, inline annotations, 900px previews, batch cursor, description omission, both image variants, recording frames, explicit fixture deletion, and revocation.');

            return self::SUCCESS;
        } catch (Throwable $error) {
            $this->error('MCP smoke failed at '.$this->step.'. Check the configured application URL, TLS trust, and FFmpeg installation.');
            $this->error(get_class($error) === RuntimeException::class ? $error->getMessage() : 'Failure type: '.get_class($error));

            return self::FAILURE;
        } finally {
            foreach ($images as $image) {
                $image->delete();
            }
            $chunk?->delete();
            $project?->delete();
            PersonalAccessToken::query()->whereIn('id', $this->tokenIds)->delete();
            $disk->deleteDirectory($fixture);
        }
    }

    /** @param list<string> $abilities */
    private function token(User $user, array $abilities): string
    {
        $token = $user->createToken('mcp-smoke-'.Str::uuid(), $abilities, now()->addMinutes(5));
        $this->tokenIds[] = $token->accessToken->getKey();

        return $token->plainTextToken;
    }

    /** @param array<string, mixed> $params */
    private function rpc(?string $key, string $method, array $params = [], bool $withId = true): Response
    {
        $body = ['jsonrpc' => '2.0', 'method' => $method, 'params' => (object) $params];
        if ($withId) {
            $body['id'] = 1;
        }
        $request = Http::acceptJson()->withUserAgent('Uploadiny-MCP-Smoke/1.0')->timeout(30);
        if ($this->option('ca')) {
            $request = $request->withOptions(['verify' => $this->option('ca')]);
        }
        if ($key !== null) {
            $request = $request->withToken($key);
        }

        return $request->post(rtrim(config('app.url'), '/').'/mcp', $body);
    }

    /** @param array<string, mixed> $arguments
     * @return array<string, mixed>
     */
    private function callTool(string $key, string $name, array $arguments = []): array
    {
        $response = $this->rpc($key, 'tools/call', ['name' => $name, 'arguments' => (object) $arguments]);
        $result = $response->json('result');
        $this->require($response->successful() && is_array($result) && ($result['isError'] ?? true) === false, 'An MCP tool call failed.');

        return $result;
    }

    private function require(bool $condition, string $message): void
    {
        if (! $condition) {
            throw new RuntimeException($message);
        }
    }
}
