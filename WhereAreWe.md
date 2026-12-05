# Where Are We — Uploadiny

## 2026-12-05 — v0.18.0 candidate, not deployed

- Baseline: completed v0.17.2 (`bc6b5a40e1`); the candidate is all eligible
  uncommitted source on top of it. Local agent/tool configuration (`.agents/`,
  `.ai/`, `.claude/`, `.codex/`, `.mcp.json`, root and mobile
  `AGENTS.md`/`CLAUDE.md`) is excluded and preserved.
- iPhone version 0.18.0 build 48 (version bump only; no native source change).
- Scope: coding agents can now see more than the newest upload. New MCP tool
  `list_chunks(project_canonical, limit)` lists recent completed chunks,
  newest first (10 by default, 50 at most), with each asset's ID, name, type,
  revision, mark count and exact comments, without image content or AI
  descriptions. `get_feedback` accepts `chunk_id` to open one listed chunk in
  the same shape as the latest batch; it cannot be combined with
  `after_chunk`. Drafts, other projects' chunks and chunks with no assets left
  in the project are not listed and not found. MCP server version 1.4.0;
  `uploadiny:mcp-smoke` expects the six tools.
- No migration, no new environment key, no dependency change. FAST recommended.
- Passed: targeted PHP suite 111 tests / 963 assertions (including the new
  `McpChunkListingTest`), Pint, PHP syntax (6 changed PHP files), and a clean
  `composer dump-autoload` (no PSR-4 warning). No frontend, Composer manifest
  or native source change, so the Vite build, Composer validation and native
  compilation were not rerun.
- No deployment, device installation, PHP quality gate, backup or CI/CD in
  preparation.

## 2026-12-05 — Previous v0.17.2 deployment receipt reconciled

Matching completed `deployed.json` and `current.json` run
`9639e45ca4da496dbde3f5f3f41ba37d` records v0.17.2 (`bc6b5a40e1`)
completed FAST shipping on 5 December 2026 at 16:06:25 UTC in 2,313 seconds,
with website/API and signed physical iPhone 0.17.2 build 47 installation,
launch and process proof. This preparation made no fresh production connection.
The candidate entries below remain historical preparation records.

## 2026-12-05 — v0.17.2 candidate, not deployed

- Baseline: completed v0.17.1 (`f98c1501a2`); the candidate is all eligible
  uncommitted source on top of it, including routine `composer.lock` updates
  (`laravel/framework` 12.75.0, `laravel/sanctum` 4.5.0, `laravel/mcp` 1.3.0).
  Local agent/tool configuration (`.agents/`, `.ai/`, `.claude/`, `.codex/`,
  `.mcp.json`, root and mobile `AGENTS.md`/`CLAUDE.md`) is excluded and preserved.
- iPhone version 0.17.2 build 47 (version bump only; no native source change).
- Scope: five workspace UX fixes — (1) visible **Move to another project**
  button and modal picker in the preview header; (2) plain Left/Right arrow-key
  navigation between files in preview outside editable fields (retaining
  ⌘/Ctrl+Arrow while typing); (3) drag-and-drop from gallery upload cards onto
  sidebar projects backed by `PATCH /projects/{project}/chunks/{chunk}/project`
  (transactional, project-scoped, rejecting drafts); (4) shared styled CSS
  confirmation dialog (`#confirm-dialog`) replacing every native browser
  `confirm()` popup across workspace and Agent API access; (5) hiding top-right
  project header actions while previewing a file.
- No migration, no new environment key. FAST recommended.
- Passed: targeted PHP suite 48 tests / 772 assertions (including new
  `ChunkMoveTest`), Pint, PHP syntax (3 changed PHP files), Composer
  validation, Vite build, 169 web JS tests, mobile TypeScript and 36 native
  Share Extension checks (zero skips). Unsigned Xcode Release compilation was
  not rerun because no native source changed; shipping performs the signed build.
- Browser/Safari visual acceptance of the modals and drag-and-drop and physical
  Share Sheet acceptance remain unverified. No deployment, device installation,
  PHP quality gate, backup or CI/CD in preparation.

## 2026-12-05 — Previous v0.17.1 deployment receipt reconciled

Matching completed `deployed.json` and `current.json` run
`eaf456e3ab2c41f694f980ef35ab193c` records v0.17.1 (`f98c1501a2`)
completed FAST shipping on 29 November 2026 at 01:17:34 UTC in 133 seconds,
with website/API and signed physical iPhone 0.17.1 build 46 installation,
launch and process proof. This preparation made no fresh production connection.
The candidate entries below remain historical preparation records.

## 2026-11-29 — v0.17.1 candidate, not deployed

- Baseline: completed v0.17.0 (`8f569a3ce1`); the candidate is all eligible
  uncommitted source on top of it. Local agent/tool configuration (`.agents/`,
  `.ai/`, `.claude/`, `.codex/`, `.mcp.json`, root and mobile
  `AGENTS.md`/`CLAUDE.md`) is excluded and preserved.
- iPhone version 0.17.1 build 46 (version bump only; no native source change).
- Scope: verified fixes from the 11 and 18 November overnight scans, all
  processed through `/do fix` on 29 November 2026. Browser: Back during a
  pending file load no longer reopens the left file, and the kept file keeps
  refreshing a pending description; choosing or adding a note clears an
  earlier mark selection; callout resize grab areas reach 40 px desktop /
  44 px touch outside the box; move/copy destinations load when that section
  opens; Cancel during draft creation deletes a draft that arrives late.
  Server: extensionless copies no longer gain a trailing dot and missing-counter
  recovery counts older trailing-dot names; corrections longer than the
  50,000-character feedback limit are discarded; the first-login credentials
  file is written privately to a temporary file and then published; past-end
  report pages read no report bytes when the count is cached; draft appends
  read back only the new file. One duplicate orientation test was merged.
- No migration, no new environment key, no dependency change. FAST recommended.
- Passed: full PHP suite 297 tests / 3083 assertions, Pint, PHP syntax
  (20 changed files), Composer validation, locked root and mobile `npm ci`,
  Vite build, 168 web tests, mobile TypeScript and 36 native checks
  (zero skips). A regenerated unsigned Xcode Release compilation was not rerun
  because no native source changed; shipping performs the signed build.
- Browser/Safari visual acceptance of the new grab areas and physical Share
  Sheet acceptance remain unverified. No deployment, device installation, PHP
  quality gate, backup or CI/CD in preparation.

## 2026-11-29 — Previous v0.17.0 deployment receipt reconciled

Matching completed `deployed.json` and `current.json` run
`3e515200770f49dcabaa99f69bf15273` records v0.17.0 (`8f569a3ce1`)
completed FAST shipping on 11 November 2026 at 23:07:30 UTC in 129 seconds,
with website/API and signed physical iPhone 0.17.0 build 45 installation,
launch and process proof. v0.17.0 also delivered the v0.16.4 repairs, which
were never shipped on their own. This preparation made no fresh production
connection. The candidate entries below remain historical preparation records.

## 2026-11-12 — v0.17.0 candidate, not deployed

- Baseline: completed v0.16.3 (`1120428af7`). Includes the tagged but unshipped
  v0.16.4 and all eligible uncommitted source. Local agent/tool configuration
  (`.agents/`, `.ai/`, `.claude/`, `.codex/`, `.mcp.json`, root and mobile
  `AGENTS.md`/`CLAUDE.md`) is excluded and preserved.
- iPhone version 0.17.0 build 45 (no native source change since 0.16.4).
- New: dictated iPhone feedback (`api.chunks.append`, non-blank comments) is
  corrected for spelling, grammar and speech-recognition mishearings by the
  OpenClaw `uploadiny` agent (GPT-6 Luna, low effort) through the new root-owned
  `bin/uploadiny-correct.py` text bridge, then replaced without confirmation.
  The original is not kept (Bruno, 11 November 2026). Website feedback is never
  corrected; a website edit made first wins; failures keep the dictated text.
- Activation outside shipping: install `bin/uploadiny-correct.py` at
  `/usr/local/libexec/uploadiny-correct.py` (root-owned, 0755) and add an
  exact-command sudoers grant for the web user to run it as `olloma-agent`
  with no arguments. Until then every correction fails closed and logs a
  sanitized warning.
- No new migration beyond v0.16.4's additive `description_attempt`; no new
  required environment keys (optional `UPLOADINY_COMMENT_CORRECTION_BINARY`,
  `UPLOADINY_COMMENT_CORRECTION_TIMEOUT`). No dependency changes.
