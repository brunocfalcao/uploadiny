import { createWorkspaceOperations } from './workspace-operations.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';
import * as drawing from './drawing.js';
import { createCalloutEditor } from './callout-editor.js';
import { drawingShortcutAction } from './drawing-shortcuts.js';
import { keepLoadedImages } from './gallery-images.js';
import { chunkStartFile, rememberChunkFile } from './chunk-memory.js';
import { clipboardFiles } from './clipboard-files.js';
import { renderReportEntries, reportSummary } from './privacy-report.js';
import { appendTarget, formatChunkTime, formatLastUpload, localizeTimes as localizeChunkTimes, readAppendPreference, writeAppendPreference } from './append-to-last.js';

const requestSource = readFileSync(new URL('./workspace-request.js', import.meta.url), 'utf8').replaceAll('export ', '');
const app = requestSource + '\n' + readFileSync(new URL('./app.js', import.meta.url), 'utf8').replace(/^import[\s\S]*?;\n/gm, '');
const tick = () => new Promise(resolve => setImmediate(resolve));

function memoryStorage(initial = {}) {
    const data = { ...initial };
    return { getItem: key => data[key] ?? null, setItem: (key, value) => { data[key] = String(value); }, data };
}

function workspace(t, search = '', storage = memoryStorage(), extraConfig = {}) {
    const previousDocument = globalThis.document;
    const nodes = new Map(); const timers = new Map(); const intervals = []; let timerId = 0; let reloads = 0; const popstate = []; const urlCalls = [];
    const where = { pathname: '/projects/1', search, hash: '', reload() { reloads++; } };
    const updateLocation = url => { const parsed = new URL(url, 'https://workspace.test'); where.search = parsed.search; where.hash = parsed.hash; };
    const history = { pushState(_s, _t, url) { urlCalls.push(['push', url]); updateLocation(url); }, replaceState(_s, _t, url) { urlCalls.push(['replace', url]); updateLocation(url); } };
    const remote = { chunk: { id: 'chunk-one', completed_at: 't1', file_count: 3 }, files: ['one', 'two', 'three'], fileRequests: 0, imageResponse: null, descriptionResponse: null, missingImages: extraConfig.missing_images ?? [], imageErrors: extraConfig.image_errors ?? [], holdImage: Boolean(extraConfig.hold_image), page: null, chunkResponse: null, pageResponse: null, chunkRequests: 0, pageRequests: 0 };
    let releaseHeldImage = null; let releaseDecode = null; let releaseStart = null; let failStart = null;
    class Element {
        constructor(id = '', tagName = 'div') {
            Object.assign(this, { id, tagName, value: '', textContent: '', children: [], listeners: {}, dataset: {}, style: { setProperty(name, value) { this[name] = value; } }, classList: { toggle() {}, add() {}, remove() {} }, parentElement: {}, disabled: false, hidden: false, open: false, clientWidth: 800, clientHeight: 600 });
        }
        addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
        emit(type, properties = {}) {
            const event = { type, target: this, currentTarget: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...properties };
            for (const listener of this.listeners[type] ?? []) listener(event);
            return event;
        }
        dispatchEvent(event) { this.emit(event.type); }
        click() { if (!this.disabled) this.emit('click'); }
        focus() { document.activeElement?.blur(); document.activeElement = this; this.emit('focus'); }
        blur() { if (document.activeElement === this) { document.activeElement = null; this.emit('blur'); } }
        closest(selector) { return (selector === '.callout-text' && this.className === 'callout-text') || (selector.includes('textarea') && this.tagName === 'textarea') || (selector.startsWith('input,') && this.tagName === 'input') || (selector.includes('button') && this.tagName === 'button') || (selector.includes('summary') && this.tagName === 'summary') ? this : null; }
        append(...children) { for (const child of children) { if (typeof child === 'object') child.parentElement = this; this.children.push(child); } }
        replaceChildren(...children) { this.children = []; this.append(...children); }
        setAttribute(name, value) { this.attributeMap ??= new Map(); this.attributeMap.set(name, value); }
        getAttribute(name) { return this.attributeMap?.get(name); }
        get attributes() { return [...(this.attributeMap ?? new Map())].map(([name, value]) => ({ name, value })); }
        removeAttribute() {} toggleAttribute() {} setPointerCapture() {}
        remove() { const list = this.parentElement?.children; const index = list?.indexOf?.(this); if (index >= 0) list.splice(index, 1); }
        querySelector(selector) { return this.children.find(child => child.tagName === selector) ?? node(`${this.id}:${selector}`); }
        querySelectorAll(selector) {
            const all = this.children.flatMap(child => [child, ...(child.querySelectorAll?.('*') ?? [])]);
            return all.filter(child => selector === '*' || selector === 'img[src]' && child.tagName === 'img' && child.getAttribute('src') || selector === 'time[data-local-time]' && child.tagName === 'time' && child.dataset.localTime !== undefined);
        }
        replaceWith(other) { const list = this.parentElement.children; list.splice(list.indexOf(this), 1, other); other.parentElement = this.parentElement; }
        getBoundingClientRect() { return { left: 0, top: 0, width: 640, height: 480 }; }
        getContext() { return new Proxy({ measureText: text => ({ width: text.length * 10 }) }, { get: (target, key) => target[key] ?? (() => {}) }); }
        toDataURL() { return 'data:image/png;base64,snapshot'; }
        pause() {} load() {}
    }
    const node = id => { if (!nodes.has(id)) nodes.set(id, new Element(id, id === 'image-comments' ? 'textarea' : id === 'drawing-color-hex' ? 'input' : 'div')); return nodes.get(id); };
    const document = new Element(); document.getElementById = node; document.createElement = tag => new Element('', tag);
    const card = new Element(); card.dataset = { chunkImages: '["one","two","three"]', openImage: 'one', chunk: 'chunk-one' };
    node('chunk-list').append(card);
    const tool = new Element(); tool.dataset.tool = 'callout';
    const selectTool = new Element(); selectTool.dataset.tool = 'select';
    document.visibilityState = 'visible';
    node('workspace').dataset = { latest: 'chunk-one', latestCompleted: 't1', latestCount: '3' };
    node('workspace-message').hidden = true;
    node('dismiss-message').parentElement = { querySelector: () => node('workspace-message') };
    node('flash-message').textContent = 'Project saved.';
    document.querySelector = selector => selector === '[data-workspace]' ? node('workspace') : new Element();
    const cards = () => node('chunk-list').children.length ? node('chunk-list').children : [card];
    document.querySelectorAll = selector => selector === '[data-chunk-images]' || selector === '[data-open-image]' ? cards() : selector === '[data-tool]' ? [selectTool, tool] : selector === '[data-dismiss-notice]' ? [node('dismiss-message')] : selector === '[data-transient-notice]' ? [node('flash-message')] : [];
    node('workspace-config').textContent = JSON.stringify({ project: { id: 1 }, project_url: '/projects/1', last_chunk_url: '/projects/1/last-chunk', chunk_files_url: '/projects/1/chunks/__chunk__/files', upload_url: '/projects/1/chunks/start', ...extraConfig });
    node('drawing-color').value = '#ef4444'; node('drawing-color-hex').value = '#ef4444'; node('drawing-width').value = '6';
    const assets = Object.fromEntries(['one', 'two', 'three'].map(id => [id, { id, name: id, comments: '', annotations: [], revision: 0, media_type: 'image', description_status: 'ready', preview_url: id }]));
    const writes = []; const starts = []; const deletions = []; const duplicates = []; let respond = async () => {};
    globalThis.document = document;
    t.after(() => { globalThis.document = previousDocument; });
    runInNewContext(app, {
        ...drawing, createWorkspaceOperations, createCalloutEditor, drawingShortcutAction, document, appendTarget, formatLastUpload, readAppendPreference, writeAppendPreference, localStorage: storage,
        renderReportEntries, reportSummary, enhanceAgentAccess() {}, enhanceProjectSelect() {}, enhanceRecordingPreviews() {}, localizeTimes: localizeChunkTimes, keepLoadedImages, chunkStartFile, rememberChunkFile, clipboardFiles, setRecordingPoster() {},
        window: { innerWidth: 1200, addEventListener(type, listener) { if (type === 'popstate') popstate.push(listener); } },
        history, URLSearchParams, AbortController,
        ResizeObserver: class { observe() {} }, Event: class { constructor(type) { this.type = type; } },
        Image: class { naturalWidth = 640; naturalHeight = 480; set src(value) { if (remote.holdDecode) releaseDecode = () => { remote.holdDecode = false; this.onload(); }; else this.onload(); } },
        Option: class { constructor(text, value) { this.text = text; this.value = value; } }, FormData: class { append() {} }, structuredClone,
        XMLHttpRequest: class extends Element {
            constructor() { super(); delete this.open; this.upload = new Element(); this.status = 201; this.responseText = '{}'; }
            open(method, url) { this.url = url; }
            setRequestHeader() {}
            send() { remote.xhr = this; if (!remote.holdUpload) this.emit('load'); }
            abort() { this.emit('abort'); }
        }, clearTimeout: id => timers.delete(id),
        setTimeout: callback => { timers.set(++timerId, callback); return timerId; }, setInterval: callback => { intervals.push(callback); return intervals.length; }, clearInterval() {},
        location: where, confirmAction: async () => true, isConfirmOpen: () => false,
        DOMParser: class {
            parseFromString() {
                const next = remote.page;
                const list = new Element('chunk-list'); list.append(...next.cards); list.childNodes = list.children;
                return { getElementById: id => id === 'chunk-list' && !next.noList ? list : null, querySelector: selector => selector === '[data-workspace]' ? { dataset: next.dataset } : selector === '.project-nav' ? { childNodes: ['nav'] } : null };
            }
        },
        fetch: async (url, options = {}) => {
            if (url.startsWith('/projects/1/chunks/') && url.endsWith('/files')) {
                remote.fileRequests++;
                if (remote.fileResponse) return remote.fileResponse(url);
                return { ok: true, json: async () => ({ files: remote.files.filter(id => assets[id]) }) };
            }
            if (url === '/projects/1/last-chunk') {
                remote.chunkRequests++;
                if (remote.chunkResponse) return remote.chunkResponse();
                return { ok: true, json: async () => ({ chunk: remote.chunk }) };
            }
            if (url === '/projects/1') {
                remote.pageRequests++;
                if (remote.pageResponse) return remote.pageResponse();
                return { ok: true, text: async () => '<html></html>' };
            }
            if (url === '/chunks/draft-1/complete') { remote.completions = (remote.completions ?? 0) + 1; if (remote.completeResponse) return remote.completeResponse(); return { ok: true, json: async () => ({ id: 'chunk-one' }) }; }
            if (url.startsWith('/chunks/') && options.method === 'DELETE') (remote.chunkDeletes ??= []).push(url);
            if (url === '/chunks/draft-late' && options.method === 'DELETE') return { ok: true, status: 200, json: async () => ({}) };
            if (url === '/chunks/draft-1' && options.method === 'DELETE') { remote.cancelled = (remote.cancelled ?? 0) + 1; return { ok: !remote.completions, status: remote.completions ? 409 : 200, json: async () => ({}) }; }
            if (url === '/projects/1/chunks/start') {
                starts.push(JSON.parse(options.body));
                if (remote.holdStart) {
                    remote.holdStart = false;
                    return new Promise((resolve, reject) => {
                        // The server has already created the draft; an aborted request never receives its id.
                        options.signal?.addEventListener('abort', () => reject(new Error('The request was aborted.')), { once: true });
                        releaseStart = (id = 'draft-late') => resolve({ ok: true, status: 201, json: async () => ({ id }) }); failStart = () => reject(new Error('Connection lost'));
                    });
                }
                return { ok: true, status: 201, json: async () => ({ id: 'draft-1' }) };
            }
            if (url === '/chunks') {
                remote.destinationRequests = (remote.destinationRequests ?? 0) + 1;
                if (remote.destinationResponse) return remote.destinationResponse();
                return { ok: true, json: async () => ({ destinations: remote.destinations ?? [] }) };
            }
            if (url.includes('/report?page=')) {
                (remote.reportRequests ??= []).push(url);
                return remote.reportResponse(url);
            }
            const id = url.split('/')[2];
            if (url.startsWith('/images/') && !options.method) {
                remote.imageRequests = (remote.imageRequests ?? 0) + 1;
                if (remote.imageErrors.includes(id)) {
                    const error = new Error('Connection lost');
                    if (!remote.holdImage) throw error;
                    return new Promise((_resolve, reject) => { releaseHeldImage = () => { remote.holdImage = false; reject(error); }; });
                }
                const response = remote.imageResponse ? await remote.imageResponse(id) : assets[id]
                    && !remote.missingImages.includes(id)
                    ? { ok: true, json: async () => structuredClone(assets[id]) }
                    : { ok: false, status: 404, json: async () => ({ message: 'File not found' }) };
                if (!remote.holdImage) return response;
                return new Promise(resolve => { releaseHeldImage = () => { remote.holdImage = false; resolve(response); }; });
            }
            if (options.method === 'POST' && url.endsWith('/description')) {
                if (remote.descriptionResponse) return remote.descriptionResponse(id);
                return { ok: true, json: async () => structuredClone(assets[id]) };
            }
            if (options.method === 'POST' && url.endsWith('/duplicate')) {
                duplicates.push({ id, saved: writes.length });
                assets.copy = { ...structuredClone(assets[id]), id: 'copy', name: 'copy', annotations: [], comments: '', revision: 0, preview_url: 'copy' };
                return { ok: true, status: 201, json: async () => structuredClone(assets.copy) };
            }
            if (options.method === 'DELETE') { deletions.push(id); delete assets[id]; return { ok: true, json: async () => ({}) }; }
            if (options.method === 'PATCH') {
                const body = JSON.parse(options.body); writes.push({ id, ...body });
                const result = await respond(body, id);
                if (result === false) return { ok: false, json: async () => ({ message: 'Connection lost' }) };
                assert.equal(body.revision, assets[id].revision);
                Object.assign(assets[id], { annotations: body.annotations, comments: body.comments, revision: body.revision + 1 });
            }
            return { ok: true, json: async () => structuredClone(assets[id]) };
        },
    });
    return {
        where, urlCalls, async pop(search) { where.search = search; for (const listener of popstate) listener({}); await tick(); await tick(); },
        node, assets, writes, starts, storage, deletions, duplicates, document, tool, selectTool, remote, timers, card, Element,
        get reloads() { return reloads; },
        releaseImage() { releaseHeldImage?.(); releaseHeldImage = null; },
        async expandTransfer(open = true) { const details = node('file-actions'); details.open = open; details.emit('toggle'); await tick(); await tick(); },
        transferChoices() { return node('target-chunk').children.map(option => option.text); },
        releaseStart(id) { releaseStart?.(id); releaseStart = null; },
        loseStart() { failStart?.(); failStart = null; },
        releasePreview() { releaseDecode?.(); releaseDecode = null; },
        async poll() { await intervals[0](); await tick(); },
        arrive(id = 'chunk-two', count = 1) {
            const fresh = new Element(); fresh.dataset = { chunkImages: JSON.stringify(['two']), openImage: 'two', chunk: id };
            remote.chunk = { id, completed_at: 't2', file_count: count };
            remote.page = { cards: [fresh], dataset: { latest: id, latestCompleted: 't2', latestCount: String(count) } };
            return fresh;
        },
        async uploadFiles() { const input = node('image-input'); input.files = [{ name: 'shot.png', size: 10 }]; input.emit('change'); await tick(); await tick(); await tick(); },
        async open() { card.click(); await tick(); assert.equal(node("editor-name").textContent, "one", node("workspace-message").textContent); assert.equal(node("annotation-canvas").hidden, false, node("workspace-message").textContent); },
        async settle() { await tick(); },
        async autosave() { const pending = [...timers.values()]; timers.clear(); for (const callback of pending) callback(); await tick(); },
        respondWith(callback) { respond = callback; },
        type(element, value) { element.focus(); element.value = value; element.emit('input'); },
        key(key, target = document, extra = {}) { const event = target.emit('keydown', { key, metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, ...extra }); if (target !== document && !event.defaultPrevented) { event.currentTarget = document; for (const listener of document.listeners.keydown) listener(event); } return event; },
        annotate(text) { tool.click(); node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 1 }); assert.equal(node('callout-overlay').hidden, false, node('workspace-message').textContent); const field = node('callout-overlay').children[1].children[1]; field.value = text; field.emit('input'); return field; },
    };
}

