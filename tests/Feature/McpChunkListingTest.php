<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Project;
use App\UploadChunk;
use App\UploadImage;
use App\UploadinyTokenAbility;
use App\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class McpChunkListingTest extends TestCase
{
    use RefreshDatabase;

    private function reader(string $prefix): void
    {
        Storage::fake('local');
        $user = User::factory()->create(['email' => $prefix.'@example.test']);
        $this->withToken($user->createToken($prefix, UploadinyTokenAbility::agent())->plainTextToken);
    }

    /** @param array<string, mixed> $arguments */
    private function tool(string $name, array $arguments): TestResponse
    {
        return $this->postJson('/mcp', ['jsonrpc' => '2.0', 'id' => 4, 'method' => 'tools/call', 'params' => ['name' => $name, 'arguments' => (object) $arguments]]);
    }

    /** A completed chunk whose single asset belongs to the project, completed at a fixed time. */
    private function completedChunk(Project $project, string $completedAt, array $imageAttributes = []): UploadChunk
    {
        $chunk = UploadChunk::factory()->create(['status' => 'complete', 'completed_at' => Carbon::parse($completedAt)]);
        UploadImage::factory()->create(['project_id' => $project->id, 'chunk_id' => $chunk->id] + $imageAttributes);

        return $chunk;
    }

    public function test_lists_newest_first_with_the_exact_entry_shape_and_a_default_limit_of_ten(): void
    {
        $this->reader('mcp-chunks-order');
        $project = Project::factory()->create();
        $chunks = [];
        for ($minute = 0; $minute < 12; $minute++) {
            $chunks[] = $this->completedChunk($project, Carbon::parse('2026-12-05 10:00:00')->addMinutes($minute)->toDateTimeString());
        }

        $response = $this->tool('list_chunks', ['project_canonical' => $project->canonical])->assertOk()->assertJsonPath('result.isError', false);
        $listed = $response->json('result.structuredContent.chunks');

        $this->assertCount(10, $listed);
        $this->assertSame(array_map(fn (UploadChunk $chunk): string => $chunk->uuid, array_reverse(array_slice($chunks, 2))), array_column($listed, 'id'));
        $this->assertSame(['id', 'uploaded_at', 'asset_count', 'assets'], array_keys($listed[0]));
        $this->assertSame($chunks[11]->fresh()->uploadedAt()->toIso8601String(), $listed[0]['uploaded_at']);
        $this->assertSame(1, $listed[0]['asset_count']);
        $this->assertSame(['id', 'name', 'original_name', 'media_type', 'revision', 'mark_count', 'comments'], array_keys($listed[0]['assets'][0]));
        $this->assertSame($project->canonical, $response->json('result.structuredContent.project.canonical'));
    }

    public function test_an_explicit_limit_caps_the_listing_and_out_of_range_limits_are_refused(): void
    {
        $this->reader('mcp-chunks-limit');
        $project = Project::factory()->create();
        $newest = $this->completedChunk($project, '2026-12-05 10:02:00');
        $this->completedChunk($project, '2026-12-05 10:01:00');
        $this->completedChunk($project, '2026-12-05 10:00:00');

        $this->tool('list_chunks', ['project_canonical' => $project->canonical, 'limit' => 1])
            ->assertOk()->assertJsonPath('result.isError', false)
            ->assertJsonCount(1, 'result.structuredContent.chunks')
            ->assertJsonPath('result.structuredContent.chunks.0.id', $newest->uuid);
        $this->tool('list_chunks', ['project_canonical' => $project->canonical, 'limit' => 50])->assertOk()->assertJsonPath('result.isError', false)->assertJsonCount(3, 'result.structuredContent.chunks');
        $this->tool('list_chunks', ['project_canonical' => $project->canonical, 'limit' => 51])->assertOk()->assertJsonPath('result.isError', true);
        $this->tool('list_chunks', ['project_canonical' => $project->canonical, 'limit' => 0])->assertOk()->assertJsonPath('result.isError', true);
    }

    public function test_drafts_and_chunks_of_other_projects_are_not_listed(): void
    {
        $this->reader('mcp-chunks-drafts');
        $project = Project::factory()->create();
        $other = Project::factory()->create();
        $complete = $this->completedChunk($project, '2026-12-05 10:00:00');
        $draft = UploadChunk::factory()->create(['status' => 'draft']);
        UploadImage::factory()->create(['project_id' => $project->id, 'chunk_id' => $draft->id, 'comments' => 'Incomplete upload.']);
        $this->completedChunk($other, '2026-12-05 10:05:00', ['comments' => 'Other project remark.']);

        $this->tool('list_chunks', ['project_canonical' => $project->canonical])
            ->assertOk()->assertJsonCount(1, 'result.structuredContent.chunks')
            ->assertJsonPath('result.structuredContent.chunks.0.id', $complete->uuid)
            ->assertDontSee('Incomplete upload.')
            ->assertDontSee('Other project remark.');
    }

    public function test_assets_moved_elsewhere_are_left_out_and_a_chunk_with_none_left_is_not_listed(): void
    {
        $this->reader('mcp-chunks-moved');
        $project = Project::factory()->create();
        $other = Project::factory()->create();
        $mixed = UploadChunk::factory()->create(['status' => 'complete', 'completed_at' => Carbon::parse('2026-12-05 10:03:00')]);
        $kept = UploadImage::factory()->create(['project_id' => $project->id, 'chunk_id' => $mixed->id, 'comments' => 'Stays here.']);
        $moved = UploadImage::factory()->create(['project_id' => $project->id, 'chunk_id' => $mixed->id, 'comments' => 'Moved away.']);
        $emptied = $this->completedChunk($project, '2026-12-05 10:04:00', ['comments' => 'Also moved away.']);
        UploadImage::query()->whereKey([$moved->id, $emptied->images()->value('id')])->update(['project_id' => $other->id]);

        $this->tool('list_chunks', ['project_canonical' => $project->canonical])
            ->assertOk()->assertJsonCount(1, 'result.structuredContent.chunks')
            ->assertJsonPath('result.structuredContent.chunks.0.id', $mixed->uuid)
            ->assertJsonPath('result.structuredContent.chunks.0.asset_count', 1)
            ->assertJsonPath('result.structuredContent.chunks.0.assets.0.id', $kept->uuid)
            ->assertDontSee($moved->uuid)
            ->assertDontSee('Moved away.')
            ->assertDontSee('Also moved away.');
    }

    public function test_entries_carry_comments_revision_and_mark_count_but_no_image_urls_or_descriptions(): void
    {
        $this->reader('mcp-chunks-fields');
        $project = Project::factory()->create();
        $annotations = [
            ['tool' => 'rect', 'color' => '#ef4444', 'points' => [['x' => 0.1, 'y' => 0.2], ['x' => 0.3, 'y' => 0.4]]],
            ['tool' => 'arrow', 'color' => '#ef4444', 'points' => [['x' => 0.5, 'y' => 0.5], ['x' => 0.7, 'y' => 0.6]]],
        ];
        $chunk = $this->completedChunk($project, '2026-12-05 10:00:00', [
            'comments' => 'Make these buttons bigger.', 'feedback_revision' => 3, 'annotations' => $annotations,
            'annotated_path' => 'chunk-listing/marked.png', 'description' => 'AI summary only.',
        ]);

        $asset = $this->tool('list_chunks', ['project_canonical' => $project->canonical])
            ->assertOk()->json('result.structuredContent.chunks.0.assets.0');

        $this->assertSame([
            'id' => $chunk->images()->value('uuid'), 'name' => 'upload-1.png', 'original_name' => 'screenshot.png',
            'media_type' => 'image', 'revision' => 3, 'mark_count' => 2, 'comments' => 'Make these buttons bigger.',
        ], $asset);
        $this->tool('list_chunks', ['project_canonical' => $project->canonical])->assertDontSee('AI summary only.')->assertDontSee('image_url');
    }

    public function test_unknown_project_canonical_returns_the_standard_tool_error(): void
    {
        $this->reader('mcp-chunks-unknown');
        $this->tool('list_chunks', ['project_canonical' => 'zzzzzz'])
            ->assertOk()->assertJsonPath('result.isError', true)
            ->assertJsonPath('result.content.0.text', 'Project code not found. Ask the user for its canonical or use list_projects.')
            ->assertJsonMissingPath('result.structuredContent');
    }

    public function test_get_feedback_chunk_id_returns_the_same_shape_as_the_latest_batch(): void
    {
        $this->reader('mcp-chunks-open');
        $project = Project::factory()->create();
        $chunk = $this->completedChunk($project, '2026-12-05 10:00:00', [
            'comments' => 'Marked screenshot.', 'annotations' => [['tool' => 'rect', 'points' => [['x' => 0.1, 'y' => 0.1], ['x' => 0.2, 'y' => 0.2]]]],
            'annotated_path' => 'chunk-listing/open-marked.png',
        ]);
        Storage::disk('local')->put('chunk-listing/open-marked.png', 'annotated-bytes');
        $latest = $this->tool('get_feedback', ['project_canonical' => $project->canonical])->assertOk();
        $byId = $this->tool('get_feedback', ['project_canonical' => $project->canonical, 'chunk_id' => $chunk->uuid])->assertOk()->assertJsonPath('result.isError', false);

        $this->assertSame($latest->json('result.structuredContent'), $byId->json('result.structuredContent'));
        $this->assertArrayHasKey('review_token', $byId->json('result.structuredContent.chunk'));
        $this->assertSame(array_column($latest->json('result.content'), 'type'), array_column($byId->json('result.content'), 'type'));
        $this->assertContains('image', array_column($byId->json('result.content'), 'type'));
    }

    public function test_get_feedback_chunk_id_opens_an_older_chunk_while_the_latest_stays_newer(): void
    {
        $this->reader('mcp-chunks-older');
        $project = Project::factory()->create();
        $older = $this->completedChunk($project, '2026-12-05 10:00:00', ['comments' => 'Screenshot from earlier.']);
        $newer = $this->completedChunk($project, '2026-12-05 10:01:00', ['comments' => 'Recording from later.']);

        $this->tool('get_feedback', ['project_canonical' => $project->canonical])->assertJsonPath('result.structuredContent.chunk.id', $newer->uuid);
        $this->tool('get_feedback', ['project_canonical' => $project->canonical, 'chunk_id' => $older->uuid])
            ->assertOk()->assertJsonPath('result.isError', false)
            ->assertJsonPath('result.structuredContent.chunk.id', $older->uuid)
            ->assertJsonPath('result.structuredContent.chunk.images.0.comments', 'Screenshot from earlier.');
    }

    public function test_a_chunk_of_another_project_is_not_found_and_leaks_nothing(): void
    {
        $this->reader('mcp-chunks-leak');
        $project = Project::factory()->create();
        $other = Project::factory()->create();
        $foreign = $this->completedChunk($other, '2026-12-05 10:00:00', ['comments' => 'Private other project remark.']);

        $this->tool('get_feedback', ['project_canonical' => $project->canonical, 'chunk_id' => $foreign->uuid])
            ->assertOk()->assertJsonPath('result.isError', true)
            ->assertJsonPath('result.content.0.text', 'Chunk not found in this project.')
            ->assertJsonMissingPath('result.structuredContent')
            ->assertDontSee('Private other project remark.')
            ->assertDontSee($foreign->images()->value('uuid'));
    }

    public function test_a_draft_an_emptied_or_unknown_chunk_id_is_not_found(): void
    {
        $this->reader('mcp-chunks-missing');
        $project = Project::factory()->create();
        $other = Project::factory()->create();
        $draft = UploadChunk::factory()->create(['status' => 'draft']);
        UploadImage::factory()->create(['project_id' => $project->id, 'chunk_id' => $draft->id]);
        $emptied = $this->completedChunk($project, '2026-12-05 10:00:00');
        UploadImage::query()->where('chunk_id', $emptied->id)->update(['project_id' => $other->id]);

        foreach ([$draft->uuid, $emptied->uuid, (string) Str::uuid()] as $chunkId) {
            $this->tool('get_feedback', ['project_canonical' => $project->canonical, 'chunk_id' => $chunkId])
                ->assertOk()->assertJsonPath('result.isError', true)
                ->assertJsonPath('result.content.0.text', 'Chunk not found in this project.');
        }
    }

    public function test_chunk_id_and_after_chunk_together_are_refused(): void
    {
        $this->reader('mcp-chunks-both');
        $project = Project::factory()->create();
        $chunk = $this->completedChunk($project, '2026-12-05 10:00:00');

        $this->tool('get_feedback', ['project_canonical' => $project->canonical, 'chunk_id' => $chunk->uuid, 'after_chunk' => $chunk->uuid])
            ->assertOk()->assertJsonPath('result.isError', true)
            ->assertJsonPath('result.content.0.text', 'Use either chunk_id or after_chunk, not both.');
    }
}
