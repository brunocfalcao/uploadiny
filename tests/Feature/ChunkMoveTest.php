<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Project;
use App\UploadChunk;
use App\UploadImage;
use App\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChunkMoveTest extends TestCase
{
    use RefreshDatabase;

    public function test_moving_a_chunk_moves_only_this_projects_files_to_the_target_project(): void
    {
        $source = Project::factory()->create(['name' => 'Taxiny', 'slug' => 'taxiny-one']);
        $target = Project::factory()->create(['name' => 'Taxiny Archive', 'slug' => 'taxiny-two']);
        $other = Project::factory()->create(['name' => 'Bankiny', 'slug' => 'bankiny']);
        $chunk = UploadChunk::factory()->create(['upload_project_id' => $source->id, 'status' => 'complete']);
        $first = UploadImage::factory()->create(['project_id' => $source->id, 'chunk_id' => $chunk->id, 'comments' => 'Keep feedback']);
        $second = UploadImage::factory()->create(['project_id' => $source->id, 'chunk_id' => $chunk->id]);
        $untouched = UploadImage::factory()->create(['project_id' => $other->id, 'chunk_id' => $chunk->id]);

        $url = route('projects.chunks.move', [$source, $chunk]);
        $this->patchJson($url, ['project_id' => $target->id])->assertUnauthorized();

        $this->actingAs(User::factory()->create(['email' => 'chunk-move@example.test']));
        $this->patchJson($url, ['project_id' => $target->id])
            ->assertOk()
            ->assertExactJson([
                'moved_count' => 2,
                'project_name' => 'Taxiny Archive',
                'project_url' => route('projects.show', $target),
            ]);

        $this->assertDatabaseHas('upload_images', ['id' => $first->id, 'project_id' => $target->id, 'comments' => 'Keep feedback']);
        $this->assertDatabaseHas('upload_images', ['id' => $second->id, 'project_id' => $target->id]);
        $this->assertDatabaseHas('upload_images', ['id' => $untouched->id, 'project_id' => $other->id]);

        // Re-moving from the original project now reports 404 since no files remain there.
        $this->patchJson($url, ['project_id' => $target->id])->assertNotFound();
    }

    public function test_moving_a_chunk_rejects_drafts_and_is_idempotent_for_the_same_project(): void
    {
        $this->actingAs(User::factory()->create(['email' => 'chunk-move-edge@example.test']));
        $source = Project::factory()->create(['slug' => 'move-source']);
        $target = Project::factory()->create(['slug' => 'move-target']);

        $draft = UploadChunk::factory()->create(['upload_project_id' => $source->id, 'status' => 'uploading']);
        $draftImage = UploadImage::factory()->create(['project_id' => $source->id, 'chunk_id' => $draft->id]);
        $this->patchJson(route('projects.chunks.move', [$source, $draft]), ['project_id' => $target->id])->assertStatus(422);
        $this->assertDatabaseHas('upload_images', ['id' => $draftImage->id, 'project_id' => $source->id]);

        $completed = UploadChunk::factory()->create(['upload_project_id' => $source->id, 'status' => 'complete']);
        $image = UploadImage::factory()->create(['project_id' => $source->id, 'chunk_id' => $completed->id]);
        $this->patchJson(route('projects.chunks.move', [$source, $completed]), ['project_id' => $source->id])
            ->assertOk()
            ->assertJsonPath('moved_count', 0);
        $this->assertDatabaseHas('upload_images', ['id' => $image->id, 'project_id' => $source->id]);
    }
}