- Passed: full PHP suite 290 tests / 3058 assertions, Pint, 12 Python bridge
  tests (4 new for the correction bridge). Live correction against the real
  gateway is unverified.
- No deployment, device installation, PHP quality gate, overnight triage,
  backup or CI/CD.

## 2026-11-09 — v0.16.4 candidate, not deployed

- Baseline: completed v0.16.3 (`1120428af7`), plus all eligible staged,
  unstaged and untracked source. Local agent/tool configuration is excluded
  and preserved; generated assets and private runtime data are not published.
- iPhone version 0.16.4 build 44. Preparation failures now retry in place,
  retaining prepared attachments and notes; generic movie providers cannot
  become screenshot metadata through their suggested filename. No partial
  upload starts, and unsupported formats stay non-retryable.
- Description previews resize before EXIF rotation with memory checks. Late
  failures/results match their persisted attempt identity and cannot overwrite
  newer retries. Recovery waits for published journals; absent upload counters
  recover surviving issued filenames. Deleted history still needs a trusted
  saved counter.
- Private JSON uses no-store. Reports cache only exact derived counts with
  streaming fallback. Empty stale chunks leave clean editors for the gallery
  while dirty feedback survives. Dialog names and gradient announcements are
  explicit. Fonts and their OFL notices ship locally; unused Axios is removed.
- One additive nullable `description_attempt` column must be migrated before
  new job code activates. Old code tolerates the additional column and shipped
  migrations remain byte-identical. No new environment keys or
  `--migrations-reviewed` flag. FAST recommended: existing persistent SQLite
  location and compatible additive schema; shipping preflight verifies it.
- Passed: 275 PHP tests / 3026 assertions, eight Python bridge tests,
  136 web tests, 36 native checks (zero skips), Pint, PHP syntax (141 files),
  TypeScript, Expo Doctor 21/21, locked Composer/root/mobile npm installs,
  Composer validation, Vite build and regenerated unsigned iPhoneOS Release
  compilation. Built app/extension metadata and native source match the
  candidate. The legacy-job migration test preserves existing feedback.
  PHPUnit 11.5 has no Pest TIA. Browser/VoiceOver, physical Share Sheet and
  real Keychain acceptance remain unverified.
- Fresh complete-scope refactor found no further runtime changes necessary;
  it strengthened the gradient regression and added legacy migration coverage.
  Official version guidance checked; newer major frameworks were not adopted.
  All seven canonical docs reviewed and updated locally; README, PROJECT,
  mobile PROJECT and current status reconciled. Historical records retained.
- Dependencies: Axios 1.20.0 and its 26 exclusive root npm transitive entries
  removed (formerly bundled browser client/build dependencies); other root,
  Composer and mobile package versions unchanged. Mobile lock changes only
  release metadata. The exact removed-package list follows below.
- No deployment, device installation, PHP quality gate, overnight-triage run,
  backup or CI/CD. Manual shipping owns website/API and signed physical-iPhone
  delivery. Neither FAST nor LIGHT takes a backup or runs CI/CD.

### Removed root npm dependencies

- `agent-base: 6.0.2` → removed
- `asynckit: 0.4.0` → removed
- `axios: 1.20.0` → removed
- `call-bind-apply-helpers: 1.0.2` → removed
- `combined-stream: 1.0.8` → removed
- `debug: 4.4.3` → removed
- `delayed-stream: 1.0.0` → removed
- `dunder-proto: 1.0.1` → removed
- `es-define-property: 1.0.1` → removed
- `es-errors: 1.3.0` → removed
- `es-object-atoms: 1.1.2` → removed
- `es-set-tostringtag: 2.1.0` → removed
- `follow-redirects: 1.16.0` → removed
- `form-data: 4.0.6` → removed
- `function-bind: 1.1.2` → removed
- `get-intrinsic: 1.3.0` → removed
- `get-proto: 1.0.1` → removed
- `gopd: 1.2.0` → removed
- `has-symbols: 1.1.0` → removed
- `has-tostringtag: 1.0.2` → removed
- `hasown: 2.0.4` → removed
- `https-proxy-agent: 5.0.1` → removed
- `math-intrinsics: 1.1.0` → removed
- `mime-db: 1.52.0` → removed
- `mime-types: 2.1.35` → removed
- `ms: 2.1.3` → removed
- `proxy-from-env: 2.1.0` → removed

## 2026-11-09 — Previous v0.16.3 deployment receipt reconciled

Matching completed `deployed.json` and `current.json` run
`3b645f80bb0d4f88832c79bdb36a3ff0` records v0.16.3 (`1120428af7`)
completed FAST shipping on 6 November 2026 at 21:07:47 UTC in 120 seconds,
with website/API and signed physical iPhone 0.16.3 build 43 installation,
launch and process proof. This preparation made no fresh production connection.
The earlier candidate entries below remain historical preparation records.

## 2026-11-06 — v0.16.3 candidate, not deployed

- Baseline: completed v0.16.0 (`46b8e74d72`). Includes the unshipped v0.16.1
  and v0.16.2 tags.
- v0.16.2 is withdrawn and must not ship: through the agent's `view_image`
  tool, Luna at low effort received the image only as text and described
  unrelated pictures ("rocky coastline", "abstract image") for a white
  "Invoice settings" screen. Luna at medium also failed; only high succeeded
  (18 seconds). Sol worked because it retried until the image loaded.
- v0.16.3 attaches the image directly to the gateway request instead. On the
  server, Luna at low effort described two different synthetic screenshots
  correctly in six of six runs, 7–15 seconds each (about 8 seconds warm).
- The bridge no longer writes the image to disk or starts an OpenClaw process.
  It checks that the gateway's `uploadiny` agent is `openai/gpt-6-luna` at low
  effort before every call, because the gateway reply does not name the model.
- iPhone version 0.16.3 build 43. No migration, environment or dependency change.
- No deployment for this candidate has occurred.

## 2026-11-06 — v0.16.2 candidate, not deployed

- Baseline: completed v0.16.0 (`46b8e74d72`). Includes v0.16.1 (shared
  OpenClaw gateway bridge, tagged `c7cfb74ce0` but never shipped on its own).
- Screenshot descriptions switch from GPT-6.1 Sol to GPT-6 Luna at low effort
  for speed (Bruno, 2026-11-06). OpenClaw lists Luna with text and image input
  on the subscription. The bridge and the application both require
  `gpt-6-luna`; the application records it as the description model.
- The server's `uploadiny` agent and installed bridge switch to Luna just before
  shipping, because the ship's live description check needs the new model.
  Until this release ships, the running v0.16.0 application rejects Luna
  descriptions and leaves them retryable.
- iPhone version 0.16.2 build 42. No migration, environment or dependency change.
- No deployment for this candidate has occurred.

## 2026-11-06 — v0.16.1 candidate, not deployed

- Baseline: completed v0.16.0 (`46b8e74d72`), plus every eligible staged,
  unstaged and untracked application change. Local agent wiring stays excluded
  and preserved.
- `bin/uploadiny-vision.py` runs each description as one fresh `uploadiny`
  session on the host's always-on shared OpenClaw gateway instead of a
  separate local OpenClaw runtime per image. It selects the gateway through
  `OPENCLAW_CONFIG_PATH`, reads the gateway envelope's nested `result`, and also
  requires low reasoning effort. Same installed path, sudoers command and
  stdin/stdout contract.
- Gateway proof on the server (temporary gateway, 2026-11-06): 13–25 seconds
  per description with an inline image and 34 seconds with file plus
  `view_image`, against 54.5 seconds for the previous local runtime. Observed
  provider proof, not a latency guarantee.
- The installed bridge is switched during Olloma v4.35.0's gateway runbook,
  because the previous bridge cannot run once the gateway owns OpenClaw's state.
- iPhone version 0.16.1 build 41. No application, migration, environment or
  dependency change.
- No deployment for this candidate has occurred. FAST takes no backup and runs
  no CI/CD; the PHP quality gate and overnight triage are not run or waited on.

## 2026-11-06 — Previous v0.16.0 deployment receipt reconciled

The matching completed `deployed.json` and `current.json` run
`48826c116c1c492b802a2c00a39a4975` record v0.16.0 (`46b8e74d72`)
completing FAST shipping on 6 November 2026 at 15:13:47 UTC in 250 seconds,
with website/API proof and signed physical iPhone 0.16.0 build 40 installation,
launch and a running process. The dated candidate entry below records its
earlier preparation, not its final shipping state.

## 2026-11-06 — v0.16.0 candidate, not deployed

