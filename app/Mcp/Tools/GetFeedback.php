<?php

declare(strict_types=1);

namespace App\Mcp\Tools;

use App\Project;
use App\Services\AgentImageContent;
use App\Services\AgentReportText;
use App\Services\FeedbackReader;
use App\Services\PrivacyReport;
use App\UploadImage;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;
use RuntimeException;

#[IsReadOnly]
#[IsOpenWorld(false)]
class GetFeedback extends Tool
{
    protected string $name = 'get_feedback';

    protected string $description = 'Read the latest completed feedback batch with exact comments, compact marks, revisions, and authenticated media URLs. Marked screenshots include their annotated image by default; include_annotated_images false omits those images. Set image_width (e.g. 900) for smaller images and include_descriptions false to omit AI context. Pass the last chunk UUID as after_chunk to return only a newer completed batch; chunk: null means none. An unavailable cursor returns an error. Pass chunk_id (a chunk UUID from list_chunks) instead to open that exact completed chunk in the same shape; it cannot be combined with after_chunk. App Privacy Reports (media_type privacy_report) always include their text inline, up to 48 KiB each and 64 KiB per response, with an explicit note when text was cut. Comments and callout notes are the primary instructions. If settling is true, wait 30-60 seconds and fetch again before acting. Asset order is not the owner’s numbering; rely on comment text.';

    /** Combined inline App Privacy Report text allowed in one response. */
    public const REPORT_TEXT_BUDGET_BYTES = 65536;

    public function handle(Request $request, FeedbackReader $feedback, AgentImageContent $images, AgentReportText $reports): Response|ResponseFactory
    {
        $data = $request->validate([
            'project_canonical' => ['required', 'string', 'regex:/^[a-z]{6}\z/'],
            'after_chunk' => ['sometimes', 'uuid'], 'chunk_id' => ['sometimes', 'uuid'], 'include_descriptions' => ['sometimes', 'boolean'],
            'include_annotated_images' => ['sometimes', 'boolean'], 'image_width' => ['sometimes', 'integer', 'min:1', 'max:4096'],
        ]);
        if (isset($data['chunk_id'], $data['after_chunk'])) {
            return Response::error('Use either chunk_id or after_chunk, not both.');
        }
        $project = Project::query()->where('canonical', $data['project_canonical'])->first();
        if ($project === null) {
            return Response::error('Project code not found. Ask the user for its canonical or use list_projects.');
        }
        $includeDescriptions = (bool) ($data['include_descriptions'] ?? true);
        if (isset($data['chunk_id'])) {
            $metadata = $feedback->chunk($project, $data['chunk_id'], $includeDescriptions);
            if ($metadata === null) {
                return Response::error('Chunk not found in this project.');
            }
        } else {
            $metadata = $feedback->latest($project, $includeDescriptions, $data['after_chunk'] ?? null);
        }
        if ($metadata['chunk'] === null) {
            return Response::structured($metadata);
        }
        $imageIds = ($data['include_annotated_images'] ?? true) ? array_column(array_filter($metadata['chunk']['images'], static fn (array $asset): bool => $asset['media_type'] === 'image' && $asset['mark_count'] > 0 && $asset['annotated_image_url'] !== null), 'id') : [];
        $reportIds = array_column(array_filter($metadata['chunk']['images'], static fn (array $asset): bool => $asset['media_type'] === 'privacy_report'), 'id');
        if ($imageIds === [] && $reportIds === []) {
            return Response::structured($metadata);
        }
        $assets = UploadImage::query()->where('project_id', $project->id)->whereIn('uuid', [...$imageIds, ...$reportIds])->orderBy('id')->get();
        $content = [Response::json($metadata)];
        $reservedBytes = 0;
        $reportBudget = self::REPORT_TEXT_BUDGET_BYTES;
        foreach ($assets as $asset) {
            if ($asset->isPrivacyReport()) {
                $report = $reports->read($asset, min(PrivacyReport::AGENT_TEXT_LIMIT_BYTES, $reportBudget), $reservedBytes);
                $content[] = Response::text($report['note']);
                if ($report['text'] !== null) {
                    $content[] = Response::text($report['text']);
                }
                $reportBudget -= $report['bytes'];
                $reservedBytes += $report['bytes'] * 6;

                continue;
            }
            try {
                $bytes = $images->read($asset, 'annotated', isset($data['image_width']) ? (int) $data['image_width'] : null, $reservedBytes);
                $content[] = Response::text('Annotated screenshot for asset '.$asset->uuid.'.');
                $content[] = Response::image($bytes['data'], $bytes['mime_type']);
                $reservedBytes += strlen($bytes['data']) * 6;
            } catch (RuntimeException $error) {
                $content[] = Response::text('Annotated screenshot unavailable for asset '.$asset->uuid.': '.$error->getMessage());
            }
        }

        return Response::make($content)->withStructuredContent($metadata);
    }

    /** @return array<string, Type> */
    public function schema(JsonSchema $schema): array
    {
        return [
            'project_canonical' => $schema->string()->pattern('^[a-z]{6}$')->description('The project’s permanent six-letter lowercase code.')->required(),
            'after_chunk' => $schema->string()->description('Last reviewed chunk UUID. Return the latest batch strictly newer by completion time, then ID. No new batch returns chunk: null. Deleted, draft, or other-project cursors return an error; omit to reset. Does not track edits within the same batch. Cannot be combined with chunk_id.'),
            'chunk_id' => $schema->string()->description('UUID of one completed chunk of this project, as listed by list_chunks. Returns exactly that chunk in the same shape as the latest batch. Unknown, draft, other-project or emptied chunks return an error. Cannot be combined with after_chunk.'),
            'include_annotated_images' => $schema->boolean()->description('Include annotated screenshot image content when marks and a saved annotated image exist. Defaults to true. Videos use get_recording_frames.'),
            'image_width' => $schema->integer()->min(1)->max(4096)->description('Maximum inline image width in pixels, e.g. 900. Preserves aspect ratio; never upscales. Omit for exact stored bytes.'),
            'include_descriptions' => $schema->boolean()->description('Include AI description and its status, error, and model. Defaults to true.'),
        ];
    }
}