test('autosaves callout text and written feedback without pressing Save', async t => {
    const ui = workspace(t); await ui.open();
    assert.deepEqual(ui.assets.one.annotations, []);
    const field = ui.annotate('Change CRUISE to SPEED');
    ui.type(ui.node('image-comments'), 'Make these buttons bigger.');
    await ui.autosave();
    assert.equal(ui.writes.length, 1);
    assert.equal(ui.assets.one.annotations[0].text, 'Change CRUISE to SPEED');
    assert.equal(ui.assets.one.comments, 'Make these buttons bigger.');
    assert.equal(ui.assets.one.revision, 1);
    assert.equal(ui.node('save-state').textContent, 'Saved');
    assert.equal(ui.assets.two.revision, 0);
    assert.equal(field.value, 'Change CRUISE to SPEED');
});

test('Cmd+Z undoes focused annotation text and Cmd+Enter saves immediately', async t => {
    const ui = workspace(t); await ui.open();
    const field = ui.annotate('Wrong label');
    assert.equal(ui.key('z', field).defaultPrevented, true);
    ui.key('Enter'); await ui.settle();
    assert.equal(ui.assets.one.annotations[0].text, '');
    assert.notEqual(ui.document.activeElement, field);
    ui.key('z'); ui.key('Enter'); await ui.settle();
    assert.deepEqual(ui.assets.one.annotations, []);
});

test('Cmd arrows save first, stay within the chunk and leave ordinary callout arrows available', async t => {
    const ui = workspace(t); await ui.open();
    ui.key('ArrowLeft'); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'one');
    ui.annotate('Keep this exact annotation');
    const target = ui.node('callout-overlay').children[0];
    assert.equal(target.emit('keydown', { key: 'ArrowLeft' }).defaultPrevented, true);
    assert.equal(ui.key('ArrowRight', target).defaultPrevented, true);
    await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.assets.one.annotations[0].text, 'Keep this exact annotation');
    ui.key('ArrowRight'); await ui.settle(); ui.key('ArrowRight'); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'three');
    ui.key('ArrowLeft'); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
});

test('autosave serializes edits made during a request, then navigation uses the latest revision', async t => {
    const ui = workspace(t); await ui.open();
    let release; ui.respondWith(() => new Promise(resolve => { release = resolve; }));
    ui.type(ui.node('image-comments'), 'First edit'); await ui.autosave();
    assert.equal(ui.writes.length, 1);
    assert.equal(ui.node('image-comments').disabled, false);
    ui.type(ui.node('image-comments'), 'Second edit');
    assert.equal(ui.key('ArrowRight', ui.node('image-comments')).defaultPrevented, true);
    ui.respondWith(async () => {}); release(); await ui.settle();
    assert.equal(ui.writes.length, 2);
    assert.equal(ui.writes[1].revision, 1);
    assert.equal(ui.assets.one.comments, 'Second edit');
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.assets.two.revision, 0);
});

test('failed autosave keeps the draft and failed navigation stays on the same picture until retry', async t => {
    const ui = workspace(t); await ui.open();
    ui.respondWith(async () => false);
    ui.type(ui.node('image-comments'), 'Do not lose this feedback'); await ui.autosave();
    assert.equal(ui.assets.one.comments, '');
    assert.equal(ui.node('save-state').textContent, 'Not saved');
    ui.key('ArrowRight'); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('image-comments').value, 'Do not lose this feedback');
    ui.respondWith(async () => {}); ui.key('Enter', ui.node('image-comments')); await ui.settle();
    assert.equal(ui.assets.one.comments, 'Do not lose this feedback');
    assert.equal(ui.node('save-state').textContent, 'Saved');
});

test('autosave preserves annotation text focus and undo still works after it has saved', async t => {
    const ui = workspace(t); await ui.open();
    const field = ui.annotate('First annotation'); await ui.autosave();
    assert.equal(ui.document.activeElement, field);
    assert.equal(ui.node('callout-overlay').hidden, false);
    assert.equal(ui.assets.one.annotations[0].text, 'First annotation');
    field.value = 'Revised annotation'; field.emit('input'); await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].text, 'Revised annotation');
    ui.key('z', field); await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].text, 'First annotation');
    assert.equal(ui.assets.one.revision, 3);
});

test('edits during autosave receive a follow-up save without navigation or another keystroke', async t => {
    const ui = workspace(t); await ui.open();
    let release; ui.respondWith(() => new Promise(resolve => { release = resolve; }));
    const field = ui.annotate('First text'); await ui.autosave();
    assert.equal(ui.assets.one.revision, 0);
    assert.equal(ui.node('callout-overlay').hidden, false);
    field.value = 'Latest exact text'; field.emit('input');
    await ui.autosave();
    assert.equal(ui.writes.length, 1);
    ui.respondWith(async () => {}); release(); await ui.settle();
    assert.equal(ui.node('save-state').textContent, 'Unsaved changes');
    await ui.autosave();
    assert.equal(ui.writes.length, 2);
    assert.equal(ui.writes[1].revision, 1);
    assert.equal(ui.assets.one.annotations[0].text, 'Latest exact text');
    assert.equal(ui.node('save-state').textContent, 'Saved');
});

