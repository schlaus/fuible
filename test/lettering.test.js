import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  GLYPHS, LETTERING, canLetter, layoutText, letteringMarkup, letteringSvg, writeLettering,
} from '../site/js/lettering.js';
import { PALETTE } from '../site/js/palette.js';

const WAITING = "It's …";
const NAMES = [...new Set(Object.values(PALETTE).flatMap((level) => level.map((entry) => entry.name)))];
const SENTENCES = [WAITING, ...NAMES.map((name) => `It's ${name}`)];

/** The text a browser would give for markup: tags dropped, entities decoded. */
const plainText = (markup) => markup.replace(/<[^>]*>/g, '')
  .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** A stand-in element that counts rewrites; innerHTML leaves its text as textContent. */
function fakeElement() {
  let text = '';
  let html = null;
  return {
    writes: 0,
    get textContent() { return text; },
    set textContent(value) { this.writes += 1; text = value; html = null; },
    get innerHTML() { return html; },
    set innerHTML(markup) { this.writes += 1; html = markup; text = plainText(markup); },
  };
}

test('every character of "It\'s …" and of every name at every shade level has a glyph', () => {
  assert.ok(NAMES.length > 40, 'all three levels read');
  for (const sentence of SENTENCES) {
    for (const char of sentence) assert.ok(Object.hasOwn(GLYPHS, char), `glyph for ${JSON.stringify(char)} in ${sentence}`);
    assert.ok(canLetter(sentence), sentence);
    assert.ok(letteringSvg(sentence), sentence);
  }
});

test('every glyph is a width and plain path data', () => {
  for (const [char, { w, d }] of Object.entries(GLYPHS)) {
    assert.ok(Number.isFinite(w) && w >= 0, `${char} width`);
    assert.match(d, /^[MLHVQCAZamlhvqcaz0-9 .-]*$/, `${char} path`);
    if (char !== ' ') assert.match(d, /^M/, `${char} starts with a move`);
  }
});

test('the element\'s text stays exactly the plain sentence; the drawing has no text', () => {
  for (const sentence of SENTENCES) {
    const markup = letteringMarkup(sentence);
    assert.equal(plainText(markup), sentence);
    const svg = markup.match(/<svg[\s\S]*<\/svg>$/)?.[0];
    assert.ok(svg, 'the drawing follows the hidden sentence');
    assert.match(svg, /^<svg [^>]*aria-hidden="true"/);
    assert.doesNotMatch(svg, /<(text|title|desc|tspan|foreignObject)\b/);
    assert.equal(svg.replace(/<[^>]*>/g, ''), '', 'no text nodes in the SVG');
    assert.match(markup, /^<span class="visually-hidden">[^<]*<\/span><svg /);
    // Presentation attributes only: no inline style.
    assert.doesNotMatch(markup, /\sstyle=/);
    const element = fakeElement();
    writeLettering(element, sentence);
    assert.equal(element.textContent, sentence);
    assert.equal(element.innerHTML, markup);
  }
});