- Baseline: completed v0.15.2 (`7852ab2bd4`), plus every eligible staged,
  unstaged and untracked application change. Local agent wiring stays excluded
  and preserved.
- Screenshot descriptions now use OpenClaw's dedicated `uploadiny` agent,
  `openai/gpt-6.1-sol`, low effort, and the existing subscription OAuth login.
  PHP passes only its oriented JPEG preview to the root-owned bridge; owner
  notes and drawings are excluded. No API-key fallback remains.
- Each call has a fresh session and private temporary preview. The agent has
  only workspace-scoped `view_image`. The bridge verifies the effective model,
  Codex runtime and successful image inspection; cleanup stops descendants
  even if the launcher already exited. OpenClaw session records follow its
  own retention policy. Existing agents keep their prior tool permissions.
- The production agent and bridge passed synthetic-image checks before this
  preparation; the installed bridge described readable text and controls in
  54.5 seconds. This is observed provider proof, not a latency guarantee.
  Application activation and the final bridge revision remain shipping work.
- iPhone version 0.16.0 build 40. Mobile SDK patches align `expo` 57.0.31 to
  57.0.32 and `expo-sharing` 57.0.24 to 57.0.25, with their locked runtime
  and build dependencies. Composer/root web locks and shipped migration bytes
  are unchanged. `UPLOADINY_VISION_BINARY` is an optional application override
  that the shipping preflight requires explicitly;
  the timeout default is 80 seconds, below the existing 90-second job timeout
  and 120-second queue retry window.
- Passed locally: 262 PHP tests / 2,900 assertions, six bridge tests,
  134 web tests, 33 native checks, TypeScript, Expo Doctor 21/21, Pint,
  PHP syntax, clean locked installs, Composer validation, Vite build, and
  regenerated current-source iPhoneOS Release compilation (unsigned).
  The cancellation regression was red for an exited launcher with a ready
  child, then green with the successful-description control preserved.
  Doctor initially failed because Node lacked the Mac's trusted system CA;
  using the system store retained TLS verification and exposed the required
  SDK patches. Updated checks and native compilation passed afterward.
- Fresh refactor covered all 15 eligible paths against v0.15.2, reviewed
  current official PHP/Laravel/Python/OpenClaw/test/build guidance, and kept
  compatible existing runtime contracts. All seven canonical Markdown files
  were reviewed and updated. Local tooling exclusions remain unchanged.
- No deployment for this candidate has occurred.
  Browser visuals, physical Share Sheet and real Keychain acceptance remain
  separate. FAST takes no backup and runs no CI/CD; the PHP quality gate and
  overnight triage are not run or waited on.

## 2026-11-06 — Previous v0.15.2 deployment receipt reconciled

The matching completed `deployed.json` and `current.json` run
`71c085fd41aa407d9788c3559c447c3a` record v0.15.2 (`7852ab2bd4`)
completing FAST shipping on 27 October 2026 at 22:17:48 UTC in 129 seconds,
with website/API proof and signed physical iPhone 0.15.2 build 39 installation,
launch and a surviving process. The dated candidate entry below records its
earlier preparation, not its final shipping state.

## 2026-10-27 — v0.15.2 candidate, not deployed

- Complete candidate since deployed v0.15.1 (`0e0f923e21`), including all
  eligible uncommitted product source and coverage. Local agent configuration
  and instruction pointers remain untracked and excluded from public source.
- Agent-key recovery retains its cache lease through outer transaction
  completion, nested rollback and physical SQLite commit failures. Upload
  numbering verifies a complete temporary high-water mark before publication.
- Draft cleanup and description jobs use the same-database queue transaction
  boundary; published files survive optional description enqueue failure.
  Changing the queue backend/connection requires reviewing this guarantee.
- Browser fixes preserve Space activation on controls, bound gallery requests,
  recover deleted files, ignore stale description responses and avoid paste
  uploads behind a dialog. Control targets and muted format text are improved.
- Image resizing and vision previews apply EXIF orientation, including mirrored
  rotations, without changing private originals. Agent report failures retain
  authenticated download guidance, and singular omitted-line text is correct.
- Share Extension fixes preserve Keychain values on failed updates, retain
  sign-in when sign-out deletion fails, discard callbacks after close, offer
  project-load retry and validate supported prepared media. The app manifest
  owns the activation rule copied by the native plugin.
- Shipped migrations remain byte-identical. An explicit
  `uploadiny:recover-canonicals` command repairs an interrupted older SQLite
  backfill, preserves assigned codes and records completion atomically.
- iPhone 0.15.2 build 39. No dependency version changes, new environment keys,
  new migrations or migration-review flag. FAST recommended: established
  database path and schema stay unchanged. Shipping takes no backup or CI/CD.
- Passed locally: full 259 PHP tests / 2,870 assertions, 134 web tests,
  33 native checks, Pint, TypeScript, Vite build, Composer validation and clean
  locked Composer/npm installs. PHPUnit 11.5 has no Pest TIA.
- Current-source generic iPhoneOS Release compilation and generated-source/
  plist checks passed (unsigned; no device connected).
  No production connection or device installation occurred. Browser visuals,
  real Keychain persistence and physical Share Sheet acceptance remain unobserved.
- Fresh refactor covered the complete candidate and current official version
  guidance. Laravel 13, Vite 8, Expo 58 and newer React Native would require
  separate compatibility upgrades; existing versions remain suitable for this
  patch. No PHP quality gate, overnight triage or CI/CD ran or was waited on.

## 2026-10-25 — v0.15.1 deployed via FAST

- The matching `deployed.json` and completed `current.json` run
  `1c03cc3a0b834767ae34d473145b528c` record `0e0f923e21` completing at
  17:33:23 UTC, with 34,422 seconds of recorded elapsed time.
  Website/API checks and signed physical iPhone 0.15.1 build 38 installation,
  launch and a surviving process completed. No fresh production check was
  performed during the 27 October preparation.

- Supersedes the published `v0.15.0` tag, which was never shipped: the shipping
  check refused it because it tracked the local agent pointer files
  `AGENTS.md` and `CLAUDE.md`. They are untracked again; product content is
  otherwise identical.

- The iPhone Share Extension accepts the App Privacy Report `.ndjson` export
  alongside screenshots and recordings, with a document preview, entry count,
  and optional per-asset feedback. Only the phone append path accepts reports.
- The website shows reports as a paged, readable list (app, data category or
  domain, time) with written feedback and download; drawing, AI descriptions,
  and resizing do not apply. Unreadable lines are shown raw.
- MCP `get_feedback` and `get_asset` return report text inline, capped at
  48 KiB per report and 64 KiB per feedback response, with an explicit
  truncation note. `get_recording_frames` refuses reports. REST stays URL-based.
- Restores AI screenshot descriptions: OpenAI retired `gpt-4.1-nano`, so every
  production description failed from 24 October 2026 20:44 UTC onward with
  `model_not_found`. The default vision model is now `gpt-5.4-nano`, verified
  from the production host with a sample screenshot request. Production does
  not override `UPLOADINY_VISION_MODEL`.
- Candidate iPhone metadata: 0.15.1 build 38. `laravel/mcp` 1.0.1 → 1.1.1
  (runtime). Expo SDK 57 patch alignment: `expo` 57.0.27 → 57.0.31 and
  `expo-sharing` 57.0.22 → 57.0.24 (shipped iPhone client). No migrations,
  environment keys, or migration-review flag.
- Passed locally: 215 PHP tests / 2,562 assertions, 127 web tests, 28 native
  checks, Pint, Vite build, Composer validation, TypeScript, and Expo Doctor
  21/21. No PHP quality gate or CI/CD ran.
- Physical Share Sheet activation from iPhone Settings, browser visuals,
  Keychain persistence, and VoiceOver acceptance remain unobserved.

## 2026-10-12 — v0.14.4 deployed via FAST

- Shipped `e18bc0f788` at 21:45:48 UTC in 117 seconds. The matching completed
  FAST receipt records website/API verification and signed physical iPhone
  0.14.4 build 36 installation, launch, and a running process.
- On 25 October 2026 an unintended FAST re-ship of the same `v0.14.4` stopped
  at the live vision check because `gpt-4.1-nano` was retired. With the
  vision model switched to `gpt-5.4-nano` in the cached production
  configuration (the `.env` file unchanged), the resumed run completed with
  website/API proof and iPhone 0.14.4 build 36 reinstalled.

- Refreshes release documentation after the completed v0.14.3 FAST shipment.
  Runtime behavior and dependencies are unchanged. Bruno confirmed that
  recording retrieval keeps its existing per-frame timeout and complete-result
  behavior, without a total deadline or partial-frame response.
