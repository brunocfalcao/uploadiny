# Uploadiny

Uploadiny is a private workspace for product-feedback screenshots, recordings
and iPhone App Privacy Reports. It groups uploads into project chunks, lets
the owner annotate screenshots and comment on each asset, and exposes the
latest completed chunk to an authenticated coding agent.

The Laravel website and API live at the repository root. The Expo iPhone app
and Share Extension live in [`mobile/`](mobile/); the extension sends uploads
to `https://uploadiny.com/api`.

## Product behavior

- The Share Extension previews screenshots and recordings before upload, with
  independent feedback per asset, thumbnail navigation, and a review screen.
  It verifies each saved remark before publishing the group.
- Browser and Share Extension uploads create a draft chunk, append each image,
  and publish only after every expected image arrives.
- Originals and annotated PNGs are private. Browser image routes require an
  authenticated session; `/api` accepts only Laravel Sanctum bearer tokens,
  never a browser session or a global static key.
- The Share Extension signs in once over HTTPS and stores only its limited
  `projects:read`/`uploads:write` token in the device-only Keychain. It never
  stores a password or embeds a usable credential in the app.
- The coding-agent token is separate. It reads project feedback and also
  authorizes explicit completed-chunk deletion through MCP. The
  backoffice’s **Agent API access** page generates, copies, rotates, or revokes
  it without disconnecting the iPhone. Keys generated there do not expire;
  rotation immediately invalidates previous agent keys. The private
  `uploadiny:agent-token` command also rotates or revokes the same credential
  without exposing it in output (its default lifetime remains 90 days).
- Every project has a unique, permanent six-letter `canonical`, displayed as
  its **Project code**. Existing projects receive codes during migration.
  Agents retrieve the latest completed batch using
  `GET /api/feedback/{canonical}` with the agent bearer key. Agent REST
  access remains read-only. Existing
  project URLs and slug-based API endpoints remain available.
- Projects retain current images when images are moved. Deleting a project
  removes only the images still assigned to it.
- Feedback stores normalized drawings, comments, annotated images, and a
  revision number so stale editor writes are rejected. Keyboard users can add
  and select annotations without a pointer.
- Vision descriptions run asynchronously on the database queue. Pending or
  failed descriptions never block feedback or retrieval. Queue failure keeps
  the published upload and leaves a retryable description.

Screenshot descriptions use the dedicated OpenClaw `uploadiny` agent with
`openai/gpt-6-luna` and low reasoning effort, through Bruno's existing ChatGPT
subscription login. The application sends only its prepared JPEG preview to
the local bridge; owner comments and drawings stay outside the description
prompt. There is no direct OpenAI API-key fallback.

The production bridge source is `bin/uploadiny-vision.py`. Install it
root-owned with mode 0755 at `/usr/local/libexec/uploadiny-vision.py`, with a
sudoers rule allowing the application user to run only that exact command,
without arguments, as `olloma-agent`. `UPLOADINY_VISION_BINARY` selects the
installed bridge, and `UPLOADINY_VISION_TIMEOUT` bounds the application call.
Its 80-second default stays above the bridge's 75-second gateway wait and below
the existing 90-second description-job timeout and 120-second database queue
retry window.

