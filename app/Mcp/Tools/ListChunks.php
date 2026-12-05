<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Project;
use App\Services\FeedbackReader;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
#[IsOpenWorld(false)]
class ListChunks extends Tool
{
    protected string $name = 'list_chunks';

    protected string $description = 'List the recent completed feedback chunks of a project, newest first, default 10 and at most 50. Each chunk has its id (pass it to get_feedback chunk_id to open it), uploaded_at, asset_count, and its assets with id, name, original_name, media_type, revision, mark_count and the exact comments. Image bytes and AI descriptions are not included. Only assets still assigned to this project count; drafts are excluded.';

    public function handle(Request $request, FeedbackReader $feedback): Response|ResponseFactory
    {
        $data = $request->validate([
            'project_canonical' => ['required', 'string', 'regex:/^[a-z]{6}\z/'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);
        $project = Project::query()->where('canonical', $data['project_canonical'])->first();
        if ($project === null) {
            return Response::error('Project code not found. Ask the user for its canonical or use list_projects.');
        }

        return Response::structured($feedback->chunks($project, (int) ($data['limit'] ?? 10)));
    }

    /** @return array<string, Type> */
    public function schema(JsonSchema $schema): array
    {
        return [
            'project_canonical' => $schema->string()->pattern('^[a-z]{6}$')->description('The project’s permanent six-letter lowercase code.')->required(),
            'limit' => $schema->integer()->min(1)->max(50)->description('How many recent completed chunks to list, newest first. Defaults to 10; maximum 50.'),
        ];
    }
}