test('the sentence is escaped in the markup', () => {
  // Every character drawable, so the escape is what keeps the text intact.
  assert.equal(plainText(letteringMarkup("It's")), "It's");
  assert.match(letteringMarkup("It's"), /It&#39;s/);
});

test('an unknown character falls back to plain text', () => {
  for (const text of ["It's Grün", "It's <b>", 'It’s 42']) {
    if (canLetter(text)) continue;
    assert.equal(letteringMarkup(text), null, text);
    assert.equal(layoutText(text), null, text);
    const element = fakeElement();
    writeLettering(element, text);
    assert.equal(element.textContent, text);
    assert.equal(element.innerHTML, null, 'no markup was written');
  }
  assert.equal(canLetter("It's Grün"), false);
});

test('showing the same text again does not rebuild the drawing', () => {
  const element = fakeElement();
  assert.equal(writeLettering(element, "It's Blue"), true);
  const drawn = element.innerHTML;
  assert.equal(writeLettering(element, "It's Blue"), false);
  assert.equal(element.writes, 1);
  assert.equal(element.innerHTML, drawn);
  assert.equal(writeLettering(element, "It's Red"), true);
  assert.equal(writeLettering(element, "It's Blue"), true, 'a change back redraws');
  assert.equal(element.writes, 3);
  // A fallback line is not rewritten either.
  const plain = fakeElement();
  writeLettering(plain, 'Grün');
  writeLettering(plain, 'Grün');
  assert.equal(plain.writes, 1);
});

test('the drawing is the same every time and one line high', () => {
  for (const sentence of SENTENCES) assert.equal(letteringSvg(sentence), letteringSvg(sentence));
  const svg = letteringSvg("It's Forest green");
  assert.match(svg, new RegExp(`height="${LETTERING.heightEm}em"`));
  assert.equal(LETTERING.heightEm, 1.2, 'the line-height of .reading');
  const css = readFileSync(new URL('../site/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.reading \.lettering \{[^}]*max-width: 100%/, 'long names scale down to the width');
  assert.match(css, /\.reading \{[^}]*line-height: 1\.2;/);
});

test('each letter is drawn in layers: navy outline, cream rim, blue fill, highlight up and left', () => {
  const svg = letteringSvg('B');
  const strokes = [...svg.matchAll(/stroke="(#[0-9A-Fa-f]{6})" stroke-width="([\d.]+)"/g)]
    .map(([, colour, width]) => [colour, Number(width)]);
  const { colours } = LETTERING;
  assert.deepEqual(strokes.map(([c]) => c),
    [colours.outline, colours.rim, colours.fill, colours.core, colours.highlight]);
  const widths = strokes.map(([, w]) => w);
  for (let i = 1; i < widths.length; i += 1) assert.ok(widths[i] < widths[i - 1], 'widest first');
  assert.match(svg, /stroke-linecap="round" stroke-linejoin="round"/);
  const [dx, dy] = LETTERING.offsets.highlight;
  assert.ok(dx < 0 && dy < 0, 'highlight up and left');
});

test('the blue fill is solid: at least two thirds of the stroke; rim and highlight are thin', () => {
  const { widths, offsets } = LETTERING;
  const total = widths.fill + 2 * widths.rim + 2 * widths.outline;
  assert.ok(widths.fill / total >= 2 / 3, `fill is ${(widths.fill / total).toFixed(2)} of the stroke`);
  assert.ok(2 * widths.rim <= 0.15 * total, 'cream rim is thin');
  assert.ok(widths.rim < widths.fill / 10, 'rim thin beside the fill');
  assert.ok(widths.highlight <= widths.fill / 5, 'highlight thin beside the fill');
  const [dx, dy] = offsets.highlight;
  assert.ok(dx < 0 && dy < 0, 'highlight up and left');
  assert.ok(Math.abs(dx) + widths.highlight / 2 <= widths.fill / 2, 'highlight inside the blue (x)');
  assert.ok(Math.abs(dy) + widths.highlight / 2 <= widths.fill / 2, 'highlight inside the blue (y)');
  assert.ok(LETTERING.tracking > total, 'neighbouring letters do not merge');
});

test('letters bounce by a fixed, small amount', () => {
  const { letters } = layoutText("It's Lavender");
  assert.ok(new Set(letters.map((l) => l.rotate)).size > 2, 'tilts vary');
  for (const l of letters) {
    assert.ok(Math.abs(l.rotate) <= 5, 'small tilt');
    assert.ok(Math.abs(l.dy) <= 1, 'small lift');
  }
  for (let i = 1; i < letters.length; i += 1) assert.ok(letters[i].x > letters[i - 1].x, 'left to right');
});

test('the longest name fits 360px at the largest font size', () => {
  // At 360px wide the body leaves 360 - 2 * 12px; the font size there is 8vw = 28.8px.
  const longest = NAMES.map((n) => `It's ${n}`).map((s) => [s, letteringSvg(s)]);
  const fontPx = 0.08 * 360;
  for (const [sentence, svg] of longest) {
    const width = Number(svg.match(/width="([\d.]+)em"/)[1]) * fontPx;
    assert.ok(width <= 360 - 24, `${sentence} is ${width.toFixed(0)}px wide`);
  }
});

test('app.js writes the reading through writeLettering, not textContent', () => {
  const app = readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /import \{ writeLettering \} from '\.\/lettering\.js';/);
  assert.match(app, /writeLettering\(reading, /);
  assert.doesNotMatch(app, /reading\.(textContent|innerHTML)\s*=/);
});
