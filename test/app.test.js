// Static checks on how site/js/app.js wires the measuring pipeline. app.js needs a
// DOM and a camera, so these read its source rather than running it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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

// Runs fill, update and resetMeasurement from app.js's source against fakes.
function display(result) {
  const source = ['fill', 'update', 'resetMeasurement'].map((name) => {
    const params = app.match(new RegExp(`function ${name}\\(([^)]*)\\)`))?.[1];
    return `function ${name}(${params}) ${body(name)}`;
  }).join('\n');
  const box = { style: { backgroundColor: '' } };
  const corrected = { style: { backgroundColor: '' } };
  const pipeline = { reading: () => result, reset() {} };
  const run = new Function('box', 'corrected', 'pipeline', 'showName',
    `let lastReading = null;\n${source}\nreturn { update, resetMeasurement };`);
  return { box, corrected, ...run(box, corrected, pipeline, () => {}) };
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