test('autosave never captures an unfinished callout drag and cancellation restores its boxes', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Keep this box');
    const target = ui.node('callout-overlay').children[0];
    target.emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 7 });
    ui.node('callout-overlay').emit('pointermove', { clientX: 350, clientY: 270, pointerId: 7 });
    await ui.autosave(); assert.equal(ui.writes.length, 0);
    ui.node('callout-overlay').emit('pointercancel', { pointerId: 7 });
    await ui.autosave();
    assert.equal(ui.writes.length, 1);
    assert.equal(ui.assets.one.annotations[0].points[0].x, 0.4);
    assert.equal(ui.assets.one.annotations[0].points[0].y, 0.47);
    assert.equal(ui.assets.one.annotations[0].text, 'Keep this box');
});

test('deleting a file waits for its background save and cancels pending autosaves', async t => {
    const ui = workspace(t); await ui.open();
    let release; ui.respondWith(() => new Promise(resolve => { release = resolve; }));
    ui.type(ui.node('image-comments'), 'Saving before deletion'); await ui.autosave();
    ui.node('delete-image').click(); await ui.settle();
    assert.deepEqual(ui.deletions, []);
    assert.equal(ui.node('image-comments').disabled, true);
    release(); await ui.settle(); await ui.autosave();
    assert.deepEqual(ui.deletions, ['one']);
    assert.equal(ui.assets.one, undefined);
    assert.equal(ui.writes.length, 1);
    assert.equal(ui.assets.two.revision, 0);
});

test('deleting a file stays in the editor on the next file with one less in the chunk', async t => {
    const ui = workspace(t); await ui.open();
    ui.node('delete-image').click(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.deletions, ['one']);
    assert.equal(ui.reloads, 0);
    assert.equal(ui.node('editor').hidden, false);
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('chunk-position').textContent, '1 of 2');
    assert.equal(ui.where.search, '?image=two');
});

test('deleting every file in a chunk returns to the gallery in place', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.page = { cards: [], dataset: { latest: '', latestCompleted: '', latestCount: '' } };
    for (let remaining = 3; remaining > 0; remaining--) { ui.node('delete-image').click(); await ui.settle(); await ui.settle(); }
    assert.deepEqual(ui.deletions, ['one', 'two', 'three']);
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.where.search, '');
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.reloads, 0);
});

test('the callout editor tells the stylesheet each box size so handle regions stay clear of each other', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Sized');
    const [target, note] = ui.node('callout-overlay').children;
    assert.ok(Math.abs(Number.parseFloat(target.style['--box-w']) - 128) < 1e-6);
    assert.ok(Math.abs(Number.parseFloat(target.style['--box-h']) - 28.8) < 1e-6);
    assert.ok(Number.parseFloat(note.style['--box-w']) > 0 && Number.parseFloat(note.style['--box-h']) > 0);
    const east = target.children[3];
    east.emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 9 });
    ui.node('callout-overlay').emit('pointermove', { clientX: 384, clientY: 240, pointerId: 9 });
    assert.ok(Math.abs(Number.parseFloat(target.style['--box-w']) - 192) < 1e-6);
    ui.node('callout-overlay').emit('pointerup', { pointerId: 9 });
    assert.ok(Math.abs(Number.parseFloat(target.style['--box-w']) - 192) < 1e-6);
});

const destinationConfig = { project: { id: 1, name: 'Alpha' } };
const destinationData = [
    { chunk_id: 'chunk-one', project_id: 1, project_name: 'Alpha', uploaded_at: '2026-10-08T12:34:00Z', file_count: 3 },
    { chunk_id: 'chunk-two', project_id: 2, project_name: 'Beta', uploaded_at: '2026-10-09T08:00:00Z', file_count: 2 },
];
const betaChoice = `Beta · ${new Date('2026-10-09T08:00:00Z').toLocaleString()} · 2 files`;

test('opened transfer controls list the other chunks, new chunk first, and report a failed load', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    await ui.open(); await ui.expandTransfer();
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
    const failing = workspace(t, '', memoryStorage(), destinationConfig);
    failing.remote.destinationResponse = async () => { throw new Error('Connection lost'); };
    await failing.open(); await failing.expandTransfer();
    assert.deepEqual(failing.transferChoices(), ['Could not load chunks. Reopen the file to retry.']);
    assert.equal(failing.node('copy-to-chunk').disabled, true);
    assert.equal(failing.node('move-to-chunk').disabled, true);
});

test('transfer destinations load once the owner opens the transfer controls, without the current chunk', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    await ui.open();
    assert.equal(ui.remote.destinationRequests ?? 0, 0);
    assert.equal(ui.node('copy-to-chunk').disabled, true);
    assert.equal(ui.node('move-to-chunk').disabled, true);
    await ui.expandTransfer();
    assert.equal(ui.remote.destinationRequests, 1);
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
    assert.equal(ui.node('copy-to-chunk').disabled, true);
    const target = ui.node('target-chunk');
    target.value = JSON.stringify({ chunk_id: 'chunk-two', project_id: 2 }); target.emit('change');
    assert.equal(ui.node('copy-to-chunk').disabled, false);
    assert.equal(ui.node('move-to-chunk').disabled, false);
});

test('transfer destinations stay unrequested while the controls stay closed, across file switches', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    await ui.open();
    ui.node('next-file').click(); await ui.settle(); ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'three');
    assert.equal(ui.remote.destinationRequests ?? 0, 0);
    await ui.expandTransfer();
    assert.equal(ui.remote.destinationRequests, 1);
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
});

test('open transfer controls reuse one destination request for every file switch', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    await ui.open(); await ui.expandTransfer();
    ui.node('next-file').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.remote.destinationRequests, 1);
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
    await ui.expandTransfer(false); await ui.expandTransfer();
    assert.equal(ui.remote.destinationRequests, 1);
});

test('a copy made while the transfer controls are closed refreshes the destinations when they are opened', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    await ui.open(); await ui.expandTransfer();
    await ui.expandTransfer(false);
    ui.node('duplicate-image').click(); await ui.settle(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'copy');
    assert.equal(ui.remote.destinationRequests, 1);
    ui.remote.destinations = [destinationData[1]];
    await ui.expandTransfer();
    assert.equal(ui.remote.destinationRequests, 2);
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
});

test('a failed destination request says so and opening the transfer controls again retries it', async t => {
    const ui = workspace(t, '', memoryStorage(), destinationConfig); ui.remote.destinations = destinationData;
    ui.remote.destinationResponse = async () => { throw new Error('Connection lost'); };
    await ui.open(); await ui.expandTransfer();
    assert.deepEqual(ui.transferChoices(), ['Could not load chunks. Reopen the file to retry.']);
    assert.equal(ui.node('copy-to-chunk').disabled, true);
    ui.remote.destinationResponse = null;
    await ui.expandTransfer(false); await ui.expandTransfer();
    assert.equal(ui.remote.destinationRequests, 2);
    assert.deepEqual(ui.transferChoices(), ['Choose an upload chunk…', 'New upload chunk in Alpha', betaChoice]);
});

test('Select tool picks a mark, Delete removes it through autosave and Undo restores it', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Remove me'); await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
    const canvas = ui.node('annotation-canvas');
    ui.selectTool.click();
    assert.equal(ui.node('delete-mark').disabled, true);
    assert.equal(ui.key('Delete', ui.document, { metaKey: false }).defaultPrevented, false);
    canvas.emit('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 2 });
    assert.equal(ui.node('delete-mark').disabled, true);
    canvas.emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    assert.equal(ui.node('delete-mark').disabled, false);
    assert.equal(ui.key('Escape', ui.document, { metaKey: false }).defaultPrevented, false);
    assert.equal(ui.node('delete-mark').disabled, true);
    canvas.emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    assert.equal(ui.key('Delete', ui.document, { metaKey: false }).defaultPrevented, true);
    assert.equal(ui.node('delete-mark').disabled, true);
    await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations, []);
    assert.equal(ui.writes.at(-1).annotated_image, null);
    ui.key('z'); await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
    assert.equal(ui.assets.one.annotations[0].text, 'Remove me');
    assert.equal(ui.node('delete-mark').disabled, true);
    ui.key('z', ui.document, { shiftKey: true }); await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations, []);
});

test('Add annotation after selecting a mark leaves that mark alone: Delete has nothing selected', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Old mark'); await ui.autosave();
    ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    assert.equal(ui.node('delete-mark').disabled, false);
    ui.node('add-callout').click();
    const field = ui.node('callout-overlay').children[1].children[1];
    field.value = 'New note'; field.emit('input');
    assert.equal(ui.node('delete-mark').disabled, true);
    ui.node('delete-mark').click();
    assert.equal(ui.key('Delete', ui.document, { metaKey: false }).defaultPrevented, false);
    await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations.map(note => note.text), ['Old mark', 'New note']);
});

test('Select next annotation after selecting a mark leaves that mark alone: Delete has nothing selected', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('First');
    ui.node('add-callout').click();
    const second = ui.node('callout-overlay').children[1].children[1]; second.value = 'Second'; second.emit('input'); await ui.autosave();
    ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    assert.equal(ui.node('delete-mark').disabled, false);
    ui.node('select-callout').click();
    assert.equal(ui.node('delete-mark').disabled, true);
    ui.node('delete-mark').click();
    assert.equal(ui.key('Backspace', ui.document, { metaKey: false }).defaultPrevented, false);
    await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations.map(note => note.text), ['First', 'Second']);
});

test('Escape right after choosing a note takes its ordinary action instead of clearing a hidden mark selection', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Old mark'); await ui.autosave();
    ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    ui.node('add-callout').click();
    ui.node('annotation-canvas').focus();
    assert.equal(ui.key('Escape', ui.document, { metaKey: false }).defaultPrevented, true);
    await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor').hidden, true);
});

test('picking a mark with the Select tool hides a note chosen earlier, so Delete and the overlay agree', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Old mark'); await ui.autosave();
    ui.selectTool.click();
    ui.node('add-callout').click();
    assert.equal(ui.node('callout-overlay').hidden, false);
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 2 });
    assert.equal(ui.node('delete-mark').disabled, false);
    assert.equal(ui.node('callout-overlay').hidden, true);
    ui.node('delete-mark').click(); await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
});

test('Delete and Backspace leave marks alone while typing in feedback or a note', async t => {
    const ui = workspace(t); await ui.open(); const field = ui.annotate('Keep me'); await ui.autosave();
    ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 3 });
    for (const target of [ui.node('image-comments'), field]) for (const key of ['Delete', 'Backspace']) {
        assert.equal(ui.key(key, target, { metaKey: false }).defaultPrevented, false);
    }
    await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
    assert.equal(ui.key('Backspace', ui.document, { metaKey: false }).defaultPrevented, true);
    await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations, []);
});

test('hex field applies a valid colour to the next stroke and the selected note, and syncs', async t => {
    const ui = workspace(t); await ui.open(); const field = ui.annotate('Tint me'); await ui.autosave();
    ui.tool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 3 });
    const hex = ui.node('drawing-color-hex'); hex.value = 'ABC'; hex.emit('change');
    assert.equal(ui.node('drawing-color').value, '#aabbcc');
    await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].color, '#aabbcc');
    hex.value = '12ff00'; hex.emit('keydown', { key: 'Enter' });
    assert.equal(ui.node('drawing-color').value, '#12ff00');
    hex.blur(); assert.equal(hex.value, '#12ff00');
});

