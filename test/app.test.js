// Static checks on how site/js/app.js wires the measuring pipeline. app.js needs a
// DOM and a camera, so these read its source rather than running it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createHintHold } from '../site/js/confidence.js';
import { CONFIG } from '../site/js/config.js';

const app = readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');

const body = (name) => {
  const start = app.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  // After the parameter list, which may itself hold braces.
  const open = app.indexOf('{', app.indexOf(')', start));
  let depth = 0;
  for (let i = open; i < app.length; i += 1) {
    if (app[i] === '{') depth += 1;
    if (app[i] === '}' && (depth -= 1) === 0) return app.slice(open, i + 1);
  }
  throw new Error(`${name} not closed`);
};

test('frames go to the pipeline, the whole frame point-sampled small', () => {
  assert.match(app, /import\s*\{\s*createPipeline\s*\}\s*from\s*'\.\/pipeline\.js'/);
  assert.match(app, /requestVideoFrameCallback/);
  assert.match(app, /setTimeout\(\s*step/);
  assert.match(app, /CONFIG\.illuminant\.sampleSize/);
  const collect = body('collectFrame');
  assert.match(collect, /imageSmoothingEnabled\s*=\s*false/);
  assert.match(collect, /pipeline\.addFrame\(\s*regionData\s*,\s*frameData\s*\)/);
  assert.doesNotMatch(collect, /reading\.|box\.|corrected\./, 'the frame loop never writes to the page');
});

// Runs fill, showHint, update and resetMeasurement from app.js's source against
// fakes. `reasons` lists what the judgement returns on successive updates.
function display(result, { reasons = [null], hold = 2 } = {}) {
  const source = ['fill', 'showHint', 'update', 'resetMeasurement'].map((name) => {
    const params = app.match(new RegExp(`function ${name}\\(([^)]*)\\)`))?.[1];
    return `function ${name}(${params}) ${body(name)}`;
  }).join('\n');
  const box = { style: { backgroundColor: '' } };
  const corrected = { style: { backgroundColor: '' } };
  const hint = { textContent: '', hidden: true };
  const pipeline = { reading: () => (typeof result === 'function' ? result() : result), reset() {} };
  const hintHold = createHintHold(hold);
  let call = 0;
  const judgeReading = () => reasons[Math.min(call++, reasons.length - 1)];
  const run = new Function('box', 'corrected', 'hint', 'pipeline', 'showName', 'hintHold', 'judgeReading', 'CONFIG',
    `let lastReading = null;\n${source}\nreturn { update, resetMeasurement };`);
  return { box, corrected, hint, ...run(box, corrected, hint, pipeline, () => {}, hintHold, judgeReading, CONFIG) };
}

test('upper half is filled from reading.observed, lower half from reading.colour', () => {
  const { box, corrected, update } = display({
    observed: { r: 200.4, g: 100.5, b: 50 },
    colour: { r: 180, g: 110.2, b: 70.7 },
  });
  update();
  assert.equal(box.style.backgroundColor, 'rgb(200 101 50)');
  assert.equal(corrected.style.backgroundColor, 'rgb(180 110 71)');
});

test('equal colours give identical fill strings in both halves', () => {
  const colour = { r: 12.5, g: 99.49, b: 254.9 };
  const { box, corrected, update } = display({ observed: { ...colour }, colour: { ...colour } });
  update();
  assert.notEqual(box.style.backgroundColor, '');
  assert.equal(corrected.style.backgroundColor, box.style.backgroundColor);
});

test('both halves stay empty without a reading and are cleared on reset', () => {
  const waiting = display(null);
  waiting.update();
  assert.equal(waiting.box.style.backgroundColor, '');
  assert.equal(waiting.corrected.style.backgroundColor, '');

  const colour = { r: 1, g: 2, b: 3 };
  const shown = display({ observed: colour, colour });
  shown.update();
  shown.resetMeasurement();
  assert.equal(shown.box.style.backgroundColor, '');
  assert.equal(shown.corrected.style.backgroundColor, '');
});

test('one display timer at the sample interval shows observed above, colour below and in the name', () => {
  assert.equal(app.match(/setInterval\(/g)?.length, 1);
  assert.match(app, /if \(timer === null\) timer = setInterval\(update, CONFIG\.sampleIntervalMs\)/);
  const update = body('update');
  assert.match(update, /box\.style\.backgroundColor = fill\(result\.observed\)/);
  assert.match(update, /corrected\.style\.backgroundColor = fill\(result\.colour\)/);
  assert.match(app, /nameColour\(lastReading\.colour, level, \{ noise: lastReading\.noise \}\)/);
  assert.match(app, /"It's …"/);
  // Changing shade level renames at once.
  assert.match(body('changeLevel'), /showName\(\)/);
});

test('the judgement is wired in: classifyColour then judgeConfidence at the current level', () => {
  assert.match(app, /import\s*\{\s*judgeConfidence\s*,\s*createHintHold\s*\}\s*from\s*'\.\/confidence\.js'/);
  assert.match(body('judgeReading'),
    /judgeConfidence\(result, classifyColour\(result\.colour, level, \{ noise: result\.noise \}\), \{ level \}\)\.reason/);
  assert.match(app, /createHintHold\(CONFIG\.hint\.hold\)/);
  assert.match(body('update'), /showHint\(hintHold\.update\(judgeReading\(result\)\)\)/);
  assert.match(app, /hint = document\.getElementById\('hint'\)/);
  // The name stays "It's X" whether or not Fuible is sure.
  assert.match(body('showName'), /`It's \$\{nameColour\(/);
  assert.doesNotMatch(body('collectFrame'), /hint/, 'the frame loop never writes the hint');
});

const COLOUR = { observed: { r: 1, g: 2, b: 3 }, colour: { r: 1, g: 2, b: 3 } };

test('an unsure reading shows its hint once it persists; a sure one hides it', () => {
  const d = display(COLOUR, { reasons: ['unsteady', 'unsteady', 'unsteady', null, null], hold: 2 });
  d.update();
  assert.equal(d.hint.hidden, true, 'one unsure update is not enough');
  d.update();
  assert.equal(d.hint.hidden, false);
  assert.equal(d.hint.textContent, CONFIG.hint.texts.unsteady);
  d.update();
  d.update();
  assert.equal(d.hint.hidden, false, 'one sure update is not enough');
  d.update();
  assert.equal(d.hint.hidden, true);
  assert.equal(d.hint.textContent, '');
});

test('the hint stays hidden while waiting and is hidden again after a reset', () => {
  let current = null;
  const d = display(() => current, { reasons: ['glare'], hold: 1 });
  d.update();
  assert.equal(d.hint.hidden, true, 'no reading yet');
  current = COLOUR;
  d.update();
  assert.equal(d.hint.hidden, false);
  assert.equal(d.hint.textContent, CONFIG.hint.texts.glare);
  d.resetMeasurement();
  assert.equal(d.hint.hidden, true);
  assert.equal(d.hint.textContent, '');
  current = null;
  d.update();
  assert.equal(d.hint.hidden, true, 'still waiting after the reset');
});

test('a stale frame callback cannot keep a second loop going', () => {
  const loop = body('startFrameLoop');
  assert.match(loop, /if \(token !== loopToken\) return;/);
  assert.match(loop, /loopToken \+= 1/);
});

test('the pipeline is reset on camera start or switch, torch toggle and return to the page', () => {
  assert.match(body('resetMeasurement'), /pipeline\.reset\(\)/);
  assert.match(body('show'), /resetMeasurement\(\)/); // start, restart and switch all go through show
  assert.match(app, /toggleTorch\(\);\s*\n(?:\s*\/\/.*\n)*\s*resetMeasurement\(\)/);
  assert.match(app, /visibilitychange[\s\S]*resetMeasurement\(\)/);
});