- iPhone metadata: 0.14.4 build 36. No migrations, environment keys,
  or migration-review flag.
- Passed: the full 199 PHP tests / 2,355 assertions, 121 web tests, 22 native
  checks, and full Pint. PHPUnit has no TIA. No PHP quality gate or CI/CD ran.
- Browser visuals, physical Share Sheet interaction, Keychain persistence, and
  VoiceOver acceptance remain unobserved.

## 2026-10-11 — v0.14.3 deployed via FAST

- Shipped `3ac2c014ef` at 12:30:40 UTC in 105 seconds. The matching completed
  FAST receipt records website/API verification and signed physical iPhone
  0.14.3 build 35 installation, launch, and a running process.

- New private originals, copies, duplicates, and annotations receive durable
  write journals before bytes are written. Recovery deletes only journal-owned,
  unreferenced files; referenced and unlisted siblings survive.
- Agent-key rotation and revocation recover an interrupted credential change;
  account provisioning is serialized; cleanup reports orphan recovery progress.
- The phone completion response hydrates only new assets, while browser and
  agent views retain complete batches. Missing private agent media becomes a
  tool error instead of a failed MCP response.
- Direct browser links recover from deleted files and stale image requests.
  Thickness gestures undo once or restore on cancellation; recording observers
  disconnect before gallery rebinding. Share Extension close handles start
  success, authentication failure, and request failure without reopening sign-in.
- iPhone metadata: 0.14.3 build 35. Expo SDK 57 dependencies align
  `expo` 57.0.9 → 57.0.27, `expo-sharing` 57.0.8 → 57.0.22, and React Native
  0.86.2 → 0.86.3. No migrations, environment keys, or migration-review flag.
- Passed: 199 PHP tests / 2,355 assertions, 121 web tests, 22 native checks,
  Pint, Vite, Composer validation, TypeScript, and Expo Doctor 21/21.
  PHPUnit has no TIA.
- Browser visuals, physical Share Sheet interaction, Keychain persistence, and
  VoiceOver acceptance remain unobserved.

## 2026-10-10 — v0.14.2 deployed via FAST

- Shipped `4565de4687` at 22:46:44 UTC in 105 seconds. The completed FAST
  receipt records website/API verification and signed physical iPhone 0.14.2
  build 34 installation, launch, and a running process.

- Website status and workspace notifications use dismissible overlay toasts
  outside page layout. Projects, chunk galleries, editor, Agent API access,
  and sign-in share the same region. Desktop uses the bottom-right corner;
  mobile uses the top, clear of the fixed upload button.
- Arrivals, deletions, and server confirmations expire after six seconds.
  Persistent warnings remain dismissible. Replacing a transient notice with
  an error cancels its old expiry, including identical message text.
- Release regression coverage checks all rendered page variants, escaped
  messages, dismissal without gallery reload, later arrivals, flash expiry,
  and persistent errors. Existing arrival/feedback tests remain intact.
- iPhone metadata: 0.14.2 build 34. No migrations, environment keys, or
  migration-review flag.
- Passed: 183 PHP tests / 2,014 assertions, 113 web tests, 20 native checks,
  full Pint, Vite build, Composer validation, and mobile TypeScript checks.
  PHPUnit has no TIA.
- Browser visuals and physical Share Sheet interaction remain unverified.


## 2026-10-10 — v0.14.1 deployed via FAST

- Shipped `f83601cef2` on 2026-10-10 at 15:32:23 UTC in 148 seconds.
  The matching completed FAST receipt records website/API verification and
  signed physical iPhone 0.14.1 build 33 installation and launch.

- Current-chunk pagination refreshes every eight seconds while visible and
  when returning to the tab, including older chunks outside the gallery page.
- Appended, deleted and moved files update navigation without replacing the
  current image or unsaved feedback. A removed clean file advances to a
  surviving neighbour; an empty chunk returns to the gallery without reloading.
  Removed files with unsaved feedback retain that feedback until the owner leaves.
- Regression coverage exercises append/delete, older chunks, stale responses,
  connectivity failures, unsaved feedback, session authentication, and project
  isolation. The browser endpoint returns only ordered UUIDs of completed files.
- Candidate iPhone metadata: 0.14.1 build 33. Mobile behavior and dependencies
  unchanged. No migrations, environment keys or migration-review flag.
- Passed: 181 PHP tests / 1,975 assertions, 110 web tests, 20 native checks,
  full Pint, Vite build and mobile TypeScript checks. PHPUnit has no TIA.
- Browser and physical Share Sheet interaction acceptance remain separate.

## 2026-10-10 — v0.14.0 deployed via FAST

- Shipped `cfcdf8c58e` on 2026-10-10 at 14:46:18 UTC in 109 seconds.
  The matching completed FAST receipt records website/API verification and
  signed physical iPhone 0.14.0 build 32 installation and launch.

- Website adds **Delete all Chunks** beside Project settings. Confirmation
  clears all published and draft feedback in the current project, including
  private originals, drawings, comments and annotations. Keeps the project
  and files assigned to other projects, including shared chunks.
- Uses the existing transactional recovery journal and durable cleanup.
  Regression cases cover a single chunk, uploads beyond the 24-card page,
  drafts, moved files, empty/repeated clearing, authentication/CSRF, and
  restoration after file-staging failure.
- iPhone metadata: 0.14.0 build 32; mobile behavior and dependencies
  unchanged. No migrations, environment keys or migration-review flag.
- Passed: 178 PHP tests / 1,952 assertions, 102 web tests, 20 native checks,
  full Pint, Vite build and mobile TypeScript checks. PHPUnit has no TIA.
- Browser and physical Share Sheet interaction acceptance remain separate.

## 2026-10-09 — v0.13.1 deployed via FAST

- Shipped `c3beef1cd1` on 2026-10-09 at 22:32:16 UTC in 103 seconds.
  The matching completed FAST receipt records website/API verification and
  signed physical iPhone 0.13.1 build 31 installation and launch.

- Addressed all seven bugs, the Keychain duplication, and cleanup diagnostics
  from the 2026-10-09 assessment. iPhone 0.13.1 build 31.
- Interrupted deletion retains a private recovery map before staging. Retry
  restores surviving originals or finishes committed cleanup; unrelated files
  and assets moved to other projects remain protected.
- Old drawings have durable cleanup retries. The read-only
  `uploadiny:cleanup-status` command reports age, attempts and deferred work
  without file or feedback details. Additive migration required before delivery.
- Phone completion acknowledges new assets only. Website and agent feedback
  remain complete. Failed upload-start enqueue removes its empty draft.
- Key rotation/revocation serialize the full managed-file operation. History
  repairs deleted-file URLs, and spoken append hints follow the current lookup.
- Keychain operations share a private helper; accounts, defaults, device-only
  protection, write failures and token-only sign-out retain their behavior.
- Regression proof includes interrupted subprocesses, real overlapping key
  operations, API privacy, queue failure, DOM history, and compiled Swift
  fixtures. Physical Keychain/VoiceOver and browser acceptance remain separate.
- Passed: 172 PHP tests / 1,777 assertions, 101 web checks, 20 native checks,
  PHPStan, Pint, Vite build, TypeScript and UIKit/Swift typechecking at iOS 16.4.
  The completed overnight report folder was removed after verification.

## 2026-10-09 — v0.13.0 deployed via FAST

- Shipped `29a23e4ff7` on 2026-10-09 at 21:44:15 UTC in 98 seconds.
  The matching completed receipt records website/API verification and signed
  physical iPhone 0.13.0 build 30 installation and launch.

- Candidate iOS metadata: 0.13.0 build 30; mobile behavior and shipped
  dependencies unchanged.
- Agent retrieval: optional image_width (e.g. 900) preserves aspect ratio and
  private originals; get_feedback includes saved annotated screenshots when
  marks exist; include_annotated_images=false opts out.
- after_chunk returns the latest completed batch newer than the project-scoped
  cursor, or chunk:null. It does not detect edits or append operations within
  a batch. Unavailable cursors fail clearly.
- include_descriptions=false omits AI metadata from all feedback/media reads
  while retaining owner feedback and the full stored review-token identity.
- Agent REST supports the same cursor and description toggle. Combined inline
  image delivery retains file, decoded-image, and response memory safeguards.
- Development dependency: phpstan/phpstan 2.3.0 → 2.3.1. Runtime phpdotenv
  remains v5.7.0; only upstream repository URLs change in the lockfile.
