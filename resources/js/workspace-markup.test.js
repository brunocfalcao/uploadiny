import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const script = read('./app.js');
const markup = read('../views/workspace.blade.php');

// A missing id would make app.js throw while it wires the editor, so every literal id it reads must exist in the page.
test('every element id the workspace script reads exists in the workspace page', () => {
    const ids = [...script.matchAll(/getElementById\('([^']+)'\)/g)].map(match => match[1]);
    assert.ok(ids.includes('file-actions') && ids.includes('target-chunk'));
    // The status toast is rendered by the shared toast partial with the id passed in from the page.
    const missing = [...new Set(ids)].filter(id => !markup.includes(`id="${id}"`) && !markup.includes(`'id' => '${id}'`));
    assert.deepEqual(missing, []);
});

test('the transfer controls are one collapsed details element the script can open and close', () => {
    assert.match(markup, /<details class="file-actions" id="file-actions">/);
    assert.ok(markup.indexOf('id="file-actions"') < markup.indexOf('id="target-chunk"'));
});