test('gradient strip applies the colour under the pointer, syncs the hex field and keeps arrows away from shortcuts', async t => {
    const ui = workspace(t); await ui.open();
    const strip = ui.node('color-gradient');
    strip.emit('pointerdown', { button: 0, clientX: 320, clientY: 120, pointerId: 5 });
    assert.equal(strip.getAttribute('aria-valuetext'), 'Hue 180 degrees, lightness 75 percent, #80ffff');
    assert.equal(ui.node('drawing-color').value, '#80ffff'); assert.equal(ui.node('drawing-color-hex').value, '#80ffff');
    strip.emit('pointermove', { clientX: 0, clientY: 240, pointerId: 5 });
    assert.equal(ui.node('drawing-color').value, '#ff0000');
    strip.emit('pointerup', { pointerId: 5 }); strip.emit('pointermove', { clientX: 320, clientY: 240, pointerId: 5 });
    assert.equal(ui.node('drawing-color').value, '#ff0000');
    for (const extra of [{}, { metaKey: false }]) assert.equal(ui.key('ArrowRight', strip, extra).defaultPrevented, true);
    assert.notEqual(ui.node('drawing-color').value, '#ff0000');
});

test('invalid hex keeps the previous colour and blur restores the field', async t => {
    const ui = workspace(t); await ui.open();
    const hex = ui.node('drawing-color-hex'); hex.focus();
    for (const bad of ['#12', 'ggg', '#1234567', '']) { hex.value = bad; hex.emit('change'); hex.emit('keydown', { key: 'Enter' }); assert.equal(ui.node('drawing-color').value, '#ef4444'); }
    hex.blur(); assert.equal(hex.value, '#ef4444');
});

test('Backspace in the hex field does not delete a selected mark', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Keep me'); await ui.autosave();
    ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 3 });
    const hex = ui.node('drawing-color-hex');
    for (const key of ['Delete', 'Backspace']) assert.equal(ui.key(key, hex, { metaKey: false }).defaultPrevented, false);
    await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
});

test('dragging the note frame moves only the note and autosaves the new position', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Move me');
    await ui.autosave();
    const before = structuredClone(ui.assets.one.annotations[0].points);
    const note = ui.node('callout-overlay').children[1];
    note.emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 9 });
    ui.node('callout-overlay').emit('pointermove', { clientX: 360, clientY: 280, pointerId: 9 });
    ui.node('callout-overlay').emit('pointerup', { clientX: 360, clientY: 280, pointerId: 9 });
    await ui.autosave();
    const after = ui.assets.one.annotations[0].points;
    assert.deepEqual(after.slice(0, 2), before.slice(0, 2));
    assert.ok(after[2].x > before[2].x && after[2].y > before[2].y);
    assert.equal(ui.assets.one.annotations[0].text, 'Move me');
});

test('dragging across the gradient recolours a selected note in one undo step', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Recolour me'); await ui.autosave();
    ui.tool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 3 });
    const original = ui.assets.one.annotations[0].color;
    const strip = ui.node('color-gradient');
    strip.emit('pointerdown', { button: 0, clientX: 320, clientY: 120, pointerId: 5 });
    for (const x of [40, 120, 200, 0]) strip.emit('pointermove', { clientX: x, clientY: 240, pointerId: 5 });
    strip.emit('pointerup', { pointerId: 5 });
    await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].color, '#ff0000');
    ui.node('undo-drawing').click(); await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].color, original);
});

test('dragging thickness across several values uses one undo step', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Resize me'); await ui.autosave();
    const width = ui.node('drawing-width');
    width.emit('pointerdown', { button: 0, pointerId: 11 });
    width.value = '10'; width.emit('input');
    width.value = '14'; width.emit('input');
    width.emit('pointerup', { pointerId: 11 });
    await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].width, 14 / 640);
    ui.node('undo-drawing').click(); await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].width, 6 / 640);
});

test('cancelling or losing thickness capture restores the width without adding history', async t => {
    const ui = workspace(t); await ui.open(); ui.annotate('Keep width'); await ui.autosave();
    const width = ui.node('drawing-width');
    for (const [pointerId, event] of [[12, 'pointercancel'], [13, 'lostpointercapture']]) {
        width.emit('pointerdown', { button: 0, pointerId });
        width.value = '14'; width.emit('input');
        width.emit(event, { pointerId });
        assert.equal(width.value, '6');
    }
    await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].width, 6 / 640);
    ui.node('undo-drawing').click(); await ui.autosave();
    ui.node('undo-drawing').click(); await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations, []);
});

const arrivalNotice = 'New upload arrived — it will appear when you go back to the project.';

test('polling an unchanged project fetches nothing and shows no notice', async t => {
    const ui = workspace(t);
    await ui.poll(); await ui.poll();
    assert.equal(ui.remote.chunkRequests, 2);
    assert.equal(ui.remote.pageRequests, 0);
    assert.equal(ui.node('workspace-message').hidden, true);
});

test('a new upload refreshes the visible gallery in place, rebinds the new tiles and shows a notice', async t => {
    const ui = workspace(t);
    const fresh = ui.arrive('chunk-two', 1);
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 1);
    assert.deepEqual(ui.node('chunk-list').children, [fresh]);
    assert.deepEqual(ui.node('workspace').dataset, { latest: 'chunk-two', latestCompleted: 't2', latestCount: '1' });
    assert.equal(ui.node('workspace-message').textContent, 'New upload arrived.');
    assert.equal(ui.node('workspace-message').hidden, false);
    assert.equal(ui.reloads, 0);
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 1);
    fresh.click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    ui.timers.forEach(callback => callback());
});

test('the arrival notice hides itself after a while but not when another message replaced it', async t => {
    const ui = workspace(t); ui.arrive();
    await ui.poll();
    ui.timers.forEach(callback => callback()); ui.timers.clear();
    assert.equal(ui.node('workspace-message').hidden, true);
    ui.arrive('chunk-three', 2); await ui.poll();
    ui.node('workspace-message').textContent = 'Different message';
    ui.timers.forEach(callback => callback());
    assert.equal(ui.node('workspace-message').hidden, false);
});

test('dismissing an arrival toast leaves the gallery intact and later arrivals remain visible', async t => {
    const ui = workspace(t); ui.arrive(); await ui.poll();
    const card = ui.node('chunk-list').children[0];
    assert.equal(ui.node('workspace-message').hidden, false);

    ui.node('dismiss-message').click();

    assert.equal(ui.node('workspace-message').hidden, true);
    assert.equal(ui.node('chunk-list').children[0], card);
    assert.equal(ui.reloads, 0);
    ui.arrive('chunk-three', 2); await ui.poll();
    assert.equal(ui.node('workspace-message').hidden, false);
    assert.equal(ui.node('workspace-message').textContent, 'New upload arrived.');
});

test('a warning replacing a transient toast stays visible even when the text is identical', async t => {
    const ui = workspace(t); ui.arrive(); await ui.poll();
    await ui.open();
    ui.respondWith(() => { throw new Error('New upload arrived.'); });

    ui.type(ui.node('image-comments'), 'Unsaved feedback');
    ui.node('save-feedback').click(); await ui.settle();

    assert.equal(ui.node('workspace-message').textContent, 'New upload arrived.');
    assert.equal(ui.node('workspace-message').getAttribute('role'), 'alert');
    assert.equal(ui.node('workspace-message').getAttribute('aria-live'), 'assertive');
    ui.timers.forEach(callback => callback());
    assert.equal(ui.node('workspace-message').hidden, false);
    assert.equal(ui.node('image-comments').value, 'Unsaved feedback');
});

test('server confirmation expiry leaves persistent workspace messages untouched', async t => {
    const ui = workspace(t); await ui.open();
    assert.equal(ui.node('flash-message').hidden, false);
    ui.arrive(); await ui.poll();
    assert.equal(ui.node('workspace-message').textContent, arrivalNotice);

    ui.timers.forEach(callback => callback());

    assert.equal(ui.node('flash-message').hidden, true);
    assert.equal(ui.node('workspace-message').hidden, false);
});

test('a changed file count or completion time in the same chunk also refreshes the gallery', async t => {
    const ui = workspace(t);
    ui.remote.chunk = { id: 'chunk-one', completed_at: 't1', file_count: 4 };
    ui.remote.page = { cards: [], dataset: { latest: 'chunk-one', latestCompleted: 't1', latestCount: '4' } };
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.node('workspace').dataset.latestCount, '4');
    ui.remote.chunk = { id: 'chunk-one', completed_at: 't9', file_count: 4 };
    ui.remote.page = { cards: [], dataset: { latest: 'chunk-one', latestCompleted: 't9', latestCount: '4' } };
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 2);
    assert.equal(ui.node('workspace').dataset.latestCompleted, 't9');
});

test('the open editor updates appended-file pagination without replacing unsaved feedback', async t => {
    const ui = workspace(t); await ui.open();
    ui.type(ui.node('image-comments'), 'Keep this unsaved note');
    ui.assets.four = { ...ui.assets.one, id: 'four', name: 'four', preview_url: 'four' };
    ui.remote.files.push('four');
    assert.equal(ui.node('chunk-position').textContent, '1 of 3');

    await ui.poll();

    assert.equal(ui.node('chunk-position').textContent, '1 of 4');
    assert.equal(ui.node('image-comments').value, 'Keep this unsaved note');
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.remote.pageRequests, 0);
    assert.equal(ui.writes.length, 0);
    ui.node('last-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'four');
});

test('remote deletion updates pagination and chooses a surviving neighbour without a reload', async t => {
    const ui = workspace(t); await ui.open();
    delete ui.assets.two;

    await ui.poll();

    assert.equal(ui.node('chunk-position').textContent, '1 of 2');
    ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'three');
    delete ui.assets.three;

    await ui.poll();

    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('chunk-position').textContent, '1 of 1');
    assert.equal(ui.node('next-file').disabled, true);
    assert.equal(ui.reloads, 0);
});

test('remote removal of the open file retains dirty feedback until the owner leaves', async t => {
    const ui = workspace(t); await ui.open();
    ui.type(ui.node('image-comments'), 'Do not lose my unsaved feedback');
    delete ui.assets.one;

    await ui.poll(); await ui.autosave();

    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('image-comments').value, 'Do not lose my unsaved feedback');
    assert.equal(ui.node('chunk-position').textContent, 'File removed · 2 files');
    assert.match(ui.node('workspace-message').textContent, /unsaved feedback is still here/);
    assert.equal(ui.writes.length, 0);
    assert.equal(ui.reloads, 0);
    ui.arrive();
    ui.node('close-editor').click(); await ui.settle();
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.writes.length, 0);
});

test('remote deletion of all clean files returns to the gallery without a reload', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.fileResponse = async () => ({ ok: false, status: 404, json: async () => ({ message: 'Chunk removed' }) });
    ui.remote.chunk = null;
    ui.remote.page = { cards: [], dataset: { latest: '', latestCompleted: '', latestCount: '' } };

    await ui.poll();

    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.where.search, '');
    assert.equal(ui.reloads, 0);
});