- No new migrations, environment keys, or destructive migration review flag.
  PHP coverage and local HTTPS smoke cover the retrieval options. Browser,
  physical Share Sheet, and provider-client acceptance remain separate.

## 2026-10-08 — v0.12.0 deployed via FAST

- Shipped `993b8a5907` on 2026-10-08 at 21:51:58 UTC in 112 seconds.
  The matching completed receipt records website/API verification and signed
  physical iPhone 0.12.0 build 29 installation and launch.

- Candidate iOS metadata: 0.12.0 build 29. Share Extension append mode requires
  a successful current-project lookup; retry retains originals and notes.
  Upload sessions finish cleanly and multipart staging runs off the main thread.
- Website: bounded upload requests, cancel/reconciliation recovery, paginated
  history, keyboard annotation controls, stable editor operation ownership,
  and bounded recording-poster caching.
- Backend/MCP: cleanup requires unchanged reviewed feedback, oversized inline
  screenshots keep authenticated original access, optional vision failures
  preserve published uploads, and committed file cleanup retries each minute.
- Two additive tables: staged_file_deletions and failed_jobs. No new environment
  keys or destructive migration review flag. Previously shipped code remains
  compatible with the additional tables.
- Development dependencies added: expo-doctor 1.20.4 and pod-install 1.1.0.
  Shipped app dependencies unchanged.
- Local overnight findings resolved. Browser and physical Share Sheet acceptance
  remain separate; Expo Directory metadata availability is an external check.

## 2026-10-08 — v0.11.2 deployed via FAST

- Shipped `a212081588` on 2026-10-07 at 22:57:34 UTC in 101 seconds. The
  matching completed receipt records website/API verification and signed
  iPhone 0.11.2 build 28 installation and launch.

- Candidate iOS metadata: 0.11.2 build 28; no mobile behavior change.
- Website: going back from the editor keeps already loaded previews, so the
  project screen shows them instantly. Private no-store image headers are
  unchanged. Covered by new `gallery-images` tests. No migration, dependency
  or environment change.

## 2026-10-08 — v0.11.1 deployed via FAST

- Shipped `bc4af84fe8` on 2026-10-07 at 22:42:28 UTC in 99 seconds. The
  completed receipt records website/API verification and signed iPhone 0.11.1
  build 27 installation and launch.

- Candidate iOS metadata: 0.11.1 build 27; no mobile behavior change.
- Website: an upload opens on its first file the first time and on the last
  viewed file afterwards, remembered per browser (500 most recent uploads).
  Covered by new `chunk-memory` tests. No migration, dependency or environment
  change.

## 2026-10-08 — v0.11.0 deployed via FAST

- Shipped `4f18a91bea` on 2026-10-07 at 22:12:04 UTC in 107 seconds. The
  completed receipt records website/API verification and signed iPhone 0.11.0
  build 26 installation and launch.

- Candidate iOS metadata: 0.11.0 build 26; no mobile behavior change.
- Website editor: copy or move a file into a brand-new upload chunk in the
  current project. The chunk picker shows each upload's latest-file time.
  Covered by a new `WorkspaceTest` case. No migration, dependency or
  environment change.

## 2026-10-07 — v0.10.2 deployed via FAST

- Shipped `9de038d589` on 2026-10-07 at 21:25:29 UTC in 93 seconds. The
  completed receipt records website/API verification and signed iPhone 0.10.2
  build 25 installation and launch.

