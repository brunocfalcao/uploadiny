# uploadiny.test — Project Guidance

Shared project instructions for Codex and Claude.

## Purpose and boundaries

Private product-feedback workspace with projects, upload chunks, image annotation, comments, and authenticated agent retrieval. Browser uploads, device uploads, image access, and agent access have distinct authentication and token abilities.

## Documentation

Start at the repository `README.md`. When the sibling documentation checkout is available, continue at `../docs/upload/README.md`, then read the relevant architecture, product, and feature documents. Verify their claims against this checkout.

## Working rules

- Address Bruno directly and use concise caveman full communication; code, commits, and PR descriptions remain professional language.
- Read relevant source, callers, configuration, tests, and scoped instructions before editing. Current code wins over unsupported documentation; planned and historical behavior must be labeled.
- Follow the closest working implementation. Keep changes within Bruno's requested product behavior; preserve unrelated dirty work and user data.
- Bruno owns product decisions. The agent owns technical choices. Ask about material product ambiguity, not class names or file placement.
- Never commit, push, deploy, send messages, or perform destructive operations unless the task authorizes them. Never expose credentials.
- Run the smallest relevant existing executable checks. Ordinary implementation defers new coverage to the release pass; authentication, privacy, billing, data integrity, concurrency, and production regressions require immediate coverage. Do not claim browser/device/provider acceptance without observing it.
- Resolve shared `do` workflows from `~/Herd/.dynamic-commands/` freshly. Read applicable global rules and project/nested instructions. Keep handoffs concise and outcome-first.

## Verification policy

This policy is shared by both agent entrypoints and governs conflicting generated defaults.

- During development, run new/changed tests and existing tests covering the changed behavior. Widen to callers, related paths, or the full suite when scope, failures, or unresolved risk warrant it; no separate go-ahead is needed.
- New coverage follows the existing critical-scope rule above and any explicitly invoked workflow. Ordinary coverage gaps belong to the release pass.
- Run Laravel Pint, PHPStan/Larastan, linters, and formatters only when Bruno requests them. Frontend asset builds remain required after frontend changes.
- Explicitly invoked `*-release-*` dynamic commands retain their mandatory full test suite and Laravel Pint requirements; the invoked command defines its release scope.

## Dependency contract

Manifest requirements: PHP `^8.2`, `laravel/framework` `^12.0`. Exact resolved versions come from `composer.lock`; runtime versions require a fresh check.

## PHP and Laravel conventions

- Laravel Boost's composed, version-specific guidelines live in `.ai/boost-guidelines.md`. `config/boost.php` keeps `boost:install` and `boost:update` from writing into the shared instruction pointers. Read that file before relying on a framework or package API.

- Verify installed package versions from Composer/Boost before choosing APIs. Use current documentation for those versions and activate relevant installed skills.
- Prefer project-aware Boost tools when available. Read `.ai/rules/index.md` and applicable rule files before entering an affected area. Record durable rules only when Bruno asks.
- Follow sibling file structure, naming, types, casts, and observer patterns. Use explicit PHP types and curly braces; useful PHPDoc replaces redundant inline commentary. Do not create abstractions, dependencies, or base directories without a task reason.
- Reuse existing Blade/Livewire components and frontend conventions. Build assets after frontend changes. Livewire actions preserve the same validation and authorization boundaries as HTTP requests.
- Use the existing test runner and factory states; never convert or remove tests merely because a generic guideline names a different runner. Read the applicable testing skill before authoring coverage.
- Follow the verification policy above for formatters and static analysis; it overrides conflicting generated defaults in `.ai/boost-guidelines.md`. Herd serves local Laravel sites; do not launch a second web server to verify a Herd-served app.
- Schema changes retain existing column attributes and relationships. Do not introduce cascading deletes. Preserve existing queue, notification, and shared-package ownership.

## Project constraints

