import assert from 'node:assert/strict';
import test from 'node:test';
import { enhanceAgentAccess } from './agent-access.js';

function makeDialog() {
    const makeButton = id => {
        const listeners = {};
        const classes = new Set();
        return {
            id, textContent: '', classes,
            classList: { toggle(name, force) { if (force) classes.add(name); else classes.delete(name); } },
            focus() { this.focused = true; },
            addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
            removeEventListener(type, fn) { listeners[type] = (listeners[type] ?? []).filter(entry => entry !== fn); },
            click() { for (const fn of [...(listeners.click ?? [])]) fn({ target: this }); },
        };
    };
    const dialogListeners = {};
    const title = { textContent: '' };
    const message = { textContent: '' };
    const accept = makeButton('confirm-dialog-accept');
    const cancel = makeButton('confirm-dialog-cancel');
    const dialog = {
        id: 'confirm-dialog', open: false,
        showModal() { this.open = true; },
        close() { this.open = false; },
        addEventListener(type, fn) { (dialogListeners[type] ??= []).push(fn); },
        removeEventListener(type, fn) { dialogListeners[type] = (dialogListeners[type] ?? []).filter(entry => entry !== fn); },
    };
    const elements = {
        'confirm-dialog': dialog,
        'confirm-dialog-title': title,
        'confirm-dialog-message': message,
        'confirm-dialog-accept': accept,
        'confirm-dialog-cancel': cancel,
    };
    return { dialog, title, message, accept, cancel, elements };
}

function controls(confirmation = {}) {
    const field = { id: 'agent-api-key', value: 'sample-api-key-not-a-credential', type: 'password', focus() { this.focused = true; }, select() { this.selected = true; } };
    const status = { textContent: '' };
    const reveal = {
        attributes: { 'aria-controls': field.id, 'aria-pressed': 'false' },
        textContent: 'Show key',
        getAttribute(name) { return this.attributes[name]; },
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(type, callback) { this[type] = callback; },
    };
    const copy = { dataset: { copyField: field.id }, addEventListener(type, callback) { this[type] = callback; } };
    const submitButton = { disabled: false, textContent: 'Rotate API key' };
    let submitted = 0;
    const listeners = {};
    const form = {
        dataset: { confirmAction: 'Rotate the API key?', ...confirmation },
        querySelector() { return submitButton; },
        addEventListener(type, callback) { listeners[type] = callback; },
        triggerSubmit(event) { return listeners.submit(event); },
        submit() { submitted++; },
        get submitted() { return submitted; },
    };
    const modal = makeDialog();
    const root = {
        getElementById(id) { return id === field.id ? field : (modal.elements[id] ?? null); },
        querySelector(selector) { return selector === '[data-reveal-key]' ? reveal : status; },
        querySelectorAll(selector) { return selector === '[data-copy-field]' ? [copy] : [form]; },
    };
    enhanceAgentAccess(root);
    return { field, status, reveal, copy, form, submit: submitButton, modal };
}

function clipboard(t, writeText) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText } } });
    t.after(() => {
        if (previous) Object.defineProperty(globalThis, 'navigator', previous);
        else delete globalThis.navigator;
    });
}

test('copy sends the exact key to the clipboard while keeping it masked', async t => {
    let copied = null;
    clipboard(t, async value => { copied = value; });
    const { field, copy, status } = controls();
    assert.equal(field.type, 'password');
    assert.equal(status.textContent, '');

    await copy.click();

    assert.equal(copied, 'sample-api-key-not-a-credential');
    assert.equal(field.type, 'password');
    assert.equal(status.textContent, 'Copied.');
});

test('clipboard failure selects the key for manual copy and keeps the visibility control accurate', async t => {
    clipboard(t, async () => { throw new Error('Clipboard unavailable'); });
    const { field, copy, status, reveal } = controls();
    assert.equal(field.type, 'password');

    await copy.click();

    assert.equal(field.type, 'text');
    assert.equal(field.focused, true);
    assert.equal(field.selected, true);
    assert.equal(reveal.textContent, 'Hide key');
    assert.equal(reveal.getAttribute('aria-pressed'), 'true');
    assert.equal(status.textContent, 'Copy failed. The value is selected; copy it manually.');
    reveal.click({ currentTarget: reveal });
    assert.equal(field.type, 'password');
    assert.equal(reveal.textContent, 'Show key');
    assert.equal(reveal.getAttribute('aria-pressed'), 'false');
});

test('cancelled rotation leaves the form usable and confirmed rotation blocks repeated submission', async () => {
    const { form, submit, modal } = controls();
    let prevented = false;

    const cancelledRun = form.triggerSubmit({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(modal.dialog.open, true);
    modal.cancel.click();
    await cancelledRun;

    assert.equal(modal.dialog.open, false);
    assert.equal(form.submitted, 0);
    assert.equal(submit.disabled, false);
    assert.equal(submit.textContent, 'Rotate API key');

    prevented = false;
    const confirmedRun = form.triggerSubmit({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(modal.dialog.open, true);
    modal.accept.click();
    await confirmedRun;

    assert.equal(modal.dialog.open, false);
    assert.equal(form.submitted, 1);
    assert.equal(submit.disabled, true);
    assert.equal(submit.textContent, 'Saving…');
});

test('cancelled chunk deletion keeps the form usable and confirmation shows the deletion label', async () => {
    const warning = 'Permanently delete all chunks in "Feedback project", including drafts, files, comments, and annotations? The project will be kept.';
    const { form, submit, modal } = controls({ confirmAction: warning, confirmLabel: 'Deleting…', confirmTitle: 'Delete all chunks?' });
    submit.textContent = 'Delete all Chunks';

    const cancelled = new Event('submit', { cancelable: true });
    const cancelledRun = form.triggerSubmit(cancelled);
    assert.equal(cancelled.defaultPrevented, true);
    assert.equal(modal.title.textContent, 'Delete all chunks?');
    assert.equal(modal.message.textContent, warning);
    modal.cancel.click();
    await cancelledRun;

    assert.equal(form.submitted, 0);
    assert.equal(submit.disabled, false);
    assert.equal(submit.textContent, 'Delete all Chunks');

    const confirmed = new Event('submit', { cancelable: true });
    const confirmedRun = form.triggerSubmit(confirmed);
    assert.equal(confirmed.defaultPrevented, true);
    assert.equal(modal.message.textContent, warning);
    modal.accept.click();
    await confirmedRun;

    assert.equal(form.submitted, 1);
    assert.equal(submit.disabled, true);
    assert.equal(submit.textContent, 'Deleting…');
});
