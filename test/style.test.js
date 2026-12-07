import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const html = read('index.html');
const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');

// Innermost blocks only, so rules inside @media or @supports are included.
// Nested style rules would escape this, so they are rejected below.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({
  selectors: selectors.split(';').pop().split(',').map((s) => s.trim()),
  properties: body.split(';')
    .filter((d) => d.includes(':'))
    .map((d) => d.slice(0, d.indexOf(':')).trim().toLowerCase()),
  body,
}));

// The last compound selector: the element a rule styles.
const subject = (selector) => selector.split(/\s*[>+~]\s*|\s+/).pop();

const VIEW = /^video(?![\w-])|[.#](view|video|box|corrected)(?![\w-])/;
const SURROUNDINGS = /^(\*|html|:root|body|main)(?![\w-])|\.frame(?![\w-])/;
const ONLY_VIEW = /[.#]view(?![\w-])/;
const BOX = /[.#]box(?![\w-])/;

const rulesFor = (pattern) => rules.filter((r) => r.selectors.some((s) => pattern.test(subject(s))));

function assertNone(pattern, forbidden, what) {
  for (const rule of rulesFor(pattern)) {
    for (const property of rule.properties) {
      assert.doesNotMatch(property, forbidden, `${what}: ${rule.selectors.join(', ')} sets ${property}`);
    }
  }
}

test('the stylesheet has no nested rules this test could miss', () => {
  assert.doesNotMatch(css, /&/);
  assert.doesNotMatch(html, /<style[\s>]|\sstyle=/i, 'all styling lives in styles.css');
  for (const name of [VIEW, SURROUNDINGS, ONLY_VIEW, BOX]) assert.ok(rulesFor(name).length > 0);
});

test('nothing tints, filters or clips the camera colour', () => {
  const forbidden = /^(-webkit-)?(filter|backdrop-filter|mix-blend-mode|background-blend-mode|opacity|mask(-.*)?|clip-path)$/;
  assertNone(VIEW, forbidden, 'view, video or box');
  assertNone(SURROUNDINGS, forbidden, 'surroundings');
});

test('the view, video and box have no ::before or ::after', () => {
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      const target = subject(selector);
      if (VIEW.test(target)) assert.doesNotMatch(target, /::?(before|after)/, selector);
    }
  }
});

test('the view stays an untilted square with no border or padding', () => {
  assertNone(ONLY_VIEW, /^(border|padding)(-.*)?$|^(transform|rotate|scale|translate)$/, 'view');
});

test('the centre box keeps its own fill, square corners and black and white outline', () => {
  assertNone(BOX, /^(background|border)(-.*)?$/, 'box');
  const shadows = rulesFor(BOX).flatMap((r) => [...r.body.matchAll(/box-shadow\s*:\s*([^;]+)/g)]);
  assert.deepEqual(shadows.map((m) => m[1].trim()), ['0 0 0 2px #fff, 0 0 0 4px #000']);
});

// property -> value for every declaration on the elements matching pattern.
const declarations = (pattern) => rulesFor(pattern).flatMap((r) => r.body.split(';')
  .filter((d) => d.includes(':'))
  .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));

test('the centre box keeps its size', () => {
  const box = Object.fromEntries(declarations(BOX));
  assert.equal(box.width, 'calc(var(--box-fraction) * 100%)');
  assert.equal(box['aspect-ratio'], '1 / 1');
  for (const property of ['height', 'padding', 'min-width', 'min-height', 'scale']) {
    assert.equal(box[property], undefined, property);
  }
});

test('the divider is horizontal at mid-height, solid black and white', () => {
  // Exactly these declarations: the lower half, a black line below the middle
  // and a white one above it. No fill (app.js sets it), radius or transparency.
  assert.deepEqual(declarations(/[.#]corrected(?![\w-])/), [
    ['position', 'absolute'],
    ['left', '0'],
    ['right', '0'],
    ['top', '50%'],
    ['bottom', '0'],
    ['border-top', '1px solid #000'],
    ['box-shadow', '0 -1px 0 #fff'],
  ]);
});

test('no external fonts or files are loaded', () => {
  assert.doesNotMatch(css, /@import|@font-face|url\(|image-set\(/i);
  assert.doesNotMatch(html, /<(img|image|use|iframe|object|embed)[\s>/]/i);
  const loaded = [...html.matchAll(/\s(?:src|href|srcset|poster)="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(loaded.sort(), ['js/app.js', 'styles.css']);
});