test('deleting the last file locally returns to the gallery without a reload', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.files = ['one'];
    await ui.poll();
    assert.equal(ui.node('chunk-position').textContent, '1 of 1');
    ui.remote.page = { cards: [], dataset: { latest: '', latestCompleted: '', latestCount: '' } };

    ui.node('delete-image').click(); await ui.settle(); await ui.settle();

    assert.deepEqual(ui.deletions, ['one']);
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.where.search, '');
    assert.equal(ui.reloads, 0);
});

test('a stale membership response cannot change pagination after navigation', async t => {
    const ui = workspace(t); await ui.open();
    let release;
    ui.remote.fileResponse = () => new Promise(resolve => { release = () => resolve({ ok: true, json: async () => ({ files: ['one'] }) }); });
    ui.document.emit('visibilitychange'); await ui.settle();
    ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');

    release(); await ui.settle();

    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('chunk-position').textContent, '2 of 3');
    assert.equal(ui.node('next-file').disabled, false);
});

test('membership failures preserve the editor and retry on the next poll', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.fileResponse = async () => ({ ok: false, status: 500, json: async () => ({ message: 'Unavailable' }) });

    await ui.poll();

    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('chunk-position').textContent, '1 of 3');
    assert.equal(ui.node('workspace-message').hidden, true);
    delete ui.assets.two;
    ui.remote.fileResponse = null;

    await ui.poll();

    assert.equal(ui.node('chunk-position').textContent, '1 of 2');
    assert.equal(ui.remote.fileRequests, 2);
    assert.equal(ui.reloads, 0);
});

test('an older chunk outside the gallery page refreshes independently of the latest upload', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { open_chunk_id: 'older-chunk', open_chunk_images: ['one', 'two'] });
    await ui.settle();
    const other = new ui.Element(); other.dataset = { chunkImages: '["three"]', openImage: 'three', chunk: 'other-chunk' };
    ui.remote.chunk = { id: 'other-chunk', completed_at: 't2', file_count: 1 };
    ui.remote.page = { cards: [other], dataset: { latest: 'other-chunk', latestCompleted: 't2', latestCount: '1' } };
    ui.node('close-editor').click(); await ui.settle();
    await ui.pop('?image=one');
    assert.equal(ui.node('chunk-position').textContent, '1 of 2');
    ui.assets.four = { ...ui.assets.one, id: 'four', name: 'four', preview_url: 'four' };
    ui.remote.fileResponse = async url => {
        assert.equal(url, '/projects/1/chunks/older-chunk/files');
        return { ok: true, json: async () => ({ files: ['one', 'two', 'four'] }) };
    };

    await ui.poll();

    assert.equal(ui.node('chunk-position').textContent, '1 of 3');
    assert.equal(ui.node('workspace').dataset.latest, 'other-chunk');
    assert.equal(ui.reloads, 0);
});

test('an open editor keeps the gallery untouched, shows one notice and refreshes when it closes', async t => {
    const ui = workspace(t); await ui.open();
    const fresh = ui.arrive();
    ui.type(ui.node('image-comments'), 'Unsaved thoughts');
    await ui.poll(); await ui.poll();
    assert.equal(ui.remote.pageRequests, 0);
    assert.notDeepEqual(ui.node('chunk-list').children, [fresh]);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-one');
    assert.equal(ui.node('workspace-message').textContent, arrivalNotice);
    assert.equal(ui.node('image-comments').value, 'Unsaved thoughts');
    assert.equal(ui.node('editor-name').textContent, 'one');
    await ui.autosave();
    ui.node('close-editor').click(); await ui.settle();
    assert.equal(ui.remote.pageRequests, 1);
    assert.deepEqual(ui.node('chunk-list').children, [fresh]);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-two');
    assert.equal(ui.node('workspace-message').textContent, 'New upload arrived.');
    assert.equal(ui.reloads, 0);
});

test('closing the editor refreshes the gallery without a reload, and reloads only when the refresh fails', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.page = { cards: [], dataset: { latest: 'chunk-one', latestCompleted: 't1', latestCount: '3' } };
    ui.node('close-editor').click(); await ui.settle();
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.reloads, 0);
    assert.equal(ui.node('workspace-message').hidden, true);
    await ui.open();
    ui.remote.pageResponse = async () => ({ ok: false });
    ui.node('close-editor').click(); await ui.settle();
    assert.equal(ui.reloads, 1);
});

test('an open project dialog blocks the swap until the next poll after it clears', async t => {
    const ui = workspace(t); ui.arrive();
    ui.node('project-dialog').open = true;
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 0);
    assert.equal(ui.node('workspace-message').textContent, arrivalNotice);
    ui.node('project-dialog').open = false;
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-two');
    assert.equal(ui.node('workspace-message').textContent, 'New upload arrived.');
});

test('failed polls and failed page fetches stay silent and the next tick retries', async t => {
    const ui = workspace(t); ui.arrive();
    ui.remote.chunkResponse = async () => { throw new Error('offline'); };
    await ui.poll();
    ui.remote.chunkResponse = async () => ({ ok: false, json: async () => ({ message: 'Server error' }) });
    await ui.poll();
    ui.remote.chunkResponse = async () => ({ ok: true, json: async () => { throw new Error('not json'); } });
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 0);
    ui.remote.chunkResponse = null;
    ui.remote.pageResponse = async () => ({ ok: false });
    await ui.poll();
    ui.remote.pageResponse = async () => { throw new Error('offline'); };
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 2);
    assert.equal(ui.node('workspace-message').hidden, true);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-one');
    assert.equal(ui.reloads, 0);
    ui.remote.pageResponse = null;
    await ui.poll();
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-two');
});

test('a page without the upload list (for example a login redirect) is never swapped in', async t => {
    const ui = workspace(t); ui.arrive();
    ui.remote.page.noList = true;
    ui.node('chunk-list').children = ['kept'];
    await ui.poll();
    assert.equal(ui.remote.pageRequests, 1);
    assert.deepEqual(ui.node('chunk-list').children, ['kept']);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-one');
    assert.equal(ui.node('workspace-message').hidden, true);
    assert.equal(ui.reloads, 0);
});

test('polling pauses while the tab is hidden and polls immediately when it becomes visible again', async t => {
    const ui = workspace(t);
    ui.document.visibilityState = 'hidden';
    await ui.poll();
    ui.document.emit('visibilitychange'); await ui.settle();
    assert.equal(ui.remote.chunkRequests, 0);
    ui.document.visibilityState = 'visible';
    ui.document.emit('visibilitychange'); await ui.settle();
    assert.equal(ui.remote.chunkRequests, 1);
});

test('overlapping polls never run together and a response that predates a swap is discarded', async t => {
    const ui = workspace(t); await ui.open();
    ui.arrive();
    let release;
    ui.remote.chunkResponse = () => new Promise(resolve => { release = () => resolve({ ok: true, json: async () => ({ chunk: { id: 'chunk-one', completed_at: 't1', file_count: 3 } }) }); });
    ui.document.emit('visibilitychange');
    await ui.poll(); await ui.poll();
    assert.equal(ui.remote.chunkRequests, 1);
    ui.node('close-editor').click(); await ui.settle();
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-two');
    release(); await ui.settle();
    assert.equal(ui.remote.pageRequests, 1);
    assert.equal(ui.node('workspace').dataset.latest, 'chunk-two');
    assert.equal(ui.reloads, 0);
});

test('Duplicate saves pending feedback, then opens the clean copy as the last file', async t => {
    const ui = workspace(t); await ui.open();
    ui.type(ui.node('image-comments'), 'Before duplicating.');
    ui.node('duplicate-image').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.assets.one.comments, 'Before duplicating.');
    assert.deepEqual(ui.duplicates, [{ id: 'one', saved: 1 }]);
    assert.equal(ui.node('editor-name').textContent, 'copy');
    assert.equal(ui.node('chunk-position').textContent, '4 of 4');
    assert.equal(ui.node('image-comments').value, '');
    assert.equal(ui.node('workspace-message').textContent, "Duplicated — you're editing the copy.");
    assert.equal(ui.node('duplicate-image').disabled, false);
});

test('opening a file puts it in the address bar, next-file replaces it and closing removes it', async t => {
    const ui = workspace(t); await ui.open();
    assert.deepEqual(ui.urlCalls, [['push', '/projects/1?image=one']]);
    ui.node('next-file').click(); await ui.settle();
    assert.deepEqual(ui.urlCalls.at(-1), ['replace', '/projects/1?image=two']);
    assert.equal(ui.urlCalls.filter(([mode]) => mode === 'push').length, 1);
    ui.node('close-editor').click(); await ui.settle();
    assert.deepEqual(ui.urlCalls.at(-1), ['replace', '/projects/1']);
    assert.equal(ui.where.search, '');
});

test('loading with an image from the middle of a group opens it with the right position', async t => {
    const ui = workspace(t, '?image=two&x=1'); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('chunk-position').textContent, '2 of 3');
    assert.equal(ui.node('editor').hidden, false);
    assert.equal(ui.urlCalls.some(([mode]) => mode === 'push'), false);
    assert.equal(ui.where.search, '?image=two&x=1');
});

test('loading with an unknown image shows the gallery and drops the parameter', async t => {
    const ui = workspace(t, '?image=gone&x=1'); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, '');
    assert.equal(ui.where.search, '?x=1');
    assert.deepEqual(ui.urlCalls, [['replace', '/projects/1?x=1']]);
});

test('a deleted off-page direct link repairs history after the editor closes', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { open_chunk_id: 'older-chunk', open_chunk_images: ['one', 'two'] });
    await ui.settle();
    const other = new ui.Element(); other.dataset = { chunkImages: '["three"]', openImage: 'three', chunk: 'other-chunk' };
    ui.remote.page = { cards: [other], dataset: { latest: 'other-chunk', latestCompleted: 't2', latestCount: '1' } };
    ui.node('close-editor').click(); await ui.settle(); await ui.settle();
    delete ui.assets.one;
    await ui.pop('?image=one');
    assert.equal(ui.where.search, '');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.remote.fileRequests, 1);
});

test('Back invalidates an initial image request before its response arrives', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { hold_image: true });
    await ui.pop('');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
});

test('a stale initial response cannot close a newer image opened after Back', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { hold_image: true });
    await ui.pop('');
    ui.remote.holdImage = false;
    await ui.pop('?image=two');
    assert.equal(ui.node('editor-name').textContent, 'two');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '?image=two');
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('editor').hidden, false);
});

test('a stale initial 404 cannot close a newer image opened after Back', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { hold_image: true, missing_images: ['one'] });
    await ui.pop('');
    ui.remote.holdImage = false;
    await ui.pop('?image=two');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '?image=two');
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('editor').hidden, false);
});

test('a stale initial network error cannot close a newer image opened after Back', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { hold_image: true, image_errors: ['one'] });
    await ui.pop('');
    ui.remote.holdImage = false;
    await ui.pop('?image=two');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '?image=two');
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('editor').hidden, false);
});

