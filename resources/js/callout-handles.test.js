import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

// Measures the callout resize hit regions from the shipped stylesheet rules (no browser): DESIGN.md asks for 40 px desktop and
// 44 px touch targets, and the eight regions of one box must never overlap, whatever size the owner shrinks it to.
const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
const lines = css.split('\n');
const body = selector => {
    const found = lines.find(line => line.startsWith(`${selector} {`));
    assert.ok(found, `${selector} rule exists`);
    return found.slice(found.indexOf('{') + 1, found.lastIndexOf('}'));
};
const declaration = (rule, name) => new RegExp(`(?:^|;)\\s*${name}:\\s*([^;]+)`).exec(rule)?.[1].trim();
const px = value => Number.parseFloat(value);
const coarse = css.slice(css.indexOf('@media (pointer: coarse) {\n    .button, .text-button'));
const handleRule = body('.callout-handle');
const size = px(declaration(handleRule, 'width'));
const border = px(/(\d+)px solid/.exec(declaration(handleRule, 'border'))[1]);
const hit = { desktop: px(declaration(body('.callout-overlay'), '--hit')), touch: px(/\.callout-overlay \{ --hit: (\d+)px; \}/.exec(coarse)[1]) };
const names = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

function topLevel(value) {
    const parts = []; let depth = 0; let part = '';
    for (const character of value) {
        if (character === '(') depth++;
        if (character === ')') depth--;
        if (character === ' ' && depth === 0) { if (part) parts.push(part); part = ''; } else part += character;
    }
    return part ? [...parts, part] : parts;
}
function evaluate(expression, scope) {
    const text = expression.replace('var(--hit)', `${scope.hit}px`).replace('var(--box-w, 160px)', `${scope.width}px`).replace('var(--box-h, 160px)', `${scope.height}px`)
        .replace(/(\d+(?:\.\d+)?)%/g, (_, percent) => `${scope.percent * Number(percent) / 100}`).replace(/px/g, '').replace(/^calc/, '');
    return Function('min', `return ${text};`)(Math.min);
}
// Hit region of one handle, in coordinates of the callout box (top-left corner at 0,0) for a box of width x height at the given reach.
function region(name, reach, width, height) {
    const place = (property, extent) => { const value = declaration(body(`.handle-${name}`), property); return value === undefined ? undefined : evaluate(value, { hit: reach, width, height, percent: extent }); };
    const left = place('left', width) ?? width - place('right', width) - size;
    const top = place('top', height) ?? height - place('bottom', height) - size;
    const padding = { left: left + border, top: top + border, right: left + size - border, bottom: top + size - border };
    const [vertical, horizontal = vertical, bottom = vertical, leftInset = horizontal] = topLevel(declaration(body(`.handle-${name}::before`), 'inset')).map(value => evaluate(value, { hit: reach, width, height, percent: 0 }));
    return { left: padding.left + leftInset, top: padding.top + vertical, right: padding.right - horizontal, bottom: padding.bottom - bottom };
}
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

test('the 2px border is taken out of the 12px handle and the targets are the documented 40 px and 44 px', () => {
    assert.equal(size - 2 * border, 8);
    assert.deepEqual(hit, { desktop: 40, touch: 44 });
});

test('every handle region measures the documented target on a normal box', () => {
    for (const [kind, reach] of Object.entries(hit)) for (const name of names) {
        const box = region(name, reach, 320, 200);
        const [wide, tall] = [box.right - box.left, box.bottom - box.top];
        assert.ok(wide >= reach && tall >= reach, `${kind} ${name} region is ${wide}x${tall}`);
    }
});

test('handle regions never overlap one another, down to the smallest box the editor allows', () => {
    for (const reach of Object.values(hit)) for (const [width, height] of [[320, 200], [128, 28.8], [80, 80], [40, 40], [12.8, 9.6]]) {
        const boxes = names.map(name => [name, region(name, reach, width, height)]);
        for (const [index, [first, a]] of boxes.entries()) for (const [second, b] of boxes.slice(index + 1)) {
            assert.ok(overlap(a, b) < 1e-6, `${first} and ${second} overlap on a ${width}x${height} box (reach ${reach})`);
        }
    }
});

test('the default-sized callout keeps at least the old 28 px reach on every handle', () => {
    for (const name of names) {
        const box = region(name, hit.desktop, 128, 28.8);
        assert.ok(box.right - box.left >= 28 && box.bottom - box.top >= 28 - 0.5, `${name} region is ${box.right - box.left}x${box.bottom - box.top}`);
    }
});

test('the touch rule only changes the reach, not the region shape', () => {
    assert.doesNotMatch(coarse, /\.callout-handle::before \{ inset/);
});
