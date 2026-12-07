// Static checks on how site/js/app.js wires the measuring pipeline. app.js needs a
// DOM and a camera, so these read its source rather than running it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');

const body = (name) => {
  const start = app.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const open = app.indexOf('{', start);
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
  assert.doesNotMatch(collect, /reading\.|box\./, 'the frame loop never writes to the page');
});

test('one display timer at the sample interval shows observed in the box, colour in the name', () => {
  assert.equal(app.match(/setInterval\(/g)?.length, 1);
  assert.match(app, /if \(timer === null\) timer = setInterval\(update, CONFIG\.sampleIntervalMs\)/);
  const update = body('update');
  assert.match(update, /result\.observed/);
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