- Screenshot descriptions use the dedicated OpenClaw `uploadiny` agent, `openai/gpt-6-luna`, low effort (GPT-6.1 Sol until v0.16.1), and the existing subscription OAuth login. `VisionDescription` sends only its oriented, bounded JPEG preview on stdin to the root-owned `bin/uploadiny-vision.py` bridge, run as `olloma-agent` through an exact-command sudoers grant. Each call sends the image attached to one fresh `uploadiny` session on the host's shared OpenClaw gateway (`openclaw-gateway.service`, owned by Olloma's `scripts/openclaw-host/`, from Olloma v4.35.0) over loopback, with the token and port from `/home/olloma-agent/.openclaw/gateway.json`; the image is never written to disk and no OpenClaw process starts per image. Do not route the image through the agent's `view_image` tool: Luna at low effort then never receives the picture and describes unrelated images. The gateway reply does not name the answering model, so the bridge refuses a gateway configuration whose `uploadiny` agent is not `openai/gpt-6-luna` at low effort, accepts only one complete answer from that agent, fails closed when the gateway is unavailable, and sanitizes failures. Existing agents retain their prior permissions. OpenClaw session records follow its own retention policy. Do not restore direct API-key fallback or expose OAuth credentials to PHP. Production application activation remains a release step.
- Phone feedback (non-blank comments on `api.chunks.append` only; the website's `chunks.append` and editor are never corrected) queues `CorrectUploadComments`. `CommentCorrection` sends only the feedback text and project name/description through the root-owned `bin/uploadiny-correct.py` bridge (same gateway, `uploadiny` agent, `gpt-6-luna` low-effort route checks as the screenshot bridge) to fix spelling, grammar and dictation mishearings. The job replaces the text without confirmation under a row lock, bumping `feedback_revision`, only if comments and revision are unchanged since queueing. Bruno chose on 11 November 2026 not to keep the original dictated text. Any error or implausible output fails closed and leaves the text untouched. Release activation: install the bridge at `/usr/local/libexec/uploadiny-correct.py` (root-owned, 0755) and add an exact-command sudoers grant for the app user to run it as `olloma-agent` with no arguments; until then every correction fails closed.
- Website status and workspace notices use a shared fixed toast region outside page layout. Arrival and deletion notices expire after six seconds; persistent warnings remain dismissible. Notifications must never resize the gallery or editor.
- The browser editor refreshes its current chunk's ordered file UUIDs every eight seconds while visible and when the tab becomes visible. Membership updates retain the current image and unsaved feedback; an unavailable current file advances to a surviving neighbour only when clean. Dirty feedback remains visible until the owner chooses to leave. This browser-only metadata endpoint excludes drafts and other projects' files.
- Browser history invalidates pending image requests even before the editor opens. Unavailable direct links reconcile chunk membership and restore a surviving active URL or the gallery. Thickness pointer gestures preview live and create one undo step; cancellation restores the prior width. Recording preview observers disconnect before gallery replacement is rebound. Desktop interactive controls retain a 40px minimum and touch controls a 44px minimum. Browser Back and history moves also invalidate a file request that is still loading or decoding, so a late response never reopens the editor. Callout resize handles keep their 12px look; their invisible grab areas (40px desktop, 44px touch) sit outside the box so the eight regions never overlap, and `callout-handles.test.js` measures this from the stylesheet. Choosing or adding a note clears any earlier mark selection (and picking a mark hides the note editor), so Delete only acts on what is selected. The move/copy destination list loads only when that section is opened. Cancel during draft creation never aborts the start request: the page is freed at once and a draft that arrives late is deleted; a start that never answers keeps the one-day cleanup.
- The website's “Delete all Chunks” action clears all published and draft feedback in the current project, including private files and annotations, while retaining the project and assets assigned elsewhere. It uses the same transactional, recoverable file deletion as project deletion.
- Preserve private storage, Sanctum-only API authentication, phone/agent ability separation, complete/draft chunk transitions, feedback revisions, and moved-image deletion behavior. API token and Share Extension changes require immediate security coverage. Keep the mobile Keychain and native Share Extension contracts aligned with the server.
- Agent API access is managed at `/agent-access`. Backoffice keys read feedback, authorize explicit completed-chunk deletion through MCP, and remain nonexpiring until rotated or revoked; the CLI preserves its explicit lifetime option. Both use `AgentAccess` and the same protected credential file. Project canonicals are generated six-letter codes, stay stable across name/slug changes, and select feedback at `/api/feedback/{project:canonical}`. Shipped migration files are immutable; `uploadiny:recover-canonicals` explicitly repairs an interrupted older SQLite backfill, preserving assigned codes and recording completion in one transaction. Keep slug-based browser/mobile routes compatible.
- The remote MCP endpoint `/mcp` uses the same dedicated agent Sanctum abilities and key as the agent API. `routes/ai.php` registers six tools: project discovery, recent completed chunk listing, latest or chosen completed feedback, private screenshot content, timestamped recording frames, and explicit completed-chunk deletion. `delete_chunk` requires the pinned chunk UUID, project canonical, and review_token from the reviewed feedback; changed contents require renewed review and consent. Deletion preserves assets assigned elsewhere and uses `WorkspaceDeletion` staged-file rollback. Committed deletions retain staged-file cleanup intents until removal succeeds; the scheduler retries these every minute. The shared `do uploadiny` command retains reviewed chunk identity and review_token and never deletes automatically. REST remains read-only for the agent; MCP deletion uses the existing agent key without changing its stored abilities. `FeedbackReader` keeps REST and MCP payloads aligned. `laravel/mcp` must remain a production dependency. Recording frames require FFmpeg, configured through `services.uploadiny.ffmpeg_binary` / `UPLOADINY_FFMPEG_BINARY`; the web process must be able to execute it. `uploadiny:mcp-smoke` verifies the configured application with disposable fixtures and credentials; its URL must target the same database. Keep HTTPS verification enabled, supplying the trusted local CA when needed.
- App Privacy Reports (`.ndjson` exported from iPhone Settings) are accepted only on the phone append path `api.chunks.append`; website and one-shot uploads stay image/video only. `PrivacyReport::accepts` requires the client extension `ndjson`, a sniffed text MIME (`application/x-ndjson`, `application/json`, `text/plain`, JSON Lines variants) and no NUL byte. Accepted reports store `mime_type` `application/x-ndjson` (`UploadImage::PRIVACY_REPORT_MIME_TYPE`), `media_type` `privacy_report`, and `description_status` `not_applicable`; no migration was needed. Reports refuse drawing, annotated images, AI descriptions, and recording frames, but support written feedback, duplicate, copy, move, and deletion. The website reads them through `/images/{image}/report` in 200-entry pages, showing unparseable lines raw and escaped; downloads are always attachments with nosniff and a sandbox CSP. MCP `get_feedback` and `get_asset` return report text inline, capped at 48 KiB per report and 64 KiB per `get_feedback` response, with an explicit truncation note and the authenticated download URL. REST stays URL-based.

## Code map

Agent retrieval options: `get_feedback` includes saved annotated screenshots
with marks by default (`include_annotated_images: false` disables inline media).
`image_width` on `get_feedback` and `get_asset` returns temporary resized PNGs
without upscaling or changing private originals; retain decoded-image and
combined-response memory checks. All three feedback/media read tools accept
`include_descriptions: false` to omit AI metadata without altering stored
descriptions or review-token contents. `after_chunk` on MCP and agent REST
feedback returns only the latest completed batch newer than that project-scoped
UUID, ordered by completion/legacy creation time then ID. Unavailable cursors
fail clearly; no newer batch returns `chunk: null`. Cursors do not detect edits
or append operations in the same batch. REST also accepts
`include_descriptions=0`; inline media remains MCP-only.

`routes/web.php`, `routes/api.php`, `routes/console.php`, `bootstrap/app.php`, `bootstrap/providers.php`, `app/Services/`, `app/Http/Controllers/`, `mobile/`, `tests/`. Inspect these entrypoints and their actual callers for the area being changed.

## Verification

Deletion writes a private original-to-staged recovery journal before moving
files. The journal lock keeps reconciliation away from active deletions;
committed database intents own removal, while interrupted transactions restore
files still referenced by surviving images. The minute cleanup schedule retries
both paths and leaves unowned staging files untouched. Superseded annotated
images also get a cleanup intent in the feedback transaction. Read-only
`php artisan uploadiny:cleanup-status` shows backlog age and retry progress
without paths or feedback. Deploy the additive recovery-details migration
before this code.

New uploads, copies, duplicates, and drawing replacements register their fresh
private destinations in `writing/` journals before writing bytes. Operation
locks protect uncommitted writes; reconciliation removes only journal-owned
paths without surviving image references. Cleanup removes recovery metadata
before its manifest, releases the lock before retiring its pathname, and uses
atomic empty-directory removal. Referenced and unlisted siblings survive.
Agent-key rotation and revocation retain a protected 0600 recovery record and
the same connection-owned cache lease through the outermost database commit or
rollback, including nested savepoint rollbacks; interrupted operations restore the key
matching a surviving token or finish revoked-file cleanup. Scheduler recovery
does not wait on an active agent-key cache lease; an interrupted lease expires
after at most ten minutes. The scheduler overlap mutex expires after five minutes.
An interruption between recovery-directory creation and publishing its lock or
journal may retain an empty, unclaimed directory. This preparation gap owns no
private bytes; recovery deliberately leaves it alone because an active writer
can occupy the same gap. Directory location or emptiness never proves ownership.
Recovery reconciliation begins only for published journals; unpublished lock-only preparations remain with their creators. Both journal owners share metadata and inode-lock mechanics through `RecoveryJournal`, while retaining their separate ownership and cleanup rules.
The upload-number high-water mark is published only after the temporary counter
has been fully written and verified. Publication failures retain its previous
value. An absent marker recovers surviving issued filenames and row IDs; deleted historical numbers still require a trusted high-water counter backup. A malformed saved counter requires recovery from trustworthy numbering
evidence before uploads or copies resume.
The existing cleanup-status fields remain; `orphan_recovery` separately reports
pending count, oldest age, attempts, deferred count, and last attempt without
private paths, credentials, or feedback. `writing_recovery` separately reports
new-file recovery count, age, attempts, deferred work, active leases, and last
attempt. Its progress sidecars are best-effort diagnostics and never gate a
healthy upload; cleanup retires owned sidecars before their journal. Status
sampling tolerates retiring journals and malformed timestamps without changing
recovery ownership.

The existing same-connection database queue stores draft-cleanup and description
job records in the transaction that publishes their state. Changing the queue
backend or its database connection requires reviewing that atomic handoff.

Phone API completion returns acknowledgements for newly uploaded assets only,
including saved comments and the final merged chunk UUID. Website completion
and authenticated agent feedback retain their full image collections. Agent
key rotation and revocation share one cache lock covering the entire managed
credential operation; CLI and backoffice must use the same shared cache store.
Initial personal-account provisioning also uses a shared-cache lock across its
existing account guard, optional credential-file write, and account creation.
The Share Extension resolves draft-start success, authentication failure, and
request failure through a Foundation lifecycle helper; closing never presents
sign-in after a 401. Optional preference/project Keychain write failures emit
sanitized diagnostics and do not prevent a successful upload. Native compiler
fixtures use disposable module caches. UIKit dismissal and physical Share Sheet
acceptance remain separate from the Foundation fixture and source typechecks.

On 11 October 2026, a local synthetic five-second 4K recording returned all five
exact timestamps in a roughly 264 KB serialized MCP response: 1.8 seconds normally
and 21.9 seconds with a controlled four-second delay per extraction; peak PHP
memory grew by 4.5 MiB through serialization. This is local measurement, not a
production latency guarantee. Recording retrieval keeps the existing per-frame
timeout and returns all requested frames or its existing safe error. No aggregate
deadline or partial-result policy applies; Bruno confirmed this on 12 October 2026.

Available entrypoints: `composer test`, `composer quality`, `npm run build`, `npm run test`. Choose the narrowest relevant check; a listed full-suite, build, install, or packaging command is not an instruction to run it for every edit. Inspect test environment and side effects first.

Orientation examples read: `app/Http/Controllers/AgentController.php`, `tests/Feature/ApiAccessTokenTest.php`. Re-read the closest example for the actual task rather than copying an unrelated one.

## Keep this file current

Please update `PROJECT.md` whenever project guidelines, architecture, workflows,
or verified constraints change. Correct documentation that is not supported by
current codebase evidence; codebase wins. Distinguish implemented behavior from
plans and historical records. Keep `AGENTS.md` and `CLAUDE.md` as thin pointers
to this shared file so Codex and Claude follow the same project guidance.

## Reliability repairs — v0.16.4, shipped in v0.17.0

Screenshot previews shrink before EXIF rotation and check concurrent allocation
budgets; insufficient memory returns a safe description failure. Late job-failure
callbacks preserve ready and non-applicable descriptions.
Private JSON responses use `private, no-store`, including authentication errors.
Report readers cache only derived counts for one hour, keyed by the opened local
original's path and file identity. Replaced/deleted files do not reuse those counts;
cache failure retains streaming. Originals remain immutable through application flows.
UI fonts are bundled locally at the established weights with their OFL notices.

Description retries carry a persisted attempt identity so late callbacks and provider results cannot overwrite a newer attempt. Apply `2026_11_09_180000_add_description_attempt_to_upload_images` before deploying this job code or restarting workers; legacy queued jobs remain valid only for rows without a newer attempt. This additive migration has been exercised in isolated tests, not applied to production.