- Candidate iOS metadata: 0.10.2 build 25; no mobile behavior change.
- Website: upload cards show the time the latest file joined, in the viewer's
  timezone (was the first file's time, in UTC). Escape in the editor returns
  to the project screen when nothing is selected and no field has focus.
- Dependencies (development only): `larastan/larastan` v3.12.3 → v3.13.0,
  `laravel/boost` v2.10.2 → v2.10.3, `symfony/polyfill-deepclone` v1.43.0 →
  v1.43.1. No migration or environment change.

## 2026-10-07 — v0.10.1 deployed via FAST

- Shipped `830b7294d7` on 2026-10-07 at 09:02:46 UTC in 108 seconds. The
  completed receipt records website/API verification and signed iPhone 0.10.1
  build 24 installation and launch.

- Candidate iOS metadata: 0.10.1 build 24; no mobile behavior change.
- Website editor: deleting a file keeps the editor open on the next file in
  the same upload (previous one when the deleted file was last) and drops the
  chunk counter by one; the project screen is only reached when the upload has
  no files left. Covered by two new `workspace-editor` tests.
- Dependency: `laravel/prompts` v0.3.24 → v0.3.25 (runtime vendor, console
  only). No migration or environment change.

## 2026-10-07 — v0.10.0 deployed via FAST

- Shipped `d3e9129e45` on 2026-10-06 at 22:41:03 UTC in 298 seconds. The
  completed receipt records website/API verification and signed iPhone 0.10.0
  build 23 installation and launch.
- Candidate iOS metadata: 0.10.0 build 23. The Share Extension success screen
  shows "Closing in N…" and closes after 5 seconds; error screens never
  auto-close. Device acceptance pending.
- Website: "Add to the last upload" switch under the drop zone (localStorage
  `uploadiny.appendToLast`, default on) sends `append_to` for paste, drop and
  file picking; caption tracks the latest chunk through auto-refresh.
- No migration, dependency, or environment change.

## 2026-10-07 — v0.9.4 deployed via FAST

- Shipped `2064a717b9` on 2026-10-06; the first run stopped at the release
  fixture cleanup and `uploadiny-ship resume` completed it at 22:27:17 UTC.
  The completed receipt records website/API verification and signed iPhone
  0.9.4 build 22 installation and launch; no fixtures remained.

- Candidate iOS metadata: 0.9.4 build 22; no mobile behavior change.
- Paste upload: `clipboardFiles` reads `clipboardData.files`, falls back to
  file items (Safari screenshots via ⌘⌃⇧4), renames generic `image.*` to
  `pasted-<time>.<ext>`, and tolerates a non-element paste target.
- No migration, dependency, or environment change.

## 2026-10-07 — v0.9.3 deployed via FAST

- Shipped `1534a3e1ad` on 2026-10-06 at 22:14:16 UTC in 106 seconds. The
  completed receipt records website/API verification and signed iPhone 0.9.3
  build 21 installation and launch.

- Candidate iOS metadata: 0.9.3 build 21; no mobile behavior change.
- Editor header uses the same two columns as the editor body: Back, file name
  and pager over the drawing panel; Duplicate, Download original and Delete
  (moved from the sidebar, same confirmation) over the feedback sidebar.
- No migration, dependency, or environment change.

## 2026-10-07 — v0.9.2 deployed via FAST

- Shipped `c24a3895d8` on 2026-10-06 at 22:05:29 UTC in 108 seconds. The
  completed receipt records website/API verification and signed iPhone 0.9.2
  build 20 installation and launch.

- Candidate iOS metadata: 0.9.2 build 20; no mobile behavior change.
- Editor viewport: wheel and pinch zoom anchored at the pointer through the
  existing `changeZoom`/`sizeCanvas` path; Space + drag pans `#canvas-stage`
  without drawing, selecting or saving. Pointer mapping reads the canvas rect
  per event, so marks stay aligned and new marks land correctly when zoomed.
- No migration, dependency, or environment change.

## 2026-10-06 — v0.9.1 deployed via FAST

- Shipped `965d0ecc81` on 2026-10-06 at 21:54:15 UTC in 101 seconds. The
  completed receipt records website/API verification and signed iPhone 0.9.1
  build 19 installation and launch.

- Candidate iOS metadata: 0.9.1 build 19; no mobile behavior change.
- `ProjectController::show` resolves `?image=` against the project's complete
  chunks and the view renders the editor (gallery hidden, file name, position,
  video or drawing workspace) on first paint; unknown, foreign or draft images
  fall back to the gallery. A failed startup load returns to the gallery.
- Opening a file focuses `#editor-name`, not Back, so Space cannot leave the
  editor. The sidebar fits without scrolling: image context and move/copy
  actions are collapsible `<details>`, and the feedback box is 5 rows.
- No migration, dependency, or environment change.

## 2026-10-06 — v0.9.0 deployed via FAST

- Shipped `e630a0c297` on 2026-10-06 at 21:39:16 UTC in 94 seconds. The
  completed receipt records website/API verification and signed iPhone 0.9.0
  build 18 installation and launch.

- Candidate iOS metadata: 0.9.0 build 18; no mobile behavior change.
- Editor: Duplicate (`POST /images/{image}/duplicate`, ImageCopy clean mode via
  ImageDuplicator) makes a clean copy of the original in the same chunk and
  opens it; recordings excluded. Desktop editor fits the viewport with
  equal-height panels and a wider, internally scrolling feedback sidebar.
  The open image persists across reloads through `?image=<uuid>` (Back
  returns to the gallery).
- Project code chip copies on click; upload drop zone redesigned; empty
  workspace card centred.
- No migration, dependency, or environment change.

## 2026-10-06 — v0.8.0 deployed via FAST

- Shipped `212ed5bc92` on 2026-10-06 at 20:59:05 UTC in 105 seconds. The
  completed receipt records website/API verification and signed iPhone 0.8.0
  build 17 installation and launch.

- Candidate iOS metadata: 0.8.0 build 17. The Share Extension shows a
  byte-accurate progress bar ("Sending 1 of 3 · 64%") and preselects the last
  project uploaded to ("Last project used · Tap to change"), remembered in its
  own ThisDeviceOnly Keychain item after a confirmed upload. Device acceptance
  pending.
- Agent payloads (REST feedback/latest-chunk and every MCP tool, still
  identical): raw `annotations` points replaced by compact `marks`
  `{n, tool, color, position, area, note, note_area, from, to}` and
  `mark_count`; `feedback_updated_at` plus `feedback_settling` (edited in the
  last 60 seconds) and chunk-level `settling`. `list_projects` adds
  `latest_chunk`. Browser editor and phone responses keep full annotations.
  MCP server reports 1.2.0 with updated instructions. Live MCP use needs a
  descriptive User-Agent; Cloudflare rejects generic library agents with 403.
- The project page polls `projects.last-chunk` every 8 seconds while visible
  and swaps in new uploads; with the editor or a dialog open it only notifies
  and refreshes after returning to the project.
- Empty workspace card is centred in the free space.
- One additive migration: nullable `upload_images.feedback_updated_at`.

## 2026-10-06 — v0.7.0 deployed via FAST

- Shipped `61fab29b75` on 2026-10-06 at 20:19:05 UTC in 114 seconds. The
  completed receipt records website/API verification and signed iPhone 0.7.0
  build 16 installation and launch.

- Candidate iOS metadata: 0.7.0 build 16. The Share Extension shows "Add to the
  last upload" with the last upload's time and file count; the choice starts
  on and is remembered in its own ThisDeviceOnly Keychain item (never
  UserDefaults). Physical-device acceptance is pending.
- Server: `GET /api/projects/{project}/last-chunk` (phone `uploads:write`)
  returns the project's last completed upload. `chunks/start` accepts an
  optional `append_to` UUID; the draft stays separate until complete, then its
  files move into that upload, which gets a new completion time (it becomes
  "latest" for the agent). Unfinished or cancelled shares never touch it; a
  target deleted meanwhile, from another project, or unfinished yields a
  normal new upload.
- One additive migration: nullable `upload_chunks.append_to_chunk_id`
  (nullOnDelete). Previous code ignores it; rollback leaves it in place.

## 2026-10-06 — v0.6.0 deployed via FAST

- Shipped `3e71520d12` on 2026-10-06 at 19:50:36 UTC in 119 seconds. The
  completed receipt records website/API verification and signed iPhone 0.6.0
  build 15 installation and launch.

- Candidate iOS metadata: 0.6.0 build 15. No mobile behavior change.
- Editor ink: five quick colours, a hue/lightness gradient strip (click, drag
  or arrow keys), the native colour picker behind a rainbow ring, and a hex
  code field; all stay in sync and recolour a selected annotation.
- Drawing tools fit one row on laptop widths (icons with names on hover);
  wide screens keep labels.
- Empty workspace shows a centred "No projects yet" card with an animated
  illustration and a "Create your first project" button.
- No migration, dependency, or environment change.

## 2026-10-06 — v0.5.0 deployed via FAST

- Shipped `4f444267dc` on 2026-10-06 at 19:41:55 UTC in 108 seconds. The
  completed receipt records website/API verification and signed iPhone 0.5.0
  build 14 installation and launch.

- Candidate iOS metadata: 0.5.0 build 14. The app home screen and Share
  Extension use the light studio palette; physical-device review is pending.
- Backoffice redesigned per `DESIGN.md`: pale ground, floating white panels,
  one indigo accent, pill controls, upload chunks as a deck that fans open on
  hover. On phones the upload button floats in the thumb zone and the editor
  stacks its canvas above the feedback panel.
- Editor: a Select tool picks one mark; Delete/Backspace or the Delete button
  removes it through undoable history and autosave. Default annotation notes
  are about 40% smaller, and a note moves by dragging its frame or its tab.
- No migration, dependency, or environment change.

## 2026-10-06 — v0.4.0 deployed via FAST

- Shipped `1d15933ab0` on 2026-10-06 at 17:57:25 UTC in 105 seconds. The
  completed receipt records website/API verification and signed iPhone 0.4.0
  build 13 installation and launch.
- Candidate iOS metadata: 0.4.0 build 13. The Share Extension refuses files
  over 95 MB with a clear message before uploading; physical-device acceptance
  of that message is pending.
- The editor saves annotations and feedback automatically; ⌘Enter saves and
  ⌘←/→ move between files in a chunk.
- "Latest" feedback (agent REST/MCP, workspace badge, chunk destinations) now
  means the chunk that finished last, not the one started last.
- Each file is limited to 95 MB in the browser, server validation, and Share
  Extension because Cloudflare Free rejects requests over 100 MB. Production
  PHP-FPM (`/etc/php/8.5/fpm/php.ini`) and Nginx (`uploadiny.com`) were raised
  from 64 MB / 20 files to 100 MB / 100 files on 2026-10-06 via the corrected
  `bump-upload-limit.sh`; backups were kept on the server.
- MCP `get_asset` returns a tool error for screenshots over 250 MB instead of
  exhausting memory.
- Hardening: SQLite busy timeout (`DB_BUSY_TIMEOUT`, default 5000 ms); failed
  abandoned-draft cleanup is reported; moving the last image out of a chunk
  removes the empty chunk; a database failure during agent-key rotation
  restores the previous key file; account setup removes its credentials file
  when creation fails; the agent-token command explains a missing or ambiguous
  account; MCP/validation regex anchors reject trailing newlines; the chunk
  destination list is aggregated instead of loading every image.
- Optional environment keys with unchanged defaults: `DB_BUSY_TIMEOUT`,
  `UPLOADINY_FFMPEG_TIMEOUT`, `UPLOADINY_VISION_TIMEOUT`,
  `UPLOADINY_VISION_CONNECT_TIMEOUT`. No migration or dependency change.

## 2026-10-06 — v0.3.0 deployed via FAST

- Shipped `c781c660a1` on 2026-10-06 at 16:47:45 UTC in 101 seconds. The
  completed receipt records website verification and signed iPhone 0.3.0
  build 12 installation and launch.
- Candidate iOS metadata: 0.3.0 build 12. No mobile behavior change in this delta.
- Added the destructive MCP tool `delete_chunk(project_canonical, chunk_id)`.
  It uses the existing agent bearer key and deletes only assets in the selected
  project and exact reviewed completed chunk, with their private files and
  feedback. Assets moved elsewhere, newer uploads, and other chunks survive.
  A shared chunk record remains until no project has assets in it.
- File staging and database rollback reuse `WorkspaceDeletion`; deletion errors
  never report successful cleanup. Draft cancellation remains unchanged.
- The shared `do uploadiny` command now discovers project codes, inspects actual
  screenshots and recording frames, implements requested feedback, and pins the
  reviewed UUID for later explicit cleanup. Feedback is never deleted automatically.
- Backoffice key guidance now names the MCP deletion capability. Existing keys
  and stored token abilities remain compatible; agent REST access stays read-only.
- No dependency upgrade, migration, or new environment variable is required.
  Existing Laravel MCP 1.0.1 supports the added tool and destructive annotations.
- Local verification includes deletion/access/rollback regression coverage and
  HTTPS MCP smoke with disposable fixtures. Production proof belongs to shipping.

## 2026-10-06 — v0.2.0 deployed via LIGHT

- iOS 0.2.0 build 11 adds screenshot/recording previews, thumbnail and previous/
  next navigation, individual asset remarks, recording playback, and a refined
  Share review screen. Remarks remain attached through navigation and retry;
  publication requires each append response to confirm its saved remark.
- The private backoffice generates, reveals/copies, rotates, and revokes the
  read-only agent API key without disconnecting the iPhone. Every project has
  a permanent six-letter code; existing slug URLs stay compatible.
- Laravel MCP is a production dependency. `/mcp` exposes `list_projects`,
  `get_feedback`, `get_asset`, and `get_recording_frames` using the same bearer
  key. REST and MCP share feedback payloads; image content and timestamped
  JPEG recording frames retain exact asset remarks and revisions.
- Recording inspection requires FFmpeg on the web server. Configure its path
  with `UPLOADINY_FFMPEG_BINARY` when the web process cannot find `ffmpeg`.
- One additive migration assigns project codes while preserving existing
  projects, uploads, and feedback. Application rollback leaves this schema
  addition in place; the previous code can still create projects with a null
  canonical. Do not reverse migrations during shipping rollback.
- Local HTTPS MCP smoke passed for authentication, tool discovery, exact
  feedback, original/annotated images, real recording frames, and revocation.
  Provider connection and physical Share interaction remain separate checks.
- Preparation baseline: historical verified v0.1.5 at `9535c016`, deployed
  2026-10-04 with website/API health and signed iPhone 0.1.5 build 10 proof.
  Fresh physical Share Extension API proof was waived for that release.
  Completed local receipt: v0.2.0 at `a214ef031e06a96f74d0b648b675d1f6f1454a00`,
  2026-10-06 16:03:12 UTC, LIGHT, 854 seconds. The matching completed run records
  website/API verification and signed physical iPhone 0.2.0 build 11 installation
  and surviving process. Production HTTPS MCP tools, per-asset remarks, private
  images, recording frames, and the vision queue passed. Initial SQLite
  relocation completed; later FAST releases retain its stable physical path.
  Browser, physical Share Sheet interaction, and provider connection acceptance
  remain Bruno-owned. No backup or CI/CD ran.

## 2026-04-22 — DB removed, filesystem is the only source of truth

### Session summary

Stripped the database out of the app. Uploads are now stored as
`<uuid>__<sanitized-original-name>.<ext>` directly on the `public`
disk. No migrations, no models, no SQLite. Session, cache, and queue
use `file` / `file` / `sync` drivers.

### Files changed

- `app/Http/Controllers/UploadController.php` — rewritten to read/write
  the filesystem directly. Keeps the same five endpoints (index, store,
  show, destroy, destroyAll).
- `.env` and `.env.example` — removed DB vars; switched session/cache
  to file, queue to sync.
- `phpunit.xml` — removed `DB_CONNECTION` / `DB_DATABASE` test env.

### Files deleted

- `database/database.sqlite`
- `database/migrations/*` (all four skeleton + uploads migrations)
- `app/Models/Upload.php`
- `app/Models/User.php`
- `database/factories/UserFactory.php`
- `database/seeders/DatabaseSeeder.php`
- `app/Models/` directory (now empty, removed)

### Current state

- Laravel 12 / PHP 8.4+. No database. All metadata encoded in the
  stored filename.
- End-to-end verified via a tinker-equivalent smoke script:
  store / show / listUploads / destroy / destroyAll / 404 on unknown
  UUID / 422 on blocked extension — all pass.
- Existing feature test (`tests/Feature/ExampleTest.php`, hits `/`
  and expects 200) still passes.
- Sanitization confirmed: `my photo (édition spéciale) !.png` →
  `my-photo-edition-speciale.png`.
- The Blade view (`resources/views/upload.blade.php`) needed no
  changes — the controller now returns a `Collection` of `stdClass`
  objects with the same property names the view already used
  (`uuid`, `original_name`, `size`, `mime_type`, `path`).

### Docs updated this session

- `~/docs/upload/00-context/architecture.md` — topology no longer
  shows a metadata store; new storage-layer section describes the
  filename convention and sanitization.
- `~/docs/upload/02-features/upload-flow/design.md` — every endpoint
  description rewritten to describe filesystem lookups; delete-all
  simplified.
- `~/docs/upload/03-logs/decisions.md` — added the "Remove the
  database entirely" decision entry for 2026-04-22, with rationale and
  trade-offs.

### Pending / suggested next steps

- No auto-cleanup policy exists. If disk fills up, a scheduled prune
  (e.g. "delete files older than 30 days") is the natural next
  feature. Requires Bruno's call.
- Feature tests for the upload flow would be cheap to add now that
  the whole flow is file-based (no DB setup). None added this session.

### Key decisions (this session)

- Flat filename convention (`<uuid>__<name>.ext`) rather than
  per-upload subdirectory. Simpler listing, simpler delete.
- Sanitize filenames to ASCII safe-set. The UUID prefix is always a
  clean v4, so lookup is never ambiguous even if the user name
  collapses to the fallback `file`.
- MIME is detected via `mime_content_type()` on the full path rather
  than via the `Storage` facade (avoids a static-analysis false
  positive and has no runtime downside).
- Kept `UploadController` as a single class with small private
  helpers; did not extract a service or repository. Product is one
  feature, scaffolding would be premature.


## 2026-10-03 — Project feedback MVP (local implementation)

- Replaced the unstructured public upload screen with a private, authenticated Laravel/Tailwind workspace. No public registration; the personal account is provisioned by `php artisan uploadiny:account`.
- Website/backend remain at the repository root; Expo app, native Share Extension, and build tooling remain under `mobile/`.
- SQLite stores projects, upload chunks, image feedback, and description jobs. Originals and annotated PNGs are stored on the private local disk. Every image route requires a browser session or API bearer credential.
- Projects support create/edit/delete. Images can move between projects while retaining their original chunk and feedback. Project deletion removes current project images, feedback, and files; moved images survive deletion of their former project.
- One upload action is one chunk, including a single image. Website and Share Extension start a draft, append images individually, and publish only when the full expected group arrives. Incomplete groups never replace the latest chunk. The latest project chunk includes only images currently in that project.
- The editor supports freehand drawing, arrows, boxes, undo/redo, and written feedback. Saved annotated PNGs and normalized drawing data accompany original images in the agent response. Feedback revisions reject stale concurrent edits.
- OpenAI vision description jobs run through the database queue. Pending/failed descriptions do not block feedback or retrieval. A retry action is available. Live local verification passed with the supplied project credential: two uploaded images received non-empty GPT-4.1 nano descriptions through the database queue, and the authenticated latest-chunk API returned them. The credential is stored only in the private local .env; deployment configuration remains pending.
- New shared dynamic command: `~/Herd/.dynamic-commands/uploadiny.md`. It retrieves the selected project's latest chunk through authenticated API calls and preserves source feedback. The old screenshot command is not part of this workflow.
- Existing local uploads were authorized for deletion; the old local directory contained no regular uploads. No remote production files were touched.
- Native endpoint targets `https://uploadiny.com/api`. iPhone sharing selects a project, uploads multiple images as one chunk, and retains success until tapped. HEIC/HEIF/TIFF Share Sheet representations are converted to JPEG before transfer. Browser uploads support JPEG, PNG, WebP, GIF, and BMP; HEIC photos should use iPhone sharing or be exported to JPEG first.
- Deployed to https://uploadiny.com with proxied Cloudflare DNS, strict origin TLS, an isolated application directory, and a persistent Supervisor database-queue worker matching the PHP-FPM application user. Production API smoke passed: private login, project CRUD, exact chunk completion, latest chunk, original download, feedback, image move, and live GPT-4.1 nano descriptions. Temporary smoke data was removed. iPhone build 4 is signed, installed, launched, and independently verified running. Browser/E2E and physical Share Sheet interaction acceptance remain Bruno-owned.

- Final checks: 23 PHPUnit tests / 320 assertions, production Vite build, live local authenticated HTTP flow, Swift type checking, and iOS simulator build. No browser visual acceptance or physical-iPhone acceptance claimed.
- Abandoned draft uploads are discarded after 24 hours by a delayed database-queue job; published chunks are never discarded by this cleanup. Client cancellation attempts immediate cleanup. Comment-only edits retain unchanged drawings even when preview is unavailable.

- iOS 27 launch compatibility: reused Taxiny's scene lifecycle config plugin without upgrading dependencies. Build 4 declares a scene manifest, creates its window from the connected scene, and preserves URL/background forwarding. Three plugin regression checks and mobile TypeScript pass. Shared `do uploadiny` now defaults to the verified production API.


## 2026-10-04 — 0.1.0 first versioned public source release

- The complete Laravel website/API and `mobile/` iPhone source are prepared as
  the first public source release at `brunocfalcao/uploadiny`.
- The browser editor now has direct regression coverage for Cmd/Ctrl drawing
  undo/redo, editable and modal exclusion, and keyboard project-picker
  navigation, typeahead, Escape, and programmatic-selection synchronization.
- PHPStan level 6, PHP Insights metrics, Composer's locked advisory scan,
  PHPUnit, JavaScript regression tests, and the production Vite build are
  configured for the release source. PHPMD is not enforced on PHP 8.5 because
  its current release contaminates its own report stream with vendor
  deprecations.
- The iPhone release build advances from build 4 to build 5. The tracked Share
  Extension configuration remains the authority for its production API URL.


## 2026-10-04 — 0.1.1 bearer-token and iPhone credential security

- `/api` uses Laravel Sanctum bearer authentication with session guards disabled.
  iPhone tokens can list projects and upload; coding-agent tokens can read
  projects, feedback, and private images. Each scope rejects the other role’s
  operations. The retired global upload key has no compatibility path.
- The iPhone obtains its short-lived limited token from an HTTPS sign-in endpoint.
  The Share Extension clears the password, persists only that token in a
  `WhenUnlockedThisDeviceOnly` Keychain item, rejects redirects, and removes its
  credential when a request returns 401. The release build no longer embeds a
  usable credential in its plist or build settings.
- Website login and device-token attempts are rate limited with normalized,
  bounded credential keys. Existing website sessions and Bruno’s current
  password remain unchanged. The password strength is an accepted residual
  risk until Bruno elects to change it.
- The workspace has a `Revoke iPhone access` action, and the private
  `uploadiny:agent-token` command issues, rotates, or revokes the separate
  coding-agent token without printing it.
- Regression coverage exercises direct issued bearer tokens, legacy/wrong/
  revoked/expired rejection, ability separation, token replacement isolation,
  malformed throttled credential input, private download headers, and the
  native Keychain/HTTPS/no-redirect/no-embedded-token source contract.


## 2026-10-04 — 0.1.2 annotation canvas release

- The editor groups pen, arrow, line, rectangle, ellipse and whole-mark eraser
  tools with adjustable thickness, preset/custom colors, actual-scale zoom and
  fit-to-canvas. The image stays centered on a scrollable canvas; drawings retain
  normalized coordinates and the original image remains untouched.
- Undo/redo now restores complete drawing states, including erasing and clearing.
  Existing Cmd/Ctrl shortcuts remain active outside editable fields.
- Persistent drawing-state coverage proves erase/undo/redo, clear/undo,
  cancelled-eraser restoration, history reset when switching images, and stable
  normalized coordinates/thickness across zoom and resize. Shape geometry and
  server persistence remain covered separately.


## 2026-10-04 — callouts and recording support

- Annotation creates a target rectangle, connected arrow and editable text box.
  Both boxes move and resize independently, share the selected ink color, and
  participate in undo/redo. Callout text and geometry persist for the agent;
  the annotated PNG includes the text.
- Website and native sharing accept MP4/MOV/M4V recordings alongside images
  in one upload chunk. Videos stay private, play with native browser controls,
  support range requests for seeking, and accept written timestamped feedback.
  Videos skip the still-image description workflow. Existing API names remain
  compatible; each entry adds media_type, and videos use not_applicable for
  description_status. Unsupported browser codecs offer original download.
- Immediate checks: local mocked-API canvas creation/text/width/height/color/
  undo/redo/export and synthetic MP4 play/pause/seek/comment save; PHP mixed
  chunks/private range responses/agent feedback; Vite, JS tests, PHPStan,
  mobile TypeScript/security contracts and native Swift typecheck.
- Release coverage still needs persistent callout geometry/history cases:
  edge placement, independent target/text-box resize and movement, clamping,
  pointer cancellation, text/color undo, reopen/edit/export, and escaped text.
  Physical iPhone mixed screenshot/recording sharing and Safari playback of
  an actual iPhone recording remain unverified.


## 2026-10-04 — 0.1.3 build 8 deployment

- Deployed the current workspace to uploadiny.com and installed the signed
  0.1.3 build 8 on Bruno's paired physical iPhone. App-list and surviving
  process evidence confirm the installed version and launch.
- Production smoke verified a mixed screenshot/MP4 chunk, private video range
  requests, phone/agent ability separation, authenticated editor/player markup,
  callout text persistence, annotated PNG download and recording feedback.
  Only the release-created project, tokens and session were removed afterward.
- Website source and asset hashes match the deployment manifest. Production
  queue worker reloaded the new code. Existing data, account, credentials and
  private originals remain in place. No migrations were added.
- Targeted PHP checks: 28 tests / 419 assertions. JS: 12 tests. PHPStan, Pint,
  PHP Insights and Composer advisory checks pass. Native Swift typecheck,
  TypeScript, native contract checks and signed device build/install pass.
- Deployment uses uncommitted workspace source based on v0.1.2; no Git commit,
  tag or push was requested. .deployment.json records exact per-file hashes.
  Physical Share Sheet interaction and Safari playback of an actual iPhone
  recording remain Bruno-owned acceptance checks.


## 2026-10-04 — website playback buttons

- Recording cards expose Play recording; the video panel adds a prominent
  Play/Pause/Replay button while retaining native timeline, volume and
  fullscreen controls. A browser that blocks playback after opening the
  card can start it through the dedicated player button.
- Local synthetic-video verification covers visible Play/Pause labels and
  playback state, seeking, written feedback and switching back to an image.
  Desktop/mobile player layouts were inspected.


## 2026-10-04 — chunk gallery, navigation and transfers

- One gallery card represents each upload chunk. Its latest file is the cover;
  stacked layers and a file count indicate additional files. Chunk cards sit
  together in a responsive grid.
- The editor provides first/previous/next/last navigation within the chunk.
  Switching images or recordings, returning to the project, and transferring
  files saves pending annotations and comments first. A failed save keeps the
  current file open with its feedback intact.
- Copy or move an individual file into another existing chunk, including a
  chunk in another project. Moves retain originals and feedback; copies own
  independent original/annotated files and retain comments, annotations and
  descriptions. Failed copy transactions remove only newly copied files.
  Empty source chunks are hidden from the gallery and destination chooser.
- Validation: PHP suite 36 tests / 493 assertions; JS suite 12 tests; PHPStan,
  Pint, PHP Insights thresholds and Composer advisory checks. Built frontend
  fixture checks cover navigation, image/video feedback retention and failed
  saves. Desktop/mobile gallery and editor layouts inspected using synthetic
  screenshots. Real Safari interaction remains Bruno-owned acceptance.
- Website-only update; the installed iPhone app remains 0.1.3 build 8.
- Production smoke passed: mixed screenshot/recording chunks, private video
  seeking, cross-project copy/move, independent copies surviving deletion of
  their source, preserved callout/comments, stacked cards and hidden empty
  source chunks. Only temporary smoke projects, tokens and session were
  removed. Deployed file hashes match the deployment manifest.


## 2026-10-04 — stale login recovery

- Reproduced a stale-token login POST returning Laravel's bare 419 page.
  Fresh production login forms reach credential validation; cookies are
  secure and login responses are private/no-cache. The screenshot alone
  does not establish why Bruno's token became stale.
- Browser login POSTs with a rejected security token now redirect with 303
  to a fresh sign-in form and a clear expiry message. Credentials are not
  retried or flashed. CSRF validation remains active; JSON login requests
  and other forms keep their existing 419 response.
- New regression tests enable real CSRF middleware behavior, cover stale
  form recovery, valid-token authentication and unchanged rejection for
  JSON/other forms. Login/security checks: 11 tests / 95 assertions;
  Pint, PHPStan and PHP Insights thresholds pass.


## 2026-10-04 — 0.1.4 build 9 public-source release

- The versioned public source includes private screenshot and recording upload
  chunks, callouts, chunk navigation and transfers, stale-login recovery, and
  the refined Latest uploads gallery. The newest completed upload is clearly
  marked while each card is headed by its date.
- iOS version 0.1.4 build 9 keeps the production HTTPS endpoint and limited
  Keychain-held device credential contract. The source tag and signed device
  build use the same version and build metadata.


## 2026-10-04 — 0.1.5 build 10 recording first-frame previews

- Recording cards and stacked gallery layers lazily render a cached JPEG of
  the recording's first frame from the existing private preview route. The
  feedback player uses the same frame while loading and clears late results
  after switching files or leaving the editor.
- Codec, network, and frame-extraction failures retain the recording fallback;
  playback does not start during extraction. The native app is rebuilt as
  version 0.1.5 build 10 for this product release.
