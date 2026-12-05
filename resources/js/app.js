import { requestJson, requestText } from './workspace-request';
import { createWorkspaceOperations } from './workspace-operations';
import { enhanceAgentAccess } from './agent-access';
import { confirmAction, isConfirmOpen } from './confirm-dialog';
import { chunkStartFile, rememberChunkFile } from './chunk-memory';
import { clipboardFiles } from './clipboard-files';
import { keepLoadedImages } from './gallery-images';
import { appendTarget, formatLastUpload, localizeTimes, readAppendPreference, writeAppendPreference } from './append-to-last';
enhanceAgentAccess();
document.querySelectorAll('[data-dismiss-notice]').forEach(button => button.addEventListener('click', () => {
    button.parentElement.querySelector('.notice').hidden = true;
}));
document.querySelectorAll('[data-transient-notice]').forEach(notice => {
    setTimeout(() => { notice.hidden = true; }, 6000);
});
import { enhanceProjectSelect } from './select';
enhanceProjectSelect(document.getElementById('move-project'));
import {
    annotationContainsPoint,
    commitDrawingHistory,
    drawAnnotation,
    drawSelection,
    normalizedStrokeWidth,
    positionOnCanvas,
    redoDrawingHistory,
    resetDrawingHistory,
    restoreCancelledErase,
    undoDrawingHistory,
} from './drawing';
import { createCalloutEditor } from './callout-editor';
import { drawingShortcutAction } from './drawing-shortcuts';
import { enhanceRecordingPreviews, setRecordingPoster } from './recording-previews';
import { renderReportEntries, reportSummary } from './privacy-report';