test('Back while the next file is still loading leaves the editor and the late response cannot reopen it', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    await ui.pop('');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('image-comments').disabled, false);
    assert.equal(ui.node('workspace-message').hidden, true);
});

test('Back while the next file is still loading is not undone by a late 404 or network error', async t => {
    for (const failure of [{ missing_images: ['two'] }, { image_errors: ['two'] }]) {
        const ui = workspace(t, '', memoryStorage(), failure); await ui.open();
        ui.remote.holdImage = true;
        ui.node('next-file').click(); await ui.settle();
        await ui.pop('');
        ui.releaseImage(); await ui.settle(); await ui.settle();
        assert.equal(ui.where.search, '');
        assert.equal(ui.node('editor').hidden, true);
        assert.equal(ui.node('gallery').hidden, false);
        assert.equal(ui.node('workspace-message').hidden, true);
    }
});

test('Back while the next file is decoding leaves the editor instead of finishing the load', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdDecode = true;
    ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    await ui.pop('');
    ui.releasePreview(); await ui.settle();
    assert.equal(ui.where.search, '');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
});

test('History to the file already on screen cancels a different file still loading', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    await ui.pop('?image=one');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '?image=one');
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('save-feedback').disabled, false);
    assert.equal(ui.node('image-comments').disabled, false);
    ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
});

test('History back to the file on screen keeps refreshing its pending description', async t => {
    const ui = workspace(t);
    let status = 'pending';
    ui.remote.imageResponse = id => ({ ok: true, json: async () => ({ ...structuredClone(ui.assets[id]), description_status: status, description: status === 'ready' ? 'Settings page' : null }) });
    await ui.open();
    assert.equal(ui.node('vision-status').textContent, 'Generating');
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    await ui.pop('?image=one');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    status = 'ready';
    const pending = [...ui.timers.values()]; ui.timers.clear();
    for (const callback of pending) callback();
    await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('vision-status').textContent, 'Ready');
    assert.equal(ui.node('vision-description').textContent, 'Settings page');
});

test('History to another file of the chunk while one is loading opens the file history asked for', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    ui.remote.holdImage = false;
    await ui.pop('?image=three');
    assert.equal(ui.node('editor-name').textContent, 'three');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.where.search, '?image=three');
    assert.equal(ui.node('editor-name').textContent, 'three');
});

test('History to another file while the current one is still decoding opens the file history asked for', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdDecode = true;
    ui.node('next-file').click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    await ui.pop('?image=three');
    ui.releasePreview(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'three');
    assert.equal(ui.where.search, '?image=three');
    assert.equal(ui.node('annotation-canvas').hidden, false);
});

test('History to the file that is decoding keeps it and finishes the load', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdDecode = true;
    ui.node('next-file').click(); await ui.settle();
    await ui.pop('?image=two');
    ui.releasePreview(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('annotation-canvas').hidden, false);
    assert.equal(ui.where.search, '?image=two');
});

test('Back during a file load still saves first and keeps the editor when the save fails', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    ui.respondWith(async () => false);
    ui.type(ui.node('image-comments'), 'Keep this.');
    await ui.pop('');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor').hidden, false);
    assert.equal(ui.where.search, '?image=one');
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('image-comments').value, 'Keep this.');
    assert.equal(ui.assets.one.comments, '');
});

test('Back during a file load saves feedback typed meanwhile, then leaves the editor', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.holdImage = true;
    ui.node('next-file').click(); await ui.settle();
    ui.type(ui.node('image-comments'), 'Keep this.');
    await ui.pop('');
    ui.releaseImage(); await ui.settle(); await ui.settle();
    assert.equal(ui.assets.one.comments, 'Keep this.');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.where.search, '');
});

test('Back (popstate without an image) saves pending feedback, then closes the editor', async t => {
    const ui = workspace(t); await ui.open();
    ui.type(ui.node('image-comments'), 'Keep this.');
    await ui.pop('');
    assert.equal(ui.writes.length, 1);
    assert.equal(ui.assets.one.comments, 'Keep this.');
    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
});

test('Back keeps the editor and restores the address when saving fails', async t => {
    const ui = workspace(t); await ui.open();
    ui.respondWith(async () => false);
    ui.type(ui.node('image-comments'), 'Keep this.');
    await ui.pop('');
    assert.equal(ui.node('editor').hidden, false);
    assert.equal(ui.where.search, '?image=one');
});

test('Forward to a remotely deleted file repairs the URL while preserving the gallery or current editor', async t => {
    const ui = workspace(t, '?x=1'); await ui.open();
    ui.where.hash = '#feedback';
    const remaining = new ui.Element();
    remaining.dataset = { chunkImages: '["two"]', openImage: 'two', chunk: 'chunk-one' };
    ui.remote.page = { cards: [remaining], dataset: { latest: 'chunk-one', latestCompleted: 't2', latestCount: '1' } };
    delete ui.assets.one;
    await ui.pop('?x=1');
    assert.equal(ui.node('editor').hidden, true);
    await ui.pop('?x=1&image=one');
    assert.equal(ui.where.search, '?x=1');
    assert.deepEqual(ui.urlCalls.at(-1), ['replace', '/projects/1?x=1#feedback']);
    assert.equal(ui.node('gallery').hidden, false);
    await ui.pop('?x=1&image=two');
    assert.equal(ui.node('editor-name').textContent, 'two');
    ui.type(ui.node('image-comments'), 'unsaved current note');
    const writes = ui.writes.length;
    await ui.pop('?x=1&image=one');
    assert.equal(ui.where.search, '?x=1&image=two');
    assert.equal(ui.where.hash, '#feedback');
    assert.equal(ui.node('image-comments').value, 'unsaved current note');
    assert.equal(ui.writes.length, writes);
    assert.equal(ui.node('editor').hidden, false);
});

test('opening a file focuses its title, not the Back button, so Space cannot leave the editor', async t => {
    const ui = workspace(t); await ui.open();
    assert.equal(ui.document.activeElement, ui.node('editor-name'));
    assert.notEqual(ui.document.activeElement, ui.node('close-editor'));
    ui.key(' ', ui.document.activeElement, { metaKey: false });
    assert.equal(ui.node('editor').hidden, false);
});

function viewport(ui) {
    const stage = ui.node('canvas-stage'); const canvas = ui.node('annotation-canvas');
    stage.scrollLeft = 0; stage.scrollTop = 0;
    canvas.getBoundingClientRect = () => { const width = parseFloat(canvas.style.width); return { left: 100 - stage.scrollLeft, top: 50 - stage.scrollTop, width, height: width * 0.75 }; };
    const rect = () => canvas.getBoundingClientRect();
    const percent = () => parseInt(ui.node('canvas-zoom').textContent, 10);
    const wheel = (properties = {}) => stage.emit('wheel', { deltaY: -100, deltaMode: 0, ctrlKey: false, clientX: 420, clientY: 290, ...properties });
    const draw = (from, to, pointerId = 1) => { canvas.emit('pointerdown', { button: 0, clientX: from[0], clientY: from[1], pointerId }); canvas.emit('pointermove', { clientX: to[0], clientY: to[1], pointerId }); canvas.emit('pointerup', { clientX: to[0], clientY: to[1], pointerId }); };
    return { stage, canvas, rect, percent, wheel, draw };
}

test('mouse wheel and pinch zoom keep the point under the pointer, and marks keep their image coordinates', async t => {
    const ui = workspace(t); await ui.open(); const view = viewport(ui);
    assert.equal(view.percent(), 100);
    view.draw([420, 290], [260, 170]);
    const wheeled = view.wheel();
    assert.equal(wheeled.defaultPrevented, true);
    assert.ok(view.percent() > 100);
    const rect = view.rect();
    assert.ok(Math.abs(rect.left + 0.5 * rect.width - 420) < 0.01 && Math.abs(rect.top + 0.5 * rect.height - 290) < 0.01);
    view.draw([420, 290], [rect.left + 0.1 * rect.width, rect.top + 0.2 * rect.height], 2);
    await ui.autosave();
    const [first, second] = ui.assets.one.annotations;
    assert.deepEqual(first.points[0], { x: 0.5, y: 0.5 }); assert.deepEqual(first.points.at(-1), { x: 0.25, y: 0.25 });
    assert.ok(Math.abs(second.points[0].x - 0.5) < 1e-9 && Math.abs(second.points.at(-1).x - 0.1) < 1e-9 && Math.abs(second.points.at(-1).y - 0.2) < 1e-9);
    assert.equal(second.width, first.width);
    const before = view.percent();
    const pinch = view.wheel({ ctrlKey: true, deltaY: 10 });
    assert.equal(pinch.defaultPrevented, true); assert.ok(view.percent() < before);
    for (let i = 0; i < 80; i++) view.wheel();
    assert.equal(view.percent(), 400); assert.ok(view.stage.scrollLeft >= 0 && view.stage.scrollTop >= 0);
    for (let i = 0; i < 200; i++) view.wheel({ deltaY: 100 });
    assert.equal(view.percent(), 10);
    assert.equal(ui.node('zoom-out').disabled, true);
});

test('wheel is ignored while a stroke is being drawn and when no image is loaded', async t => {
    const ui = workspace(t); await ui.open(); const view = viewport(ui);
    view.canvas.emit('pointerdown', { button: 0, clientX: 300, clientY: 200, pointerId: 1 });
    const event = view.wheel();
    assert.equal(view.percent(), 100); assert.equal(event.defaultPrevented, false);
    view.canvas.emit('pointerup', { clientX: 300, clientY: 200, pointerId: 1 });
    view.wheel(); assert.ok(view.percent() > 100);
});

test('holding Space pans the zoomed image instead of drawing, and Space still types in text fields', async t => {
    const ui = workspace(t); await ui.open(); const view = viewport(ui);
    view.wheel(); const zoomed = view.percent();
    const hint = ui.node('canvas-tool-hint'); hint.textContent = 'Pen: draw freely on the image.';
    const space = ui.key(' ', ui.document.activeElement, { metaKey: false });
    assert.equal(ui.document.activeElement, ui.node('editor-name'));
    assert.equal(space.defaultPrevented, true); assert.equal(ui.node('editor').hidden, false);
    assert.equal(hint.textContent, 'Hold Space and drag to move · scroll to zoom');
    const stage = view.stage; const left = stage.scrollLeft; const top = stage.scrollTop;
    stage.emit('pointerdown', { button: 0, clientX: 300, clientY: 300, pointerId: 4 });
    view.canvas.emit('pointerdown', { button: 0, clientX: 300, clientY: 300, pointerId: 4 });
    stage.emit('pointermove', { clientX: 250, clientY: 280, pointerId: 4 });
    assert.equal(stage.scrollLeft, left + 50); assert.equal(stage.scrollTop, top + 20);
    stage.emit('pointerup', { clientX: 250, clientY: 280, pointerId: 4 });
    stage.emit('pointermove', { clientX: 0, clientY: 0, pointerId: 4 });
    assert.equal(stage.scrollLeft, left + 50);
    await ui.autosave(); assert.equal(ui.writes.length, 0); assert.equal(view.percent(), zoomed);
    ui.document.emit('keyup', { key: ' ' });
    assert.equal(hint.textContent, 'Pen: draw freely on the image.');
    view.draw([300, 300], [200, 200], 5); await ui.autosave();
    assert.equal(ui.assets.one.annotations.length, 1);
    const feedback = ui.node('image-comments'); feedback.focus();
    assert.equal(ui.key(' ', feedback, { metaKey: false }).defaultPrevented, false);
    assert.equal(hint.textContent, 'Pen: draw freely on the image.');
});