Each call sends the image, attached to the request, to a fresh `uploadiny`
session on the host's always-on shared OpenClaw gateway
(`openclaw-gateway.service`, owned by Olloma's `scripts/openclaw-host/`) over
loopback, using the gateway token and port from
`/home/olloma-agent/.openclaw/gateway.json`. The image is never written to disk
and no OpenClaw process is started per image. OpenClaw's agent session records
remain governed by its own storage policy. The bridge fails closed while the
gateway is unavailable.

The gateway's reply names the agent, not the model that answered, so before
every call the bridge refuses a gateway configuration whose `uploadiny` agent is
not `openai/gpt-6-luna` at low effort. It accepts only one complete, non-empty
answer from the `uploadiny` agent. Attaching the image matters: through the
agent's `view_image` tool, Luna at low effort did not receive the picture and
described unrelated images (measured 2026-11-06). Existing agents retain their
prior tool permissions. OAuth credentials remain in OpenClaw's credential store.

## Local development

Requirements: PHP 8.5, Composer, Node.js, and SQLite. Copy `.env.example` to
`.env`, configure only local credentials, then install the locked dependencies:

```sh
composer install
npm ci
touch database/database.sqlite
php artisan key:generate
php artisan migrate
npm run build
```

Create the private account with `php artisan uploadiny:account`, then run a
database queue worker with `php artisan queue:work` while testing vision jobs.
Run the Laravel scheduler (locally, `php artisan schedule:work`) to retry
committed staged-file cleanup each minute. Deployment must apply the new
failed-job and staged-cleanup migrations and keep the scheduler active.

## MCP access

The Laravel MCP server is served at `/mcp` over HTTP. Locally, use
`https://uploadiny.test/mcp`; after deployment, use `https://uploadiny.com/mcp`.
Configure the client with the backoffice's Agent API access key as an
`Authorization: Bearer` header. Rotating or revoking that key immediately
changes both REST and MCP access. Phone keys and browser sessions cannot use
the MCP server.

The server exposes six tools:

- `list_projects`: discover project names and their six-letter codes.
- `list_chunks(project_canonical, limit)`: list recent completed batches,
  newest first (10 by default, 50 at most), with each asset's ID, name, type,
  revision, mark count and exact comments, but no image content.
- `get_feedback(project_canonical, chunk_id)`: retrieve the latest completed
  batch, or the exact batch named by `chunk_id`,
  including exact comments, annotations, asset IDs, feedback revisions, and
  the `review_token` identifying those reviewed contents. Marked screenshots
  include their saved annotated image in this same call by default, labeled
  with the asset UUID. Set `include_annotated_images: false` for metadata only.
  Missing or unsafe inline images return an explanation alongside the feedback;
  private media URLs remain available.
- `get_asset(asset_id, variant)`: inspect the original or annotated screenshot
  as image content. Original recordings return metadata and a private download
  URL instead; that URL requires the same bearer key. Images that cannot
  safely fit the PHP inline-response memory budget return a safe error with
  this authenticated original-download link; originals remain intact.
- `get_recording_frames(asset_id, timestamps)`: inspect up to five JPEG frames
  at specified seconds, with the original feedback alongside them. Omitting
  timestamps returns the first frame. Frames stay within 1280 pixels per side
  without upscaling and are not saved as new assets.
- `delete_chunk(project_canonical, chunk_id, review_token)`: permanently delete the exact
  completed feedback chunk's assets currently in that project, including
  comments, annotations, and private files. Assets moved elsewhere survive;
  the shared chunk record survives while other projects still have assets.
  The tool uses the same agent key and is marked destructive. Call it only
  after the owner explicitly requests deletion, retaining the reviewed UUID
  and `review_token` rather than selecting a newer upload. If files, notes,
  annotations, or descriptions changed after review, review the updated
  chunk and obtain fresh explicit cleanup consent.

For cheaper screenshot inspection, pass `image_width: 900` to `get_feedback`
or `get_asset`. Resized PNGs preserve aspect ratio and transparency, never
upscale, and do not change stored files. Omitting width preserves exact stored
bytes. Width accepts integers from 1 to 4096; decoding and combined batch
responses retain the safe inline memory budget.

Pass `include_descriptions: false` to `get_feedback`, `get_asset`, or
`get_recording_frames` to omit the AI description, status, error, and model.
Owner comments and marks remain intact. Descriptions are still generated and
stored; this option only controls retrieval. Review tokens still identify the
full stored feedback, including descriptions.

Remember the returned `chunk.id` and pass it as `after_chunk` on a later
`get_feedback` call. The tool returns the latest completed batch strictly newer
than that cursor, using completion time (creation time for legacy rows), then
database ID to break ties. `chunk: null` means no newer batch. This is a
client-held batch cursor, not a shared seen marker or a history feed. It does
not detect edits or appended assets in the same batch. Deleted, draft, and
other-project cursors return an error; omit the cursor to establish a new one.
Both agent REST feedback routes also accept `after_chunk` and
`include_descriptions=0`, with the same metadata and cursor behavior. Inline
images and resizing are MCP options.

`do uploadiny <request>` uses the shared command at
`~/Herd/.dynamic-commands/uploadiny.md` to select a project, inspect its latest
feedback, and implement requested changes. An explicit follow-up such as
`do uploadiny delete the chunk, all good` deletes the pinned reviewed chunk.
The command prefers connected MCP tools and supports authenticated HTTPS MCP
calls when the client has not registered the server. Client credentials must
be configured separately; the command never issues or rotates keys.

Recording inspection requires FFmpeg on the application server. Set
`UPLOADINY_FFMPEG_BINARY` to its executable path when the web process cannot
find `ffmpeg` on its PATH. Client configuration and provider acceptance must
be checked separately from server verification; no OAuth flow is provided.

Run `php artisan uploadiny:mcp-smoke` against the configured `APP_URL` to check
real HTTP authentication, initialization, all tools, image/frame delivery,
and revocation. It requires an existing private account and working FFmpeg,
uses temporary projects, assets, and five-minute keys, and cleans its fixtures
on exit without rotating the managed key. The URL must point to this same
application and database. For Herd HTTPS trust, pass
`--ca="/Users/falcaob/Library/Application Support/Herd/config/valet/CA/LaravelValetCASelfSigned.pem"`;
certificate verification remains enabled.

## Upload and history recovery

The browser uses 30-second control requests and ten-minute file/publication
requests, matching the iPhone limits. Cancel stops the active transfer and
cancels its unpublished draft, including a draft whose start response arrives
after Cancel was pressed. A lost final response asks the owner to check
the project before uploading again; completed groups cannot be cancelled.
The iPhone requires a successful current-project last-upload lookup in append
mode. A failed lookup offers retry and retains prepared media and notes.
Multipart staging runs on a serial background worker; each sent multipart
copy is removed while review originals remain available for sign-in/retry.

The gallery pages 24 completed chunks and fetches full feedback when a file
opens. Direct links to older files retain navigation within their chunk.
Transfer choices load only when the owner opens “Move or copy this file”, are
reused within the page and are invalidated after changes.
Recording posters retain at most 8 MiB of decoded data-URL string storage in
an LRU cache; expired posters can be regenerated from the private original.

## Verification

```sh
php artisan test --compact
python3 -B -m unittest discover -s tests/Unit -p 'test_openclaw_*_bridge.py'
npm test
npm run build
composer run quality
```

`composer run quality` runs PHPStan, PHP Insights code metrics, and Composer's
locked dependency advisory check. PHP Insights 2.12 is pinned because its
newer release conflicts with this project's PHPUnit dependency. PHPMD is not
part of the enforced gate: its current release emits PHP 8.5 deprecations into
its own report stream.

For iPhone source checks, run these from `mobile/`:

```sh
npm ci
npm run typecheck
npm run test:share-extension
npm run doctor
```

## Release targets

The public source repository is
[`brunocfalcao/uploadiny`](https://github.com/brunocfalcao/uploadiny). The
production website is `https://uploadiny.com`; its database, private storage,
queue state, environment, and application identity are persistent production
state and are never copied from a local checkout.

`v0.14.2` (`4565de4687`) completed FAST shipping on 10 October 2026 at
22:46:44 UTC in 105 seconds. Its completed receipt records website/API proof
and signed physical iPhone 0.14.2 build 34 installation, launch, and running
process proof.

`v0.14.3` (`3ac2c014ef`) completed FAST shipping on 11 October 2026 at
12:30:40 UTC in 105 seconds. Its matching completed receipt records website/API
proof and signed physical iPhone 0.14.3 build 35 installation, launch, and
running-process proof. It makes new
private-file writes and agent-key changes recoverable after interruption,
keeps cleanup safe around unrelated files, and repairs browser/editor and
Share Extension lifecycle edges. Expo SDK 57 dependencies align to
`expo` 57.0.27, `expo-sharing` 57.0.22, and React Native 0.86.3.

No migrations or new environment keys are required. Manual browser, Share
Sheet, Keychain persistence, and VoiceOver acceptance remain separate.
`v0.14.4` (`e18bc0f788`) completed FAST shipping on 12 October 2026 at
21:45:48 UTC in 117 seconds. Its completed receipt records website/API proof
and signed physical iPhone 0.14.4 build 36 installation, launch, and
running-process proof. It refreshed deployment documentation and kept existing
runtime behavior and dependencies. Recording retrieval retains its per-frame
timeout and returns all requested frames or its existing safe error.

`v0.15.1` (`0e0f923e21`) completed FAST shipping on 25 October 2026 at
17:33:23 UTC. The matching completed run records 34,422 seconds of elapsed time,
website/API verification, and signed physical
iPhone 0.15.1 build 38 installation, launch and running-process proof. It added
App Privacy Report sharing/readable reports and restored screenshot descriptions
with the configured `gpt-5.4-nano` default.

`v0.15.2` (`7852ab2bd4`) completed FAST shipping on 27 October 2026 at
22:17:48 UTC in 129 seconds. Its matching completed receipt records website/API
verification and signed physical iPhone 0.15.2 build 39 installation, launch,
and running-process proof. It shipped the recovery, queue-handoff, editor,
orientation, canonical-recovery and Share Extension reliability repairs.

The release candidate is **v0.18.0, candidate, not deployed**, with iPhone
version **0.18.0 build 48**. It adds the MCP `list_chunks` tool and the
`get_feedback` `chunk_id` option described above, so a coding agent can see
and open recent completed chunks, not only the newest one. No migration, new
environment key or dependency change is required.

`v0.17.2` (`bc6b5a40e1`) completed FAST shipping on 5 December 2026 at
16:06:25 UTC in 2,313 seconds. Its matching completed receipt records
website/API verification and signed physical iPhone 0.17.2 build 47
installation, launch, and running-process proof. It shipped five workspace UX
fixes plus routine Composer lock updates (`laravel/framework` 12.75.0,
`laravel/sanctum` 4.5.0, `laravel/mcp` 1.3.0): a **Move to another project**
button and modal in the file preview, plain Left/Right arrow-key navigation
between files in preview, drag-and-drop from gallery upload cards onto sidebar
projects (`PATCH /projects/{project}/chunks/{chunk}/project`), styled CSS
confirmation dialogs replacing all native browser `confirm()` popups, and
hiding top-right project header actions while previewing a file.

`v0.17.1` (`f98c1501a2`) completed FAST shipping on 29 November 2026 at
01:17:34 UTC in 133 seconds. Its matching completed receipt records website/API
verification and signed physical iPhone 0.17.1 build 46 installation, launch,
and running-process proof. It shipped the verified overnight-scan repairs:
Back pressed while a file is still loading no longer reopens the file being
left, and the file kept on screen keeps refreshing a pending description.
Choosing or adding a note clears an earlier mark selection, so Delete removes
only what is selected. Callout resize grab areas reach 40 px on desktop and
44 px on touch without overlapping. Move/copy destinations load on demand.
Cancel during draft creation deletes a draft that arrives late. Copies of
extensionless images no longer gain a trailing dot, and missing-counter
recovery counts older trailing-dot names. A dictated correction that would push
a note past the 50,000-character feedback limit is discarded. The generated
first-login credentials file is private from its first write. Report pages past
the end read no report bytes when the count is cached, and adding a file to a
draft no longer reloads the draft's earlier files. No migration, environment
key or dependency change.

v0.17.0 (`8f569a3ce1`) completed FAST shipping on 11 November 2026 at
23:07:30 UTC in 129 seconds. Its matching completed receipt records website/API
and signed physical iPhone 0.17.0 build 45 installation, launch and process
proof. It shipped the unshipped v0.16.4 repairs below and, since v0.17.0, non-blank feedback dictated on the iPhone (`api.chunks.append`) is corrected for spelling, grammar and speech-recognition mishearings by the same OpenClaw `uploadiny` agent through a separate root-owned text bridge (`bin/uploadiny-correct.py`). The corrected text replaces the original without confirmation and the original is not kept (Bruno's decision, 11 November 2026). Website-entered feedback is never corrected; a website edit made before the correction lands wins. Any failure leaves the dictated text unchanged. Until the bridge is installed with its exact sudoers grant on the host, every correction fails closed.

v0.17.0 also carried the then-unshipped v0.16.4 repairs. v0.16.4 restores in-place retry when the Share Extension
cannot prepare a shared attachment, retaining prepared files and notes. No
upload begins until all attachments are ready; unsupported formats stay rejected.
Generic movie providers cannot acquire screenshot metadata from a misleading name.

Description previews resize before orientation under a bounded memory budget.
Attempt identities prevent late job results or failures from overwriting a newer
retry. Recovery cleanup leaves unpublished journals with their owners, and a
missing upload counter recovers surviving issued filenames. Deleted numbering
history still needs a trusted counter backup.

Private JSON is served with `private, no-store`. Repeated report reads cache
only derived counts, preserving exact results and streaming when cache access
fails. The editor returns clean empty chunks to the gallery and preserves dirty
feedback. Dialog naming and colour announcements improve keyboard/accessibility
feedback. Fonts are served locally; unused Axios and its exclusive dependencies
are removed. Other locked package versions are unchanged.

One additive migration adds nullable `upload_images.description_attempt` before
new job code is activated. Previously shipped migration files are unchanged;
previous code tolerates the new column. No `--migrations-reviewed` flag or new
environment key is required. v0.16.4 itself was never shipped separately; its repairs reached production in
v0.17.0.

v0.16.3 (`1120428af7`) completed FAST shipping on 6 November 2026 at
21:07:47 UTC in 120 seconds. Matching completed receipts record website/API
and signed physical iPhone 0.16.3 build 43 installation, launch and process
proof. It attached screenshot previews to the shared OpenClaw gateway request
for GPT-6 Luna at low effort. v0.16.1 and the withdrawn v0.16.2 were tagged but
not shipped. These are recorded receipt results, not fresh production checks.

v0.16.0 completed FAST shipping on 6 November 2026 at 15:13:47 UTC in
250 seconds (run `48826c116c1c492b802a2c00a39a4975`), with website/API proof
and signed physical iPhone 0.16.0 build 40 installation, launch and running-process
proof. It introduced subscription-backed OpenClaw screenshot descriptions
through the dedicated agent and subscription login described above.
v0.16.0's bridge started a local OpenClaw process per image, stopped its
process group even when its launcher exited first and cleaned each temporary
preview. `UPLOADINY_VISION_BINARY` is a new optional
override; its default points to the installed bridge. The timeout default is
80 seconds. API-key, model and connection-timeout environment settings are no
longer consumed by descriptions. Shipping preflight requires an explicit
`UPLOADINY_VISION_BINARY` setting. Mobile SDK patches align `expo` 57.0.31
to 57.0.32 and `expo-sharing` 57.0.24 to 57.0.25, with their locked runtime
and build dependencies. Composer and root web dependencies are unchanged.
There are no migration changes and no migration-review flag is required.

For an older SQLite installation interrupted while assigning project codes,
`php artisan uploadiny:recover-canonicals` completes missing codes and the
unique index without changing existing codes, then records that migration as
complete. Continue with normal `php artisan migrate` afterward. This explicit
recovery command leaves completed installations unchanged; routine releases
do not run it. Previously shipped migration files remain unchanged.

Local preparation evidence for the current candidate is recorded in
`WhereAreWe.md`, including PHP, bridge, web, native, formatting, locked-install,
asset-build and native compilation checks.
Browser, real Keychain and physical Share Sheet acceptance remain separate.
Each signed device installation must increment `mobile/app.json` `ios.buildNumber`.