const workspace = document.querySelector('[data-workspace]');
if (workspace) {
    enhanceRecordingPreviews(workspace);
    localizeTimes(workspace);
    const config = JSON.parse(document.getElementById('workspace-config').textContent);
    const token = document.querySelector('meta[name="csrf-token"]').content;
    const dialog = document.getElementById('project-dialog');
    const moveProjectDialog = document.getElementById('move-project-dialog');
    const form = document.getElementById('project-form');
    const nameInput = document.getElementById('project-name');
    const slugInput = document.getElementById('project-slug');
    function anyDialogOpen() { return Boolean(dialog.open || moveProjectDialog?.open || isConfirmOpen()); }
    let slugEdited = false;
    const operations = createWorkspaceOperations();
    let active = null;
    let activeChunkId = null;
    let unavailableChunkFiles = null;
    let source = null;
    let strokes = [];
    let undo = [];
    let redo = [];
    let draft = null;
    let tool = 'pen';
    let selectedIndex = null;
    let eraseStart = null;
    let drawingPointer = null;
    let zoom = 1;
    let fitView = true;
    let dirty = false;
    let dirtyVersion = 0;
    let autosaveTimer = null;
    let savePromise = null;
    const cardMembership = new WeakMap();
    const fileCards = new Map();
    let openChunkFiles = config.open_chunk_images ?? [];
    let chunkGroups = readChunkGroups();
    function membership(card) {
        if (!cardMembership.has(card)) cardMembership.set(card, JSON.parse(card.dataset.chunkImages));
        return cardMembership.get(card);
    }
    function chunkCard(id) { return fileCards.get(id); }
    function chunkIdentity(id) { return chunkCard(id)?.dataset.chunk ?? (openChunkFiles.includes(id) ? config.open_chunk_id : null); }
    function updateMembership(card, files) {
        if (card) { card.dataset.chunkImages = JSON.stringify(files); cardMembership.set(card, files); }
        else openChunkFiles = files;
        chunkGroups = readChunkGroups();
    }
    function readChunkGroups() {
        fileCards.clear();
        const groups = [...document.querySelectorAll('[data-chunk-images]')].map(card => {
            const files = membership(card);
            for (const id of files) fileCards.set(id, card);
            return files;
        });
        if (openChunkFiles.length && !groups.some(files => files.includes(openChunkFiles[0]))) groups.push(openChunkFiles);
        return groups;
    }
    let uploadingChunk = null;
    let uploadController = null;
    let uploadRequest = null;
    let pollTimer = null;
    let loadGeneration = 0;
    let loadingId = null;
    let reportPage = 1;
    let reportHasNext = false;
    let reportRequest = 0;
    const canvas = document.getElementById('annotation-canvas');
    const ctx = canvas.getContext('2d');
    const video = document.getElementById('recording-player');
    const playRecordingButton = document.getElementById('recording-play');
    function syncRecordingControls() {
        const playing = !video.paused && !video.ended;
        document.getElementById('recording-play-label').textContent = playing ? 'Pause recording' : video.ended ? 'Replay recording' : 'Play recording';
        document.getElementById('recording-play-icon').toggleAttribute('hidden', playing);
        document.getElementById('recording-pause-icon').toggleAttribute('hidden', !playing);
        playRecordingButton.disabled = Boolean(video.error);
    }
    for (const event of ['play', 'pause', 'ended', 'emptied', 'loadedmetadata']) video.addEventListener(event, syncRecordingControls);
    video.addEventListener('error', () => { if (active?.media_type === 'video') document.getElementById('video-load-error').hidden = false; syncRecordingControls(); });
    playRecordingButton.addEventListener('click', async () => {
        if (active?.media_type !== 'video') return;
        if (!video.paused && !video.ended) { video.pause(); return; }
        try { await video.play(); }
        catch { notify('Playback could not start. Try the video controls or download the original.', true); }
    });
    const stage = document.getElementById('canvas-stage');
    const ink = document.getElementById('drawing-color');
    const hexField = document.getElementById('drawing-color-hex');
    const gradient = document.getElementById('color-gradient');
    const gradientThumb = document.getElementById('color-gradient-thumb');
    let gradientPick = null;
    const thickness = document.getElementById('drawing-width');
    const message = document.getElementById('workspace-message');
    let noticeTimer = null;
    const comments = document.getElementById('image-comments');
    const saveState = document.getElementById('save-state');
    const calloutEditor = createCalloutEditor({
        canvas, overlay: document.getElementById('callout-overlay'),
        point: event => positionOnCanvas(event, canvas),
        getStrokes: () => strokes, editable: () => Boolean(source) && !operations.saving && !operations.navigating && !operations.transferring,
        color: () => ink.value, width: () => normalizedStrokeWidth(thickness.value, canvas.width),
        onSelect: stroke => { selectedIndex = null; ink.value = stroke.color; thickness.value = Math.round(stroke.width * canvas.width); updateInkControls(); repaint(); },
        replace: (next, changed = false) => { strokes = next; if (changed) setDirty(); repaint(); },
        commit: (before, next) => { ({ strokes, undo, redo } = commitDrawingHistory({ strokes: before, undo, redo }, next)); setDirty(); repaint(); },
    });

    function notify(text, error = false) {
        clearTimeout(noticeTimer);
        message.textContent = text;
        message.classList.toggle('error-message', error);
        message.setAttribute('role', error ? 'alert' : 'status');
        message.setAttribute('aria-live', error ? 'assertive' : 'polite');
        message.hidden = false;
    }
    function request(url, options = {}) { return requestJson(url, options, token); }
    function projectForm(editing) {
        form.action = editing ? config.project_url : config.create_url;
        document.getElementById('project-method').value = editing ? 'PATCH' : 'POST';
        document.getElementById('project-dialog-title').textContent = editing ? 'Project settings' : 'Create project';
        document.getElementById('project-submit').textContent = editing ? 'Save project' : 'Create project';
        nameInput.value = editing ? config.project.name : '';
        slugInput.value = editing ? config.project.slug : '';
        document.getElementById('project-description').value = editing ? config.project.description || '' : '';
        const deletion = document.getElementById('delete-project-form');
        if (deletion) deletion.hidden = !editing;
        slugEdited = editing;
        dialog.showModal();
        nameInput.focus();
    }
    document.querySelectorAll('[data-new-project]').forEach(button => button.addEventListener('click', () => projectForm(false)));
    document.querySelector('[data-edit-project]')?.addEventListener('click', () => projectForm(true));
    document.querySelector('[data-close-project]').addEventListener('click', () => dialog.close());
    slugInput.addEventListener('input', () => { slugEdited = true; });
    nameInput.addEventListener('input', () => {
        if (!slugEdited) slugInput.value = nameInput.value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    });
    document.getElementById('delete-project-form')?.addEventListener('submit', async event => {
        const deleteForm = event.currentTarget;
        if (deleteForm.dataset.confirmBypass === 'true') {
            delete deleteForm.dataset.confirmBypass;
            return;
        }
        event.preventDefault();
        const accepted = await confirmAction({
            title: 'Delete project?',
            message: 'Permanently delete this project and all of its images and annotations?',
            confirmLabel: 'Delete project',
            danger: true,
        });
        if (!accepted) return;
        deleteForm.dataset.confirmBypass = 'true';
        deleteForm.submit();
    });

    const input = document.getElementById('image-input');
    const dropzone = document.getElementById('dropzone');
    let draggingChunkId = null;
    document.querySelector('[data-upload-trigger]')?.addEventListener('click', () => input.click());
    dropzone?.addEventListener('click', () => input.click());
    dropzone?.addEventListener('keydown', event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); input.click(); } });
    input?.addEventListener('change', () => { upload([...input.files]); input.value = ''; });
    for (const eventName of ['dragenter', 'dragover']) dropzone?.addEventListener(eventName, event => { if (draggingChunkId) return; event.preventDefault(); dropzone.classList.add('dragging'); });
    for (const eventName of ['dragleave', 'drop']) dropzone?.addEventListener(eventName, event => { if (draggingChunkId) return; event.preventDefault(); dropzone.classList.remove('dragging'); });
    dropzone?.addEventListener('drop', event => { if (draggingChunkId) return; upload([...event.dataTransfer.files]); });
    document.addEventListener('paste', event => {
        if (!config.project || active || anyDialogOpen() || event.target?.closest?.('input,textarea,[contenteditable]')) return;
        const files = clipboardFiles(event.clipboardData);
        if (!files.length) return;
        event.preventDefault();
        upload(files);
    });
    const appendSwitch = document.getElementById('append-to-last');
    const appendRow = document.getElementById('append-row');
    const appendCaption = document.getElementById('append-target');
    if (appendSwitch) {
        let preferenceStore = null;
        try { preferenceStore = localStorage; } catch { preferenceStore = null; }
        appendSwitch.checked = readAppendPreference(preferenceStore);
        appendSwitch.addEventListener('change', () => writeAppendPreference(preferenceStore, appendSwitch.checked));
    }
    function syncAppendTarget() {
        if (!appendRow) return;
        const latest = workspace.dataset.latest ?? '';
        appendRow.hidden = !latest;
        if (appendCaption) appendCaption.textContent = latest ? formatLastUpload(workspace.dataset.latestCompleted, workspace.dataset.latestCount) : '';
    }
    syncAppendTarget();
    document.getElementById('cancel-upload')?.addEventListener('click', () => { uploadController?.abort(); uploadRequest?.abort(); });
    async function upload(files) {
        if (!files.length || operations.busy || draft || eraseStart || calloutEditor.busy()) return;
        if (files.some(file => /\.(heic|heif|tiff?)$/i.test(file.name))) { notify('Use JPEG, PNG, WebP, GIF or BMP here. The iPhone share button converts HEIC photos automatically.', true); return; }
        const oversized = files.find(file => file.size > 95 * 1024 * 1024);
        if (oversized) { notify(`${oversized.name} is larger than 95 MB. Trim or compress it before uploading.`, true); return; }
        if (active) { calloutEditor.finishText(); if (dirty && !await saveFeedback()) return; if (!leaveEditor()) return; }
        operations.loading = true;
        uploadController = new AbortController();
        let publishing = false;
        const appendTo = appendTarget(Boolean(appendSwitch?.checked), workspace.dataset.latest);
        let chunkId = null;
        const progress = document.getElementById('upload-progress');
        progress.hidden = false;
        const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
        let sentBytes = 0;
        function showProgress(bytes, index) {
            const percent = totalBytes ? Math.min(100, Math.round(bytes / totalBytes * 100)) : 0;
            progress.querySelector('progress').value = percent;
            progress.querySelector('span').textContent = `${index + 1} / ${files.length} · ${percent}%`;
        }
        try {
            // Cancel never aborts the draft request itself: the server may already have created the draft, and an aborted request
            // would lose its id. The page is released at once; a draft that arrives afterwards is discarded (the phone share sheet does the same).
            const starting = request(config.upload_url, { method: 'POST', body: JSON.stringify(appendTo ? { image_count: files.length, append_to: appendTo } : { image_count: files.length }) });
            const cancelSignal = uploadController.signal;
            const draft = await new Promise((resolve, reject) => {
                const stop = () => {
                    reject(new Error('Upload cancelled.'));
                    starting.then(late => request(`/chunks/${late.id}`, { method: 'DELETE', timeoutMs: 10000 })).catch(() => { /* A start that never answered stays with the one-day cleanup. */ });
                };
                cancelSignal.addEventListener('abort', stop, { once: true });
                starting.then(started => { cancelSignal.removeEventListener('abort', stop); resolve(started); }, error => { cancelSignal.removeEventListener('abort', stop); reject(error); });
            });
            chunkId = draft.id;
            uploadingChunk = chunkId;
            for (let index = 0; index < files.length; index++) {
                if (uploadController.signal.aborted) throw new Error('Upload cancelled.');
                const file = files[index];
                await new Promise((resolve, reject) => {
                    const body = new FormData(); body.append('file', file);
                    const xhr = new XMLHttpRequest();
                    uploadRequest = xhr;
                    xhr.timeout = 600000;
                    xhr.open('POST', `/chunks/${chunkId}/images`);
                    xhr.setRequestHeader('X-CSRF-TOKEN', token);
                    xhr.setRequestHeader('Accept', 'application/json');
                    xhr.upload.addEventListener('progress', event => { if (event.lengthComputable) showProgress(sentBytes + Math.min(file.size, event.loaded), index); });
                    xhr.addEventListener('load', () => {
                        if (xhr.status >= 200 && xhr.status < 300) resolve();
                        else {
                            let payload = {}; try { payload = JSON.parse(xhr.responseText); } catch { /* Proxy response. */ }
                            reject(new Error(Object.values(payload.errors || {}).flat()[0] || payload.message || `File upload failed (${xhr.status}).`));
                        }
                    });
                    xhr.addEventListener('timeout', () => reject(new Error('File upload timed out. Try again when the connection is stable.')));
                    xhr.addEventListener('error', () => reject(new Error('Connection interrupted. Check your project before trying again.')));
                    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')));
                    xhr.send(body);
                });
                sentBytes += file.size; showProgress(sentBytes, index);
            }
            publishing = true;
            await request(`/chunks/${chunkId}/complete`, { signal: uploadController.signal, timeoutMs: 600000, method: 'POST' });
            uploadingChunk = null; operations.loading = false;
            location.reload();
        } catch (error) {
            if (chunkId) { try { await request(`/chunks/${chunkId}`, { method: 'DELETE', timeoutMs: 10000 }); } catch { /* Never delete a completed group after a lost response. */ } }
            uploadingChunk = null; operations.loading = false; progress.hidden = true;
            notify(`${error.message} ${publishing ? 'Check your project before uploading again; this group may already be published.' : 'Incomplete groups are not published.'}`, true);
        } finally { uploadRequest = null; uploadController = null; }
    }

    canvas.addEventListener('keydown', event => {
        if (!source || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        if (event.key === 'Enter' && tool === 'callout') {
            event.preventDefault();
            const box = canvas.getBoundingClientRect();
            calloutEditor.place({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }, true);
        } else if (event.key === 'Tab' && tool === 'callout' && strokes.some(stroke => stroke.tool === 'callout')) {
            event.preventDefault(); calloutEditor.selectNext();
        }
    });
    document.getElementById('add-callout')?.addEventListener('click', () => {
        if (!source || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        const box = canvas.getBoundingClientRect();
        calloutEditor.place({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }, true);
    });
    document.getElementById('select-callout')?.addEventListener('click', () => calloutEditor.selectNext());
    function currentChunk() { return unavailableChunkFiles ?? (chunkGroups.find(files => files.includes(active?.id)) || (active ? [active.id] : [])); }
    function updateChunkNavigation() {
        const files = currentChunk(); const index = files.indexOf(active?.id); const busy = operations.editorBusy;
        document.getElementById('chunk-position').textContent = unavailableChunkFiles !== null ? `File removed · ${files.length} ${files.length === 1 ? 'file' : 'files'}` : files.length ? `${index + 1} of ${files.length}` : '';
        document.getElementById('first-file').disabled = busy || index <= 0;
        document.getElementById('previous-file').disabled = busy || index <= 0;
        document.getElementById('next-file').disabled = busy || index < 0 || index >= files.length - 1;
        document.getElementById('last-file').disabled = busy || index < 0 || index >= files.length - 1;
        document.getElementById('duplicate-image').disabled = busy || !active || active.media_type === 'video';
        const openMoveButton = document.getElementById('open-move-project');
        if (openMoveButton) openMoveButton.disabled = busy || !active;
    }
    for (const [id, offset] of [['first-file', 'first'], ['previous-file', -1], ['next-file', 1], ['last-file', 'last']]) {
        document.getElementById(id).addEventListener('click', () => {
            const files = currentChunk(); const index = files.indexOf(active?.id);
            const next = offset === 'first' ? 0 : offset === 'last' ? files.length - 1 : index + offset;
            if (next >= 0 && next < files.length) openImage(files[next]);
        });
    }
    document.getElementById('duplicate-image').addEventListener('click', async () => {
        if (!active || active.media_type === 'video' || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        calloutEditor.finishText();
        if (dirty && !await saveFeedback()) return;
        const id = active.id;
        operations.transferring = true; comments.disabled = true; updateChunkNavigation();
        let copy;
        try {
            copy = await request(`/images/${id}/duplicate`, { method: 'POST' });
            const card = chunkCard(id);
            updateMembership(card, [...(card ? membership(card) : currentChunk()), copy.id]);
            if (chunkIdentity(id) === workspace.dataset.latest) workspace.dataset.latestCount = String(Number(workspace.dataset.latestCount) + 1);
            invalidateDestinations(); pageVersion++;
        } catch (error) { notify(error.message, true); }
        finally { operations.transferring = false; comments.disabled = false; updateChunkNavigation(); }
        if (!copy) return;
        await openImage(copy.id);
        if (active?.id === copy.id) notify("Duplicated — you're editing the copy.");
    });
    function finishNavigation() { operations.navigating = false; loadingId = null; comments.disabled = false; updateChunkNavigation(); }
    // History decides which view the owner sees: a file request that is still pending (or still decoding, for Back
    // to the gallery) is invalidated so its late result cannot rewrite the address or reopen the editor.
    function cancelPendingLoad(keep = false) {
        if (!operations.navigating || keep) return;
        loadGeneration++;
        finishNavigation();
        document.getElementById('save-feedback').disabled = !active;
        // The cancelled load had already retired the shown file's description poll; resume it under the new generation.
        const state = document.getElementById('vision-status').dataset.state;
        if (active && ['pending', 'processing'].includes(state)) showDescription({ ...active, description_status: state }, loadGeneration, active.id);
    }
    function scheduleAutosave() {
        clearTimeout(autosaveTimer);
        if (unavailableChunkFiles !== null) return;
        autosaveTimer = setTimeout(() => {
            if (!active || !dirty) return;
            if (draft || eraseStart || calloutEditor.busy() || operations.editorBusy) { scheduleAutosave(); return; }
            saveFeedback(true);
        }, 700);
    }
    function setDirty() { dirty = true; dirtyVersion++; saveState.textContent = 'Unsaved changes'; scheduleAutosave(); }
    function repaint(showSelection = true) {
        if (!source) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        [...strokes, ...(draft ? [draft] : [])].forEach(stroke => drawAnnotation(ctx, stroke, canvas.width, canvas.height));
        if (showSelection && strokes[selectedIndex]) drawSelection(ctx, strokes[selectedIndex], canvas.width, canvas.height);
        document.getElementById('delete-mark').disabled = operations.saving || !strokes[selectedIndex];
        document.getElementById('undo-drawing').disabled = operations.saving || !undo.length;
        document.getElementById('redo-drawing').disabled = operations.saving || !redo.length;
        document.getElementById('clear-drawing').disabled = operations.saving || !strokes.length;
        calloutEditor.render();
    }
    function syncImageUrl(id, mode = 'replace') {
        const params = new URLSearchParams(location.search);
        if (id) params.set('image', id); else params.delete('image');
        const query = params.toString();
        const url = `${location.pathname}${query ? `?${query}` : ''}${location.hash}`;
        if (url === `${location.pathname}${location.search}${location.hash}`) return;
        history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', url);
    }
    function leaveEditor(invalidate = true, allowDirty = false) {
        if (operations.saving) { notify('Wait for your feedback to finish saving.'); return false; }
        calloutEditor.finishText();
        if (dirty && !allowDirty) return false;
        clearTimeout(autosaveTimer);
        clearTimeout(pollTimer);
        if (invalidate) loadGeneration++;
        calloutEditor.reset(); selectedIndex = null;
        video.pause(); video.removeAttribute('src'); video.removeAttribute('poster'); video.load();
        reportRequest++; document.getElementById('report-entries').replaceChildren();
        active = null; activeChunkId = null; unavailableChunkFiles = null; source = null; dirty = false;
        if (moveProjectDialog?.open) moveProjectDialog.close();
        document.getElementById('editor').hidden = true;
        document.getElementById('gallery').hidden = false;
        if (invalidate) syncImageUrl(null);
        return true;
    }
    async function closeEditor() {
        if (operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        calloutEditor.finishText();
        if (dirty && unavailableChunkFiles === null && !await saveFeedback()) return;
        let allowDirty = false;
        if (dirty) {
            allowDirty = await confirmAction({
                title: 'Unsaved feedback',
                message: 'Leave without saving your feedback?',
                confirmLabel: 'Leave without saving',
                danger: true,
            });
            if (!allowDirty) return;
        }
        if (!leaveEditor(true, allowDirty)) return;
        const announced = arrivalAnnounced; arrivalAnnounced = null;
        const outcome = await refreshGallery(true);
        if (outcome === 'failed' || outcome === 'stale') location.reload();
        else { document.getElementById('gallery').focus(); if (announced) notifyTransient('New upload arrived.'); }
    }
    document.getElementById('close-editor').addEventListener('click', closeEditor);
    function removeEmptyGalleryCard(card) {
        if (!card) return;
        const container = card.closest?.('.chunk-card') ?? (card.parentElement?.tagName?.toLowerCase?.() === 'article' ? card.parentElement : card);
        container?.remove?.();
        if (container) chunkGroups = readChunkGroups();
    }
    async function reconcileImageMembership(id, generation, chunkId = chunkIdentity(id)) {
        if (!chunkId || !config.chunk_files_url) return null;
        let files;
        try { ({ files } = await request(config.chunk_files_url.replace('__chunk__', encodeURIComponent(chunkId)))); }
        catch (error) { if (error.status !== 404) return null; files = []; }
        if (generation !== loadGeneration || !Array.isArray(files)) return null;
        const card = chunkCard(id);
        updateMembership(card, files);
        if (!files.length) removeEmptyGalleryCard(card);
        return files;
    }
    window.addEventListener('popstate', async () => {
        const id = new URLSearchParams(location.search).get('image');
        if (!id) {
            if (!active) {
                loadGeneration++;
                clearTimeout(autosaveTimer);
                clearTimeout(pollTimer);
                leaveEditor(false);
                finishNavigation();
                return;
            }
            cancelPendingLoad();
            await closeEditor();
            if (active) syncImageUrl(active.id);
            return;
        }
        if (!chunkGroups.some(files => files.includes(id)) && active?.id !== id) {
            syncImageUrl(active?.id ?? null);
            return;
        }
        cancelPendingLoad(active?.id === id && loadingId === id);
        if (active?.id === id) return;
        await openImage(id, false, true);
        if (active && active.id !== id) syncImageUrl(active.id);
    });
    let viewStore = null;
    try { viewStore = localStorage; } catch { viewStore = null; }
    function clearDropTargets() {
        document.querySelectorAll('.project-link.drop-target').forEach(link => link.classList.remove('drop-target'));
    }
    async function moveChunkToProject(chunkId, targetProjectId, targetProjectName) {
        if (!chunkId || !targetProjectId || targetProjectId === config.project?.id || !config.chunk_move_url || operations.busy) return;
        operations.transferring = true;
        try {
            const result = await request(config.chunk_move_url.replace('__chunk__', encodeURIComponent(chunkId)), {
                method: 'PATCH',
                body: JSON.stringify({ project_id: targetProjectId }),
            });
            invalidateDestinations();
            pageVersion++;
            operations.transferring = false;
            const outcome = await refreshGallery(true);
            if (outcome === 'failed' || outcome === 'stale') { location.reload(); return; }
            const destination = result.project_name || targetProjectName || 'another project';
            notifyTransient(result.moved_count > 1 ? `Moved ${result.moved_count} files to ${destination}.` : `Moved to ${destination}.`);
        } catch (error) {
            operations.transferring = false;
            notify(error.message, true);
        }
    }
    const projectNav = document.querySelector('.project-nav');
    projectNav?.addEventListener('dragover', event => {
        if (!draggingChunkId) return;
        const link = event.target?.closest?.('.project-link[data-project-id]');
        if (!link || Number(link.dataset.projectId) === config.project?.id) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
        clearDropTargets();
        link.classList.add('drop-target');
    });
    projectNav?.addEventListener('dragleave', event => {
        const link = event.target?.closest?.('.project-link[data-project-id]');
        if (link && !link.contains(event.relatedTarget)) link.classList.remove('drop-target');
    });
    projectNav?.addEventListener('drop', event => {
        const link = event.target?.closest?.('.project-link[data-project-id]');
        clearDropTargets();
        const chunkId = draggingChunkId || event.dataTransfer?.getData?.('application/x-uploadiny-chunk');
        draggingChunkId = null;
        if (!link || !chunkId) return;
        const targetProjectId = Number(link.dataset.projectId);
        if (!targetProjectId || targetProjectId === config.project?.id) return;
        event.preventDefault();
        moveChunkToProject(chunkId, targetProjectId, link.dataset.projectName);
    });
    const boundTiles = new WeakSet();
    function bindGallery() {
        document.querySelectorAll('[data-open-image]').forEach(button => {
            if (boundTiles.has(button)) return;
            boundTiles.add(button);
            button.addEventListener('click', () => {
                const start = chunkStartFile(viewStore, button.dataset.chunk, membership(button)) ?? button.dataset.openImage;
                openImage(start, start === button.dataset.openImage && button.dataset.playRecording === 'true');
            });
            button.addEventListener('dragstart', event => {
                if (!config.project || !config.chunk_move_url || operations.busy) { event.preventDefault(); return; }
                draggingChunkId = button.dataset.chunk;
                button.classList.add('is-dragging');
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('application/x-uploadiny-chunk', draggingChunkId);
                    event.dataTransfer.setData('text/plain', draggingChunkId);
                }
            });
            button.addEventListener('dragend', () => {
                draggingChunkId = null;
                button.classList.remove('is-dragging');
                clearDropTargets();
            });
        });
    }
    bindGallery();
    const initialImage = new URLSearchParams(location.search).get('image');
    if (initialImage) {
        if (chunkGroups.some(files => files.includes(initialImage))) {
            const initialGeneration = loadGeneration + 1;
            openImage(initialImage, false, true).then(() => {
                if (initialGeneration !== loadGeneration || active?.id === initialImage) return;
                leaveEditor();
            });
        }
        else leaveEditor();
    }
    async function openImage(id, playRecording = false, fromUrl = false, recovering = false) {
        if (operations.editorBusy || active?.id === id) return;
        if (draft || eraseStart || calloutEditor.busy()) { notify('Finish your current drawing before switching files.'); return; }
        calloutEditor.finishText();
        if (dirty && !await saveFeedback()) return;
        operations.navigating = true; loadingId = id; comments.disabled = true; updateChunkNavigation();
        document.getElementById('save-feedback').disabled = true;
        const generation = ++loadGeneration;
        const openingChunkId = chunkIdentity(id);
        const openingCard = chunkCard(id);
        const openingFiles = chunkGroups.find(files => files.includes(id)) ?? [];
        try {
            const data = await request(`/images/${id}`);
            if (generation !== loadGeneration) return;
            const fromGallery = !active;
            if (active && !leaveEditor(false)) { finishNavigation(); return; }
            calloutEditor.reset(); selectedIndex = null;
            active = data; activeChunkId = openingChunkId; dirty = false; source = null;
            rememberChunkFile(viewStore, chunkIdentity(data.id), data.id);
            syncImageUrl(data.id, fromGallery && !fromUrl ? 'push' : 'replace');
            showTransferDestinations(data.id);
            ({ strokes, undo, redo } = resetDrawingHistory(data.annotations)); draft = null; eraseStart = null; zoom = 1; fitView = true;
            comments.value = data.comments;
            saveState.textContent = '';
            document.getElementById('editor-name').textContent = data.name;
            document.getElementById('download-original').href = `/images/${id}/download`;
            document.getElementById('duplicate-image').hidden = data.media_type === 'video';
            document.getElementById('duplicate-image').title = data.media_type === 'privacy_report' ? 'Duplicate the original report without feedback' : 'Duplicate the original image without annotations';
            document.getElementById('move-project').value = config.project.id;
            document.getElementById('move-project').dispatchEvent(new Event('change'));
            document.getElementById('gallery').hidden = true;
            document.getElementById('editor').hidden = false;
            document.getElementById('save-feedback').disabled = true;
            const imageError = document.getElementById('image-load-error');
            imageError.hidden = true;
            canvas.hidden = true;
            const recording = data.media_type === 'video';
            const report = data.media_type === 'privacy_report';
            document.getElementById('annotation-actions').hidden = recording || report;
            document.getElementById('drawing-workspace').hidden = recording || report;
            document.getElementById('video-workspace').hidden = !recording;
            document.getElementById('report-workspace').hidden = !report;
            document.getElementById('vision-section').hidden = recording || report;
            document.getElementById('video-load-error').hidden = true;
            if (report) {
                reportPage = 0;
                loadReportPage(data, 1);
                document.getElementById('save-feedback').disabled = false;
                finishNavigation(); document.getElementById('editor-name').focus({ preventScroll: true });
                return;
            }
            if (recording) {
                video.removeAttribute('poster');
                setRecordingPoster(video, data.preview_url, () => generation === loadGeneration && active?.id === id);
                video.src = data.preview_url; video.load(); syncRecordingControls();
                if (playRecording) video.play().catch(() => { /* Browsers may require another tap on Play. */ });
                document.getElementById('save-feedback').disabled = false;
                finishNavigation(); document.getElementById('editor-name').focus({ preventScroll: true });
                return;
            }
            updateChunkNavigation(); showDescription(data, generation, id);
            const image = new Image();
            image.onload = () => {
                if (generation !== loadGeneration) return;
                source = image;
                const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
                canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                canvas.hidden = false;
                document.getElementById('save-feedback').disabled = false;
                document.getElementById('canvas-dimensions').textContent = `${image.naturalWidth} × ${image.naturalHeight}`;
                finishNavigation(); sizeCanvas();
                repaint();
            };
            image.onerror = () => {
                if (generation !== loadGeneration) return;
                imageError.textContent = 'This browser cannot preview this format. Download the original to inspect it. Written feedback can still be saved.';
                imageError.hidden = false;
                finishNavigation(); document.getElementById('save-feedback').disabled = false;
            };
            image.src = data.preview_url;
            document.getElementById('editor-name').focus({ preventScroll: true });
        } catch (error) {
            if (generation !== loadGeneration) return;
            if (error.status === 404 && !recovering) {
                const files = await reconcileImageMembership(id, generation, openingChunkId);
                if (generation !== loadGeneration) return;
                if (!fromUrl && Array.isArray(files) && !files.includes(id)) {
                    const index = openingFiles.indexOf(id);
                    const neighbour = files[Math.min(Math.max(index, 0), files.length - 1)];
                    if (neighbour) {
                        finishNavigation();
                        await openImage(neighbour, playRecording, false, true);
                        return;
                    }
                    removeEmptyGalleryCard(openingCard);
                    finishNavigation();
                    if (active && activeChunkId === openingChunkId && !files.includes(active.id)) {
                        unavailableChunkFiles = files;
                        clearTimeout(autosaveTimer); clearTimeout(pollTimer);
                        updateChunkNavigation();
                        if (dirty) {
                            syncImageUrl(active.id);
                            notify('This file is no longer in this upload chunk. Your unsaved feedback is still here; copy it before going back.', true);
                            return;
                        }
                        if (!leaveEditor(false)) return;
                    }
                    if (active) syncImageUrl(active.id);
                    else {
                        leaveEditor(false); syncImageUrl(null);
                        await refreshGallery(true);
                        if (generation !== loadGeneration) return;
                    }
                    document.getElementById('save-feedback').disabled = !active;
                    notifyTransient('This file is no longer available.');
                    return;
                }
                if (fromUrl) {
                    if (active) syncImageUrl(active.id);
                    else leaveEditor();
                }
            }
            finishNavigation(); document.getElementById('save-feedback').disabled = !active; notify(error.message, true);
        }
    }
    async function loadReportPage(asset, page) {
        const requestId = ++reportRequest;
        const summary = document.getElementById('report-summary');
        const failure = document.getElementById('report-load-error');
        const previous = document.getElementById('report-previous');
        const next = document.getElementById('report-next');
        const shown = reportPage ? summary.textContent : '';
        previous.disabled = true; next.disabled = true; failure.hidden = true;
        summary.textContent = 'Loading report entries…';
        try {
            const result = await request(`${asset.report_url}?page=${encodeURIComponent(page)}`);
            if (requestId !== reportRequest || active?.id !== asset.id) return;
            reportPage = result.page; reportHasNext = result.has_next;
            renderReportEntries(document, document.getElementById('report-entries'), result.entries);
            summary.textContent = reportSummary(result);
            previous.disabled = !result.has_previous; next.disabled = !result.has_next;
            document.querySelector('.report-table-wrap')?.scrollTo?.(0, 0);
        } catch (error) {
            if (requestId !== reportRequest || active?.id !== asset.id) return;
            summary.textContent = shown || 'The report entries could not be loaded.';
            failure.textContent = `${error.message} Download the original to read the complete file.`;
            failure.hidden = false;
            // The last loaded page stays on screen with its own navigation, so the button that failed retries
            // the same page; before any page has loaded, Next retries the first page.
            previous.disabled = reportPage <= 1; next.disabled = reportPage > 0 && !reportHasNext;
        }
    }
    document.getElementById('report-previous').addEventListener('click', () => { if (active?.media_type === 'privacy_report' && reportPage > 1) loadReportPage(active, reportPage - 1); });
    document.getElementById('report-next').addEventListener('click', () => { if (active?.media_type === 'privacy_report') loadReportPage(active, reportPage + 1); });
    function showDescription(data, generation = loadGeneration, id = active?.id) {
        if (generation !== loadGeneration || !id || active?.id !== id) return;
        clearTimeout(pollTimer);
        const text = document.getElementById('vision-description');
        const retry = document.getElementById('retry-description');
        const status = document.getElementById('vision-status');
        retry.disabled = false;
        status.textContent = data.description_status === 'ready' ? 'Ready' : data.description_status === 'failed' ? 'Unavailable' : 'Generating';
        status.dataset.state = data.description_status;
        text.parentElement.scrollTop = 0;
        if (data.description_status === 'ready') text.textContent = data.description;
        else if (data.description_status === 'failed') text.textContent = data.description_error || 'Description unavailable.';
        else text.textContent = 'Describing this image… You can add feedback now.';
        retry.hidden = data.description_status !== 'failed';
        if (['pending', 'processing'].includes(data.description_status) && active) {
            const ownerGeneration = generation;
            pollTimer = setTimeout(async () => {
                try { const updated = await request(`/images/${id}`); if (ownerGeneration === loadGeneration && active?.id === id) showDescription(updated, ownerGeneration, id); }
                catch (error) { if (ownerGeneration === loadGeneration && active?.id === id) notify(error.message, true); }
            }, 3000);
        }
    }
    const toolHints = { select: 'Select: click a mark, then press Delete to remove it.', callout: 'Annotation: click to add a callout. Drag its handles to resize; drag the rectangle or Move note to reposition.', pen: 'Pen: draw freely on the image.', arrow: 'Arrow: drag to point at a detail.', line: 'Line: drag to draw a straight line.', rectangle: 'Rectangle: drag around an area.', ellipse: 'Ellipse: drag to circle an area.', eraser: 'Eraser: drag over a mark to remove it. Undo restores it.' };
    document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => {
        if (draft || eraseStart || calloutEditor.busy()) return;
        calloutEditor.reset(); selectedIndex = null;
        tool = button.dataset.tool;
        canvas.dataset.tool = tool;
        document.getElementById('canvas-tool-hint').textContent = toolHints[tool];
        document.querySelectorAll('[data-tool]').forEach(entry => { entry.classList.toggle('active', entry === button); entry.setAttribute('aria-pressed', entry === button ? 'true' : 'false'); });
        repaint();
    }));
    function updateInkControls() {
        const preview = document.getElementById('stroke-preview');
        preview.style.width = `${thickness.value}px`;
        preview.style.height = `${thickness.value}px`;
        preview.style.backgroundColor = ink.value;
        document.getElementById('drawing-width-value').textContent = `${thickness.value} px`;
        const swatches = [...document.querySelectorAll('[data-color]')];
        const preset = swatches.some(button => button.dataset.color === ink.value);
        swatches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.color === ink.value)));
        const custom = document.querySelector('.custom-color');
        custom.style.setProperty('--custom', ink.value);
        custom.classList.toggle('selected', !preset);
        if (document.activeElement !== hexField) hexField.value = ink.value;
        const picked = gradientPick && gradientPick.color === ink.value ? gradientPick : null;
        gradientThumb.hidden = !picked;
        if (picked) { gradientThumb.style.left = `${picked.x * 100}%`; gradientThumb.style.top = `${picked.y * 100}%`; }
        gradient.setAttribute('aria-valuenow', String(Math.round((picked?.x ?? 0) * 360)));
        gradient.setAttribute('aria-valuetext', picked ? `Hue ${Math.round(picked.x * 360)} degrees, lightness ${Math.round((1 - picked.y) * 100)} percent, ${ink.value}` : 'No colour picked from the gradient');
    }
    function gradientColor(x, y) {
        const lightness = 1 - y; const chroma = 1 - Math.abs(2 * lightness - 1); const hue = x * 6 % 6; const second = chroma * (1 - Math.abs(hue % 2 - 1)); const base = lightness - chroma / 2;
        const [r, g, b] = [[chroma, second, 0], [second, chroma, 0], [0, chroma, second], [0, second, chroma], [second, 0, chroma], [chroma, 0, second]][Math.floor(hue) % 6];
        return `#${[r, g, b].map(channel => Math.round((channel + base) * 255).toString(16).padStart(2, '0')).join('')}`;
    }
    function inkGradientPosition() {
        if (gradientPick && gradientPick.color === ink.value) return gradientPick;
        const [r, g, b] = [1, 3, 5].map(index => parseInt(ink.value.slice(index, index + 2), 16) / 255);
        const high = Math.max(r, g, b); const low = Math.min(r, g, b); const delta = high - low;
        const hue = delta === 0 ? 0 : high === r ? ((g - b) / delta + 6) % 6 : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
        return { x: hue / 6, y: 1 - (high + low) / 2 };
    }
    function pickGradient(x, y, commit = true) {
        x = Math.min(1, Math.max(0, x)); y = Math.min(1, Math.max(0, y));
        const color = gradientColor(x, y); gradientPick = { x, y, color }; applyInk(color, commit);
    }
    function applyInk(color, commit = true) {
        ink.value = color;
        updateInkControls();
        if (commit) calloutEditor.changeStyle(ink.value, normalizedStrokeWidth(thickness.value, canvas.width));
    }
    function parseHex(text) {
        const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
        if (!match) return null;
        const digits = match[1].length === 3 ? [...match[1]].map(digit => digit + digit).join('') : match[1];
        return `#${digits.toLowerCase()}`;
    }
    ink.addEventListener('input', () => applyInk(ink.value, false));
    ink.addEventListener('change', () => applyInk(ink.value));
    hexField.addEventListener('change', () => { const color = parseHex(hexField.value); if (color) applyInk(color); });
    hexField.addEventListener('keydown', event => { if (event.key !== 'Enter' || event.metaKey || event.ctrlKey) return; event.preventDefault(); const color = parseHex(hexField.value); if (color) applyInk(color); });
    let gradientPointer = null;
    function pickFromPointer(event, commit = false) { const box = gradient.getBoundingClientRect(); pickGradient((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, commit); }
    gradient.addEventListener('pointerdown', event => { if (event.button !== 0) return; event.preventDefault(); gradientPointer = event.pointerId; gradient.setPointerCapture(event.pointerId); gradient.focus(); pickFromPointer(event); });
    gradient.addEventListener('pointermove', event => { if (event.pointerId === gradientPointer) pickFromPointer(event); });
    for (const type of ['pointerup', 'pointercancel']) gradient.addEventListener(type, event => { if (event.pointerId !== gradientPointer) return; gradientPointer = null; applyInk(ink.value); });
    gradient.addEventListener('keydown', event => {
        const moves = { ArrowLeft: [-1 / 72, 0], ArrowRight: [1 / 72, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] };
        if (!moves[event.key]) return;
        event.preventDefault(); event.stopPropagation();
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const start = inkGradientPosition(); const [dx, dy] = moves[event.key];
        pickGradient(((start.x + dx) % 1 + 1) % 1, start.y + dy);
    });
    hexField.addEventListener('blur', () => { hexField.value = ink.value; });
    let thicknessPointer = null;
    thickness.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        thickness.setPointerCapture(event.pointerId);
        if (calloutEditor.beginStyle()) thicknessPointer = event.pointerId;
    });
    thickness.addEventListener('input', () => {
        updateInkControls();
        const width = normalizedStrokeWidth(thickness.value, canvas.width);
        if (thicknessPointer !== null) calloutEditor.previewStyle(ink.value, width);
        else calloutEditor.changeStyle(ink.value, width);
    });
    thickness.addEventListener('change', () => {
        if (thicknessPointer === null) { calloutEditor.changeStyle(ink.value, normalizedStrokeWidth(thickness.value, canvas.width)); return; }
        calloutEditor.commitStyle(ink.value, normalizedStrokeWidth(thickness.value, canvas.width));
        thicknessPointer = null;
    });
    const cancelThickness = event => {
        if (thicknessPointer === null || event.pointerId !== thicknessPointer) return;
        const stroke = calloutEditor.cancelStyle();
        if (stroke) thickness.value = String(Math.round(stroke.width * canvas.width));
        updateInkControls();
        thicknessPointer = null;
    };
    thickness.addEventListener('pointercancel', cancelThickness);
    thickness.addEventListener('lostpointercapture', cancelThickness);
    thickness.addEventListener('pointerup', event => {
        if (thicknessPointer === null || event.pointerId !== thicknessPointer) return;
        calloutEditor.commitStyle(ink.value, normalizedStrokeWidth(thickness.value, canvas.width));
        thicknessPointer = null;
    });
    document.querySelectorAll('[data-color]').forEach(button => button.addEventListener('click', () => applyInk(button.dataset.color)));
    updateInkControls();

    function sizeCanvas() {
        if (!source) return;
        const padding = window.innerWidth <= 760 ? 48 : 72;
        const fit = Math.min(1, Math.max(1, stage.clientWidth - padding) / canvas.width, Math.max(1, stage.clientHeight - padding) / canvas.height);
        if (fitView) zoom = fit;
        canvas.style.width = `${canvas.width * zoom}px`;
        document.getElementById('canvas-zoom').textContent = `${Math.round(zoom * 100)}%`;
        document.getElementById('zoom-out').disabled = zoom <= .1;
        document.getElementById('zoom-in').disabled = zoom >= 4;
        calloutEditor.render();
    }
    function changeZoom(next, anchor = null) {
        if (!source || draft || eraseStart || calloutEditor.busy()) return;
        const before = canvas.getBoundingClientRect();
        const centerX = stage.scrollLeft + stage.clientWidth / 2;
        const centerY = stage.scrollTop + stage.clientHeight / 2;
        fitView = false;
        zoom = Math.max(.1, Math.min(4, next));
        sizeCanvas();
        const after = canvas.getBoundingClientRect();
        if (anchor && before.width > 0 && before.height > 0) {
            const fractionX = (anchor.x - before.left) / before.width;
            const fractionY = (anchor.y - before.top) / before.height;
            stage.scrollLeft = Math.max(0, stage.scrollLeft + after.left + fractionX * after.width - anchor.x);
            stage.scrollTop = Math.max(0, stage.scrollTop + after.top + fractionY * after.height - anchor.y);
            return;
        }
        const ratio = after.width / before.width;
        stage.scrollLeft = centerX * ratio - stage.clientWidth / 2;
        stage.scrollTop = centerY * ratio - stage.clientHeight / 2;
    }
    document.getElementById('zoom-out').addEventListener('click', () => changeZoom(zoom / 1.25));
    document.getElementById('zoom-in').addEventListener('click', () => changeZoom(zoom * 1.25));
    document.getElementById('zoom-fit').addEventListener('click', () => { if (!source || draft || eraseStart || calloutEditor.busy()) return; fitView = true; sizeCanvas(); stage.scrollTop = 0; stage.scrollLeft = 0; });
    new ResizeObserver(sizeCanvas).observe(stage);

    stage.addEventListener('wheel', event => {
        if (!source || !event.deltaY) return;
        if (operations.editorBusy || draft || eraseStart || calloutEditor.busy() || panning) { if (event.ctrlKey) event.preventDefault(); return; }
        event.preventDefault();
        const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
        const delta = Math.max(-100, Math.min(100, event.deltaY * lines));
        changeZoom(zoom * Math.exp(-delta * (event.ctrlKey ? .01 : .0025)), { x: event.clientX, y: event.clientY });
    }, { passive: false });

    const panHint = 'Hold Space and drag to move · scroll to zoom';
    const hintElement = document.getElementById('canvas-tool-hint');
    let panMode = false; let panning = null; let hintBeforePan = '';
    function isInteractiveTarget(target) {
        return target?.closest?.('button,summary,a,input,textarea,select,[contenteditable],[role=button],[role=link],[role=combobox],.callout-text');
    }
    function setPanMode(on) {
        if (panMode === on) return;
        panMode = on;
        stage.classList.toggle('pan-mode', on);
        if (on) { hintBeforePan = hintElement.textContent; hintElement.textContent = panHint; }
        else { panning = null; stage.classList.toggle('panning', false); if (hintElement.textContent === panHint) hintElement.textContent = hintBeforePan; }
    }
    function startPan(event) {
        if (panning || event.button !== 0 || operations.editorBusy) return;
        event.preventDefault(); event.stopPropagation();
        try { stage.setPointerCapture(event.pointerId); } catch { return; }
        panning = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: stage.scrollLeft || 0, top: stage.scrollTop || 0 };
        stage.classList.toggle('panning', true);
    }
    function endPan(event) { if (!panning || event.pointerId !== panning.pointerId) return; panning = null; stage.classList.toggle('panning', false); }
    stage.addEventListener('pointerdown', event => { if (panMode && source) startPan(event); }, true);
    stage.addEventListener('pointermove', event => {
        if (!panning || event.pointerId !== panning.pointerId) return;
        stage.scrollLeft = Math.max(0, panning.left - (event.clientX - panning.x));
        stage.scrollTop = Math.max(0, panning.top - (event.clientY - panning.y));
    });
    stage.addEventListener('pointerup', endPan);
    stage.addEventListener('pointercancel', endPan);
    document.addEventListener('keydown', event => {
        if (event.key !== ' ' || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
        if (!active || !source || anyDialogOpen() || draft || eraseStart || calloutEditor.busy()) return;
        if (isInteractiveTarget(event.target)) return;
        event.preventDefault();
        setPanMode(true);
    });
    document.addEventListener('keyup', event => { if (event.key !== ' ' || !panMode) return; if (!isInteractiveTarget(event.target)) event.preventDefault(); setPanMode(false); });
    window.addEventListener('blur', () => setPanMode(false));

    function commitStrokes(next) {
        ({ strokes, undo, redo } = commitDrawingHistory({ strokes, undo, redo }, next));
        setDirty();
        repaint();
    }
    function eraseAt(event) {
        const point = positionOnCanvas(event, canvas);
        const tolerance = 10 * canvas.width / canvas.getBoundingClientRect().width;
        strokes = strokes.filter(stroke => !annotationContainsPoint(stroke, point, canvas.width, canvas.height, tolerance));
        repaint();
    }
    canvas.addEventListener('pointerdown', event => {
        if (!source || operations.editorBusy || draft || eraseStart || calloutEditor.busy() || event.button !== 0) return;
        event.preventDefault();
        if (panMode) return;
        if (tool === 'callout') { calloutEditor.place(event); return; }
        if (tool === 'select') {
            const point = positionOnCanvas(event, canvas);
            const tolerance = 10 * canvas.width / canvas.getBoundingClientRect().width;
            const index = strokes.findLastIndex(stroke => annotationContainsPoint(stroke, point, canvas.width, canvas.height, tolerance));
            selectedIndex = index < 0 ? null : index; if (selectedIndex !== null) calloutEditor.reset(); repaint(); return;
        }
        canvas.setPointerCapture(event.pointerId);
        drawingPointer = event.pointerId;
        if (tool === 'eraser') { eraseStart = restoreCancelledErase(strokes); eraseAt(event); return; }
        const point = positionOnCanvas(event, canvas);
        draft = { tool, color: ink.value, width: normalizedStrokeWidth(thickness.value, canvas.width), points: [point, { ...point }] };
        repaint();
    });
    canvas.addEventListener('pointermove', event => {
        if (event.pointerId !== drawingPointer) return;
        if (eraseStart) { eraseAt(event); return; }
        if (!draft) return;
        const point = positionOnCanvas(event, canvas);
        if (draft.tool === 'pen') draft.points.push(point); else draft.points[1] = point;
        repaint();
    });
    canvas.addEventListener('pointerup', event => {
        if (event.pointerId !== drawingPointer) return;
        drawingPointer = null;
        if (eraseStart) {
            const before = eraseStart; eraseStart = null;
            if (before.length !== strokes.length) {
                ({ strokes, undo, redo } = commitDrawingHistory({ strokes: before, undo, redo }, strokes));
                setDirty();
            }
            repaint();
        } else if (draft) {
            const stroke = draft; draft = null;
            commitStrokes([...strokes, stroke]);
        }
    });
    canvas.addEventListener('pointercancel', event => { if (event.pointerId !== drawingPointer) return; drawingPointer = null; if (eraseStart) strokes = restoreCancelledErase(eraseStart); eraseStart = null; draft = null; repaint(); });
    document.getElementById('undo-drawing').addEventListener('click', () => { if (calloutEditor.busy()) return; calloutEditor.reset(); selectedIndex = null; if (!operations.saving && !operations.navigating && !operations.transferring && !draft && !eraseStart && undo.length) { ({ strokes, undo, redo } = undoDrawingHistory({ strokes, undo, redo })); setDirty(); repaint(); } });
    document.getElementById('redo-drawing').addEventListener('click', () => { if (calloutEditor.busy()) return; calloutEditor.reset(); selectedIndex = null; if (!operations.saving && !operations.navigating && !operations.transferring && !draft && !eraseStart && redo.length) { ({ strokes, undo, redo } = redoDrawingHistory({ strokes, undo, redo })); setDirty(); repaint(); } });
    document.getElementById('clear-drawing').addEventListener('click', () => { if (calloutEditor.busy()) return; calloutEditor.reset(); selectedIndex = null; if (!operations.saving && !operations.navigating && !operations.transferring && !draft && !eraseStart && strokes.length) commitStrokes([]); else repaint(); });
    document.getElementById('delete-mark').addEventListener('click', () => {
        if (calloutEditor.busy()) return; calloutEditor.reset();
        if (operations.editorBusy || draft || eraseStart || !strokes[selectedIndex]) return;
        const index = selectedIndex; selectedIndex = null;
        commitStrokes(strokes.filter((_, position) => position !== index));
    });
    document.addEventListener('keydown', event => {
        const action = drawingShortcutAction(event, { active, source, saving: operations.editorBusy, draft: draft || eraseStart || calloutEditor.busy(), modalOpen: anyDialogOpen(), selected: selectedIndex !== null });
        if (!action) { if (event.key === 'Escape' && selectedIndex !== null && !anyDialogOpen()) { selectedIndex = null; repaint(); } return; }
        event.preventDefault();
        if (action === 'undo' || action === 'redo') calloutEditor.finishText();
        document.getElementById(action === 'undo' || action === 'redo' ? `${action}-drawing` : action).click();
    });
    comments.addEventListener('input', setDirty);
    async function saveFeedback(automatic = false) {
        if (savePromise) {
            const saved = await savePromise;
            if (!saved || automatic || !dirty) return saved;
        }
        if (!active || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return false;
        if (unavailableChunkFiles !== null) {
            notify('This file is no longer in this upload chunk. Your unsaved feedback is still here; copy it before going back.', true);
            return false;
        }
        calloutEditor.finishText();
        clearTimeout(autosaveTimer);
        const image = active; const version = dirtyVersion;
        if (strokes.length && source) repaint(false);
        const payload = { comments: comments.value, annotations: strokes, revision: image.revision, annotated_image: strokes.length && source ? canvas.toDataURL('image/png') : null };
        operations.saving = !automatic; updateChunkNavigation();
        repaint();
        const button = document.getElementById('save-feedback'); button.disabled = !automatic;
        comments.disabled = !automatic; saveState.textContent = 'Saving…';
        savePromise = (async () => {
            let saved = false;
            try {
                const data = await request(`/images/${image.id}`, { timeoutMs: 600000, method: 'PATCH', body: JSON.stringify(payload) });
                image.revision = data.revision;
                dirty = dirtyVersion !== version;
                saveState.textContent = dirty ? 'Unsaved changes' : 'Saved'; saved = true; return true;
            } catch (error) { clearTimeout(autosaveTimer); saveState.textContent = 'Not saved'; notify(error.message, true); return false; }
            finally {
                savePromise = null; operations.saving = false; button.disabled = operations.navigating || operations.transferring; comments.disabled = operations.navigating || operations.transferring; updateChunkNavigation(); repaint();
                if (saved && dirty) scheduleAutosave();
            }
        })();
        return savePromise;
    }
    document.getElementById('save-feedback').addEventListener('click', () => saveFeedback());
    document.getElementById('retry-description').addEventListener('click', async event => {
        if (!active) return;
        const id = active.id;
        const generation = loadGeneration;
        event.currentTarget.disabled = true;
        try { const result = await request(`/images/${id}/description`, { method: 'POST' }); if (generation === loadGeneration && active?.id === id) showDescription(result, generation, id); }
        catch (error) { if (generation === loadGeneration && active?.id === id) notify(error.message, true); }
        finally { if (generation === loadGeneration && active?.id === id) document.getElementById('retry-description').disabled = false; }
    });
    let chunkDestinations = null;
    let destinationsShownFor = null;
    const targetChunk = document.getElementById('target-chunk');
    const fileActions = document.getElementById('file-actions');
    function invalidateDestinations() { chunkDestinations = null; destinationsShownFor = null; }
    // The destination list is only requested while the transfer controls are open; closed controls start from a neutral chooser.
    function showTransferDestinations(id) {
        destinationsShownFor = null;
        if (fileActions.open) { loadChunkDestinations(id); return; }
        targetChunk.replaceChildren(new Option('Choose an upload chunk…', ''));
        document.getElementById('copy-to-chunk').disabled = true;
        document.getElementById('move-to-chunk').disabled = true;
    }
    fileActions.addEventListener('toggle', () => { if (fileActions.open && active && destinationsShownFor !== active.id) loadChunkDestinations(active.id); });
    async function loadChunkDestinations(id) {
        targetChunk.replaceChildren(new Option('Loading upload chunks…', ''));
        document.getElementById('copy-to-chunk').disabled = true;
        document.getElementById('move-to-chunk').disabled = true;
        try {
            const data = await (chunkDestinations ??= request('/chunks').catch(error => { chunkDestinations = null; throw error; }));
            if (active?.id !== id) return;
            const currentChunkId = chunkIdentity(id);
            const choices = data.destinations.filter(chunk => !(chunk.chunk_id === currentChunkId && chunk.project_id === config.project.id));
            targetChunk.replaceChildren(new Option('Choose an upload chunk…', ''), new Option(`New upload chunk in ${config.project.name}`, JSON.stringify({ new_chunk: true, project_id: config.project.id })));
            for (const chunk of choices) {
                targetChunk.append(new Option(`${chunk.project_name} · ${new Date(chunk.uploaded_at).toLocaleString()} · ${chunk.file_count} files`, JSON.stringify({ chunk_id: chunk.chunk_id, project_id: chunk.project_id })));
            }
            destinationsShownFor = id;
        } catch { if (active?.id === id) targetChunk.replaceChildren(new Option('Could not load chunks. Reopen the file to retry.', '')); }
    }
    targetChunk.addEventListener('change', () => {
        document.getElementById('copy-to-chunk').disabled = !targetChunk.value;
        document.getElementById('move-to-chunk').disabled = !targetChunk.value;
    });
    for (const action of ['copy', 'move']) document.getElementById(`${action}-to-chunk`).addEventListener('click', async () => {
        if (!active || operations.editorBusy || !targetChunk.value || draft || eraseStart || calloutEditor.busy()) return;
        calloutEditor.finishText();
        if (dirty && !await saveFeedback()) return;
        operations.transferring = true; updateChunkNavigation();
        document.getElementById('copy-to-chunk').disabled = true;
        document.getElementById('move-to-chunk').disabled = true;
        comments.disabled = true;
        try {
            const result = await request(`/images/${active.id}/chunk`, { method: 'POST', body: JSON.stringify({ ...JSON.parse(targetChunk.value), action }) });
            dirty = false; operations.transferring = false; syncImageUrl(null); location.href = result.project_url;
        } catch (error) {
            operations.transferring = false; comments.disabled = false; updateChunkNavigation();
            document.getElementById('copy-to-chunk').disabled = !targetChunk.value;
            document.getElementById('move-to-chunk').disabled = !targetChunk.value;
            notify(error.message, true);
        }
    });
    async function moveActiveImageToProject(projectId, triggerButton = null) {
        if (!active || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        calloutEditor.finishText();
        if (dirty && !await saveFeedback()) return;
        operations.transferring = true; comments.disabled = true; updateChunkNavigation();
        const optionButtons = [...document.querySelectorAll('[data-move-target-project]')];
        if (triggerButton) triggerButton.disabled = true;
        optionButtons.forEach(button => { button.disabled = true; });
        try {
            const result = await request(`/images/${active.id}/project`, { method: 'PATCH', body: JSON.stringify({ project_id: Number(projectId) }) });
            dirty = false;
            syncImageUrl(null);
            if (moveProjectDialog?.open) moveProjectDialog.close();
            location.href = result.project_url;
        } catch (error) {
            notify(error.message, true);
            if (triggerButton) triggerButton.disabled = false;
            optionButtons.forEach(button => { button.disabled = false; });
        } finally {
            operations.transferring = false; comments.disabled = false; updateChunkNavigation();
        }
    }
    document.getElementById('open-move-project')?.addEventListener('click', () => {
        if (!active || operations.editorBusy || draft || eraseStart || calloutEditor.busy() || !moveProjectDialog) return;
        moveProjectDialog.showModal();
    });
    document.querySelector('[data-close-move-project]')?.addEventListener('click', () => moveProjectDialog?.close());
    moveProjectDialog?.addEventListener('click', event => { if (event.target === moveProjectDialog) moveProjectDialog.close(); });
    document.getElementById('move-project-list')?.addEventListener('click', event => {
        const option = event.target?.closest?.('[data-move-target-project]');
        if (!option) return;
        moveActiveImageToProject(option.dataset.moveTargetProject, option);
    });
    document.getElementById('move-image').addEventListener('click', event => {
        moveActiveImageToProject(document.getElementById('move-project').value, event.currentTarget);
    });
    document.getElementById('delete-image').addEventListener('click', async event => {
        if (!active || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        const trigger = event.currentTarget;
        const accepted = await confirmAction({
            title: 'Delete file?',
            message: 'Permanently delete this file and all of its feedback?',
            confirmLabel: 'Delete file',
            danger: true,
        });
        if (!accepted || !active || operations.editorBusy || draft || eraseStart || calloutEditor.busy()) return;
        operations.transferring = true; comments.disabled = true; clearTimeout(autosaveTimer); updateChunkNavigation();
        trigger.disabled = true;
        const deleted = active.id;
        const deletedChunk = chunkIdentity(deleted);
        const files = currentChunk(); const index = files.indexOf(deleted);
        const neighbour = index < 0 ? null : files[index + 1] ?? files[index - 1] ?? null;
        let removed = false;
        try { if (savePromise) await savePromise; await request(`/images/${deleted}`, { method: 'DELETE' }); dirty = false; clearTimeout(autosaveTimer); removed = true; }
        catch (error) { notify(error.message, true); trigger.disabled = false; }
        finally { operations.transferring = false; comments.disabled = false; updateChunkNavigation(); }
        if (!removed) return;
        const card = chunkCard(deleted);
        updateMembership(card, (card ? membership(card) : files).filter(id => id !== deleted));
        if (deletedChunk === workspace.dataset.latest) workspace.dataset.latestCount = String(Math.max(0, Number(workspace.dataset.latestCount) - 1));
        invalidateDestinations(); pageVersion++;
        if (!leaveEditor(false)) return;
        if (neighbour) {
            await openImage(neighbour, false, true);
            if (!active) { syncImageUrl(null); location.reload(); return; }
        } else { syncImageUrl(null); await refreshGallery(true); }
        trigger.disabled = false;
        notifyTransient('File deleted.');
    });
    window.addEventListener('pagehide', () => {
        if (uploadingChunk) fetch(`/chunks/${uploadingChunk}`, { method: 'DELETE', keepalive: true, headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token } }).catch(() => {});
    });
    window.addEventListener('beforeunload', event => { if (dirty || operations.saving || operations.loading || operations.navigating || operations.transferring) { event.preventDefault(); event.returnValue = ''; } });
    const lastChunkInterval = 8000;
    const arrivalNotice = 'New upload arrived — it will appear when you go back to the project.';
    let refreshSequence = 0;
    let pageVersion = 0;
    let polling = false;
    let arrivalAnnounced = null;
    function notifyTransient(text) {
        notify(text);
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => { if (message.textContent === text) message.hidden = true; }, 6000);
    }
    function galleryBusy() { return Boolean(active) || operations.loading || anyDialogOpen() || operations.navigating || operations.transferring || operations.saving; }
    function pageState(chunk) { return [chunk?.id ?? '', chunk?.completed_at ?? '', String(chunk?.file_count ?? '')].join('|'); }
    function shownState() { return [workspace.dataset.latest ?? '', workspace.dataset.latestCompleted ?? '', workspace.dataset.latestCount ?? ''].join('|'); }
    function applyPage(page) {
        const list = page.getElementById('chunk-list'); const next = page.querySelector('[data-workspace]'); const current = document.getElementById('chunk-list');
        if (!list || !next || !current) return false;
        const scroll = window.scrollY;
        keepLoadedImages(current, list);
        current.replaceChildren(...list.childNodes);
        const nav = document.querySelector('.project-nav'); const nextNav = page.querySelector('.project-nav');
        if (nav && nextNav) nav.replaceChildren(...nextNav.childNodes);
        for (const key of ['latest', 'latestCompleted', 'latestCount']) workspace.dataset[key] = next.dataset[key] ?? '';
        syncAppendTarget();
        chunkGroups = readChunkGroups();
        bindGallery();
        enhanceRecordingPreviews(current);
        localizeTimes(current);
        if (window.scrollY !== scroll) window.scrollTo?.(0, scroll);
        invalidateDestinations(); pageVersion++;
        if (message.textContent === arrivalNotice) message.hidden = true;
        return true;
    }
    async function refreshGallery(force = false) {
        const sequence = ++refreshSequence;
        try {
            const pageNumber = new URLSearchParams(location.search).get('page');
            const galleryUrl = config.project_url + (pageNumber ? `?page=${encodeURIComponent(pageNumber)}` : '');
            const html = await requestText(galleryUrl, { credentials: 'same-origin', headers: { Accept: 'text/html' } }, token);
            const page = new DOMParser().parseFromString(html, 'text/html');
            if (sequence !== refreshSequence) return 'stale';
            if (!force && galleryBusy()) return 'busy';
            return applyPage(page) ? 'applied' : 'failed';
        } catch { return 'failed'; }
    }
    function navigationBusy() { return operations.busy || savePromise || drawingPointer || draft || eraseStart || calloutEditor.busy(); }
    async function refreshOpenChunk() {
        if (!active || !config.chunk_files_url || navigationBusy()) return;
        const id = active.id; const chunkId = chunkIdentity(id) ?? activeChunkId;
        if (!chunkId) return;
        const version = pageVersion; const generation = loadGeneration;
        let files;
        try { ({ files } = await request(config.chunk_files_url.replace('__chunk__', encodeURIComponent(chunkId)))); }
        catch (error) { if (error.status !== 404) throw error; files = []; }
        if (version !== pageVersion || generation !== loadGeneration || active?.id !== id || navigationBusy()) return;
        const previous = currentChunk();
        if (JSON.stringify(files) === JSON.stringify(previous) && unavailableChunkFiles === null) return;
        updateMembership(chunkCard(id), files);
        unavailableChunkFiles = files.includes(id) ? null : files;
        invalidateDestinations(); pageVersion++; updateChunkNavigation();
        if (unavailableChunkFiles === null) return;
        clearTimeout(autosaveTimer); clearTimeout(pollTimer);
        if (dirty) {
            notify('This file is no longer in this upload chunk. Your unsaved feedback is still here; copy it before going back.', true);
            return;
        }
        const neighbour = files[Math.min(Math.max(previous.indexOf(id), 0), files.length - 1)];
        if (!leaveEditor(false)) return;
        if (neighbour) await openImage(neighbour, false, true);
        else { syncImageUrl(null); await refreshGallery(true); }
        notifyTransient('This file is no longer in this upload chunk.');
    }
    async function pollLastChunk() {
        if (!config.last_chunk_url || polling || document.visibilityState !== 'visible') return;
        polling = true;
        try {
            await refreshOpenChunk();
            const version = pageVersion;
            const result = await request(config.last_chunk_url);
            if (version !== pageVersion) return;
            const seen = pageState(result.chunk);
            if (seen === shownState()) return;
            const arrival = Boolean(result.chunk) && (!workspace.dataset.latest || (result.chunk.id !== workspace.dataset.latest && result.chunk.completed_at >= workspace.dataset.latestCompleted && ![...document.querySelectorAll('[data-chunk-images]')].some(card => card.dataset?.chunk === result.chunk.id)) || result.chunk.completed_at > (workspace.dataset.latestCompleted ?? '') || (result.chunk.id === workspace.dataset.latest && result.chunk.file_count > Number(workspace.dataset.latestCount)));
            const outcome = galleryBusy() ? 'busy' : await refreshGallery();
            if (outcome === 'applied') { arrivalAnnounced = null; if (arrival) notifyTransient('New upload arrived.'); }
            else if (arrival && outcome === 'busy' && arrivalAnnounced !== seen) { arrivalAnnounced = seen; notify(arrivalNotice); }
        } catch { /* Keep the existing workspace visible during connectivity interruptions. */ }
        finally { polling = false; }
    }
    if (config.last_chunk_url) {
        let pollInterval = setInterval(pollLastChunk, lastChunkInterval);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollLastChunk(); });
        window.addEventListener('pagehide', () => clearInterval(pollInterval));
        window.addEventListener('pageshow', event => { if (!event.persisted) return; clearInterval(pollInterval); pollInterval = setInterval(pollLastChunk, lastChunkInterval); pollLastChunk(); });
    }
}