test('Space keeps native activation available on focused editor buttons', async t => {
    const ui = workspace(t); await ui.open();
    const button = ui.node('next-file'); button.tagName = 'button'; button.focus();
    assert.equal(ui.key(' ', button, { metaKey: false }).defaultPrevented, false);
});

test('pasting while the project dialog is open does not start an upload', async t => {
    const ui = workspace(t); ui.node('project-dialog').open = true;
    ui.document.emit('paste', { clipboardData: { files: [{ name: 'shot.png', type: 'image/png', size: 10 }] } });
    await ui.settle();
    assert.deepEqual(ui.starts, []);
});

test('a stale remembered gallery file reconciles to a surviving neighbour', async t => {
    const ui = workspace(t, '', memoryStorage({ 'uploadiny.lastViewedFile': '{"chunk-one":"one"}' }));
    delete ui.assets.one;
    ui.card.click(); await ui.settle(); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.fileRequests, 1);
    assert.equal(ui.node('editor-name').textContent, 'two');
});

test('a stale gallery file with no surviving neighbour removes its empty card', async t => {
    const ui = workspace(t, '', memoryStorage({ 'uploadiny.lastViewedFile': '{"chunk-one":"one"}' }));
    ui.remote.files = ['one']; delete ui.assets.one;
    ui.card.click(); await ui.settle(); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.fileRequests, 1);
    assert.equal(ui.node('chunk-list').children.includes(ui.card), false);
    assert.equal(ui.node('gallery').hidden, false);
});

test('manual navigation with no surviving files leaves the editor cleanly', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.missingImages = ['one', 'two'];
    ui.remote.fileResponse = async () => ({ ok: false, status: 404, json: async () => ({ message: 'File not found' }) });
    ui.remote.page = { cards: [], dataset: { latest: '', latestCompleted: '', latestCount: '' } };

    ui.node('next-file').click();
    await ui.settle(); await ui.settle();

    assert.equal(ui.node('editor').hidden, true);
    assert.equal(ui.node('gallery').hidden, false);
    assert.equal(ui.where.search, '');
    assert.equal(ui.remote.pageRequests, 1);
});

test('a late description retry error cannot notify a different editor view', async t => {
    const ui = workspace(t); ui.assets.one.description_status = 'failed'; await ui.open();
    let rejectRetry;
    ui.remote.descriptionResponse = () => new Promise((_, reject) => { rejectRetry = reject; });
    ui.node('retry-description').click(); await ui.settle();
    ui.node('next-file').click(); await ui.settle();
    rejectRetry(new Error('Old image retry failed')); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.notEqual(ui.node('workspace-message').textContent, 'Old image retry failed');
});

test('a stale description poll cannot overwrite a reopened same-id editor', async t => {
    const ui = workspace(t); ui.assets.one.description_status = 'pending'; await ui.open();
    let releaseOld; let firstPoll = true;
    ui.remote.imageResponse = id => {
        if (id === 'one' && firstPoll) {
            firstPoll = false;
            return new Promise(resolve => { releaseOld = () => resolve({ ok: true, json: async () => ({ ...structuredClone(ui.assets.one), description_status: 'ready', description: 'Old description' }) }); });
        }
        return { ok: true, json: async () => structuredClone(ui.assets[id]) };
    };
    [...ui.timers.values()].at(-1)(); await ui.settle();
    ui.node('next-file').click(); await ui.settle();
    ui.assets.one.description_status = 'ready'; ui.assets.one.description = 'Current description';
    ui.node('previous-file').click(); await ui.settle();
    releaseOld(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'one');
    assert.equal(ui.node('vision-description').textContent, 'Current description');
});

test('append helpers: preference defaults ON, remembers OFF, survives broken storage', () => {
    assert.equal(readAppendPreference(memoryStorage()), true);
    assert.equal(readAppendPreference(memoryStorage({ 'uploadiny.appendToLast': '0' })), false);
    assert.equal(readAppendPreference(memoryStorage({ 'uploadiny.appendToLast': '1' })), true);
    assert.equal(readAppendPreference({ getItem() { throw new Error('blocked'); } }), true);
    const store = memoryStorage();
    writeAppendPreference(store, false); assert.equal(store.data['uploadiny.appendToLast'], '0');
    writeAppendPreference(store, true); assert.equal(store.data['uploadiny.appendToLast'], '1');
    assert.doesNotThrow(() => writeAppendPreference({ setItem() { throw new Error('blocked'); } }, false));
    assert.equal(appendTarget(true, 'chunk-one'), 'chunk-one');
    assert.equal(appendTarget(false, 'chunk-one'), null);
    assert.equal(appendTarget(true, ''), null);
});

test('append caption reads Today, Yesterday or a short date with 24h time', () => {
    const now = new Date(2026, 9, 7, 12, 0);
    assert.equal(formatLastUpload(new Date(2026, 9, 7, 23, 41).toISOString(), 3, now, 'en-GB'), 'Last upload: Today 23:41 · 3 files');
    assert.equal(formatLastUpload(new Date(2026, 9, 6, 9, 10).toISOString(), 1, now, 'en-GB'), 'Last upload: Yesterday 09:10 · 1 file');
    assert.equal(formatLastUpload(new Date(2026, 9, 3, 18, 5).toISOString(), 2, now, 'en-GB'), 'Last upload: 3 Oct 18:05 · 2 files');
    assert.equal(formatLastUpload('', 4, now, 'en-GB'), 'Last upload: 4 files');
});

test('upload cards show the latest upload time in the viewer timezone', () => {
    const local = new Date(2026, 9, 7, 22, 50);
    assert.equal(formatChunkTime(local.toISOString()), '07 Oct 2026, 22:50');
    assert.equal(formatChunkTime(''), null);
    assert.equal(formatChunkTime('not a date'), null);
    const valid = { dateTime: local.toISOString(), textContent: '07 Oct 2026, 20:50' };
    const invalid = { dateTime: 'broken', textContent: 'server text' };
    localizeChunkTimes({ querySelectorAll: selector => selector === 'time[data-local-time]' ? [valid, invalid] : [] });
    assert.equal(valid.textContent, '07 Oct 2026, 22:50');
    assert.equal(invalid.textContent, 'server text');
});

test('upload asks to join the last upload when the switch is ON, pinned at start', async t => {
    const ui = workspace(t);
    assert.equal(ui.node('append-to-last').checked, true);
    await ui.uploadFiles();
    assert.deepEqual(ui.starts, [{ image_count: 1, append_to: 'chunk-one' }]);
});

test('upload stays a new upload when the switch is OFF, and the choice is remembered', async t => {
    const ui = workspace(t);
    ui.node('append-to-last').checked = false; ui.node('append-to-last').emit('change');
    assert.equal(ui.storage.data['uploadiny.appendToLast'], '0');
    await ui.uploadFiles();
    assert.deepEqual(ui.starts, [{ image_count: 1 }]);
    const later = workspace(t, '', memoryStorage({ 'uploadiny.appendToLast': '0' }));
    assert.equal(later.node('append-to-last').checked, false);
});

test('upload has no append_to when no upload exists, and the row hides and follows refreshes', async t => {
    const ui = workspace(t);
    assert.equal(ui.node('append-row').hidden, false);
    assert.equal(ui.node('append-target').textContent, 'Last upload: 3 files');
    ui.arrive('chunk-two', 1);
    await ui.poll();
    assert.equal(ui.node('append-target').textContent, 'Last upload: 1 file');
    ui.remote.page = { cards: [], dataset: { latest: '', latestCompleted: '', latestCount: '' } };
    ui.remote.chunk = null;
    await ui.poll();
    assert.equal(ui.node('append-row').hidden, true);
    await ui.uploadFiles();
    assert.deepEqual(ui.starts, [{ image_count: 1 }]);
});

test('a browser that blocks storage still uploads and defaults the switch on', async t => {
    const blocked = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } };
    const ui = workspace(t, '', blocked);
    assert.equal(ui.node('append-to-last').checked, true);
    ui.node('append-to-last').checked = false; ui.node('append-to-last').emit('change');
    await ui.open();
    assert.equal(ui.node('editor').hidden, false);
});


test('deleting a local file updates the last-chunk count without announcing a new upload', async t => {
    const ui = workspace(t); await ui.open();
    ui.node('delete-image').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    ui.remote.chunk.file_count = 2;
    await ui.poll();
    assert.equal(ui.node('workspace').dataset.latestCount, '2');
    assert.notEqual(ui.node('workspace-message').textContent, 'New upload arrived — it will appear when you go back to the project.');
});

test('a remote deletion does not masquerade as a new upload while editing', async t => {
    const ui = workspace(t); await ui.open();
    ui.remote.chunk.file_count = 2;
    await ui.poll();
    assert.equal(ui.node('workspace-message').hidden, true);
    assert.equal(ui.node('editor-name').textContent, 'one');
});

test('delete waits until the current drawing gesture finishes', async t => {
    const ui = workspace(t); await ui.open();
    ui.selectTool.dataset.tool = 'pen'; ui.selectTool.click();
    ui.node('annotation-canvas').emit('pointerdown', { button: 0, clientX: 320, clientY: 240, pointerId: 7 });
    ui.node('delete-image').click(); await ui.settle();
    assert.deepEqual(ui.deletions, []);
    assert.equal(ui.node('editor-name').textContent, 'one');
    ui.node('annotation-canvas').emit('pointerup', { pointerId: 7, clientX: 330, clientY: 250 });
    ui.node('delete-image').click(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.deletions, ['one']);
    assert.equal(ui.node('editor-name').textContent, 'two');
});

test('closing the editor deliberately returns focus to the visible gallery', async t => {
    const ui = workspace(t); await ui.open();
    ui.arrive();
    ui.node('close-editor').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.document.activeElement, ui.node('gallery'));
    assert.equal(ui.node('gallery').hidden, false);
});


test('keyboard users can add an annotation and select it without a pointer', async t => {
    const ui = workspace(t); await ui.open();
    ui.node('add-callout').click(); await ui.settle();
    const field = ui.node('callout-overlay').children[1].children[1];
    assert.equal(ui.document.activeElement, field);
    field.value = 'Keyboard note'; field.emit('input');
    ui.node('select-callout').click();
    await ui.autosave();
    assert.equal(ui.assets.one.annotations[0].text, 'Keyboard note');
    assert.equal(ui.assets.two.revision, 0);
});


test('remembered position reopens the chunk at the last viewed surviving file', async t => {
    const storage = memoryStorage({ 'uploadiny.lastViewedFile': '{"chunk-one":"two"}' });
    const ui = workspace(t, '', storage);
    ui.card.click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    ui.node('next-file').click(); await ui.settle();
    assert.equal(JSON.parse(storage.data['uploadiny.lastViewedFile'])['chunk-one'], 'three');
    ui.arrive('chunk-one', 3);
    ui.remote.page.cards = [ui.card];
    ui.node('close-editor').click(); await ui.settle(); await ui.settle();
    ui.card.click(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'three');
});

test('refresh preserves decoded preview identity and localizes the new UTC timestamp', async t => {
    const ui = workspace(t);
    const kept = new ui.Element('', 'img'); kept.setAttribute('src', '/private/one'); kept.complete = true; kept.naturalWidth = 640;
    ui.card.append(kept);
    const fresh = ui.arrive();
    const replacement = new ui.Element('', 'img'); replacement.setAttribute('src', '/private/one'); replacement.setAttribute('alt', 'Updated caption');
    const time = new ui.Element('', 'time'); time.dataset.localTime = ''; time.dateTime = '2026-10-08T12:34:00Z';
    fresh.append(replacement, time);
    await ui.poll();
    assert.equal(ui.node('chunk-list').children[0], fresh);
    assert.equal(fresh.children[0], kept);
    assert.equal(kept.getAttribute('alt'), 'Updated caption');
    assert.equal(time.textContent, formatChunkTime('2026-10-08T12:34:00Z'));
});

test('browser upload completes all file requests with the native ten-minute timeout', async t => {
    const ui = workspace(t); await ui.uploadFiles();
    assert.ok(ui.remote.xhr, ui.node('workspace-message').textContent);
    assert.equal(ui.remote.xhr.timeout, 600000);
    assert.equal(ui.remote.completions, 1);
    assert.equal(ui.remote.cancelled, undefined);
    assert.equal(ui.reloads, 1);
});

test('cancelling a stalled file upload removes its draft and restores navigation', async t => {
    const ui = workspace(t); ui.remote.holdUpload = true; await ui.uploadFiles();
    assert.ok(ui.remote.xhr);
    ui.node('cancel-upload').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.cancelled, 1);
    assert.equal(ui.remote.completions, undefined);
    assert.equal(ui.node('upload-progress').hidden, true);
    await ui.open();
    assert.equal(ui.node('editor-name').textContent, 'one');
});

test('cancelling while the draft is being created restores the page at once and discards the draft that arrives late', async t => {
    const ui = workspace(t); ui.remote.holdStart = true; await ui.uploadFiles();
    assert.equal(ui.starts.length, 1);
    ui.node('cancel-upload').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('upload-progress').hidden, true);
    assert.match(ui.node('workspace-message').textContent, /Upload cancelled\. Incomplete groups are not published\./);
    assert.equal(ui.remote.chunkDeletes, undefined);
    ui.releaseStart('draft-late'); await ui.settle(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.remote.chunkDeletes, ['/chunks/draft-late']);
    assert.equal(ui.remote.xhr, undefined);
    assert.equal(ui.remote.completions, undefined);
    assert.equal(ui.reloads, 0);
    await ui.open();
    assert.equal(ui.node('editor-name').textContent, 'one');
});

test('a draft whose start response never arrives stays with the one-day cleanup and nothing is deleted', async t => {
    const ui = workspace(t); ui.remote.holdStart = true; await ui.uploadFiles();
    ui.node('cancel-upload').click(); await ui.settle(); await ui.settle();
    ui.loseStart(); await ui.settle(); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.chunkDeletes, undefined);
    assert.equal(ui.node('upload-progress').hidden, true);
    assert.equal(ui.reloads, 0);
});

test('a new upload can start while a cancelled start is still pending and the late draft is the only one discarded', async t => {
    const ui = workspace(t); ui.remote.holdStart = true; await ui.uploadFiles();
    ui.node('cancel-upload').click(); await ui.settle(); await ui.settle();
    await ui.uploadFiles();
    assert.equal(ui.remote.completions, 1);
    assert.equal(ui.reloads, 1);
    ui.releaseStart('draft-late'); await ui.settle(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.remote.chunkDeletes, ['/chunks/draft-late']);
    assert.equal(ui.remote.cancelled, undefined);
});

test('an upload that is not cancelled during the draft start never deletes anything', async t => {
    const ui = workspace(t); ui.remote.holdStart = true; await ui.uploadFiles();
    ui.releaseStart('draft-1'); await ui.settle(); await ui.settle(); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.completions, 1);
    assert.equal(ui.remote.chunkDeletes, undefined);
    assert.equal(ui.reloads, 1);
});

test('a file timeout cancels the unpublished draft and allows a retry', async t => {
    const ui = workspace(t); ui.remote.holdUpload = true; await ui.uploadFiles();
    assert.ok(ui.remote.xhr, ui.node('workspace-message').textContent);
    ui.remote.xhr.emit('timeout'); await ui.settle(); await ui.settle();
    assert.equal(ui.remote.cancelled, 1);
    assert.match(ui.node('workspace-message').textContent, /timed out/);
    ui.remote.holdUpload = false; await ui.uploadFiles();
    assert.equal(ui.remote.completions, 1);
    assert.equal(ui.reloads, 1);
});

test('a lost completion response requires reconciliation and cannot cancel a published group', async t => {
    const ui = workspace(t); ui.remote.completeResponse = () => { throw new Error('Connection lost'); };
    await ui.uploadFiles();
    assert.equal(ui.remote.completions, 1);
    assert.equal(ui.remote.cancelled, 1);
    assert.equal(ui.reloads, 0);
    assert.match(ui.node('workspace-message').textContent, /Check your project before uploading again; this group may already be published/);
    assert.equal(ui.node('upload-progress').hidden, true);
});

test('Add annotation creates another note even when an existing note occupies the center', async t => {
    const ui = workspace(t); await ui.open();
    ui.annotate('First');
    ui.node('add-callout').click();
    const field = ui.node('callout-overlay').children[1].children[1];
    field.value = 'Second'; field.emit('input'); await ui.autosave();
    assert.deepEqual(ui.assets.one.annotations.map(note => note.text), ['First', 'Second']);
});


test('fixed UTC timestamps render in the workspace using two explicit local timezones', () => {
    const helper = new URL('./append-to-last.js', import.meta.url).href;
    const code = `import { localizeTimes } from ${JSON.stringify(helper)}; const time = { dateTime: '2026-10-08T12:34:00Z' }; localizeTimes({ querySelectorAll: () => [time] }); process.stdout.write(time.textContent);`;
    for (const [zone, expected] of [['UTC', '08 Oct 2026, 12:34'], ['Europe/Zurich', '08 Oct 2026, 14:34']]) {
        const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TZ: zone } });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout, expected);
    }
});


test('a direct link beyond the gallery page retains navigation, remembered position and changed membership', async t => {
    const ui = workspace(t, '?image=one', memoryStorage(), { open_chunk_id: 'older-chunk', open_chunk_images: ['one', 'two'] });
    await ui.settle();
    const other = new ui.Element(); other.dataset = { chunkImages: '["three"]', openImage: 'three', chunk: 'other-chunk' };
    ui.remote.page = { cards: [other], dataset: { latest: 'other-chunk', latestCompleted: 't2', latestCount: '1' } };
    ui.node('close-editor').click(); await ui.settle(); await ui.settle();
    await ui.pop('?image=one');
    assert.equal(ui.node('chunk-position').textContent, '1 of 2');
    assert.equal(JSON.parse(ui.storage.data['uploadiny.lastViewedFile'])['older-chunk'], 'one');
    ui.node('duplicate-image').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'copy');
    assert.equal(ui.node('chunk-position').textContent, '3 of 3');
    ui.node('delete-image').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    assert.equal(ui.node('chunk-position').textContent, '2 of 2');
});

test('a privacy report opens as a paged readable list with written feedback and no drawing tools', async t => {
    const ui = workspace(t);
    Object.assign(ui.assets.one, { media_type: 'privacy_report', description_status: 'not_applicable', report_url: '/images/one/report', name: 'upload-1.ndjson' });
    const entry = (line, app) => ({ line, kind: 'network', app, accessed: 'api.example.com', detail: '4 contacts in 7 days', time: '21 Oct 2026, 18:30:00 UTC' });
    const pages = { 1: { page: 1, per_page: 200, total_entries: 201, first_entry: 1, last_entry: 200, has_previous: false, has_next: true, entries: [entry(1, '<b>com.example.first</b>'), entry(2, 'com.example.second')] }, 2: { page: 2, per_page: 200, total_entries: 201, first_entry: 201, last_entry: 201, has_previous: true, has_next: false, entries: [entry(201, 'com.example.last')] } };
    let release = null;
    ui.remote.reportResponse = url => {
        const page = pages[new URL(url, 'https://workspace.test').searchParams.get('page')];
        const response = { ok: true, json: async () => structuredClone(page) };
        if (!ui.remote.holdReport) return response;
        return new Promise(resolve => { release = () => resolve(response); });
    };

    ui.card.click(); await ui.settle(); await ui.settle();

    assert.equal(ui.node('editor-name').textContent, 'upload-1.ndjson');
    assert.deepEqual(['report-workspace', 'drawing-workspace', 'video-workspace', 'vision-section', 'annotation-actions'].map(id => ui.node(id).hidden), [false, true, true, true, true]);
    assert.deepEqual(ui.remote.reportRequests, ['/images/one/report?page=1']);
    assert.deepEqual(ui.node('report-entries').children.map(row => row.children[1].textContent), ['<b>com.example.first</b>', 'com.example.second']);
    assert.equal(ui.node('report-summary').textContent, 'Showing entries 1–200 of 201 · Page 1 of 2');
    assert.deepEqual([ui.node('report-previous').disabled, ui.node('report-next').disabled, ui.node('save-feedback').disabled], [true, false, false]);

    ui.node('report-next').click(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.node('report-entries').children.map(row => row.children[0].textContent), ['201']);
    assert.deepEqual([ui.node('report-previous').disabled, ui.node('report-next').disabled], [false, true]);

    ui.type(ui.node('image-comments'), 'Why does this app contact api.example.com?');
    await ui.autosave();
    assert.deepEqual(ui.writes.map(({ id, comments, annotations, annotated_image }) => ({ id, comments, annotations, annotated_image })), [{ id: 'one', comments: 'Why does this app contact api.example.com?', annotations: [], annotated_image: null }]);

    ui.remote.holdReport = true;
    ui.node('report-previous').click(); await ui.settle();
    ui.node('next-file').click(); await ui.settle(); await ui.settle();
    assert.equal(ui.node('editor-name').textContent, 'two');
    release(); await ui.settle(); await ui.settle();
    assert.deepEqual(ui.node('report-entries').children, [], 'A late report page never fills the next file');
    assert.deepEqual(['report-workspace', 'drawing-workspace'].map(id => ui.node(id).hidden), [true, false]);
});
