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
  assert.doesNotMatch(collect, /reading\.|box\.|corrected\.|offer|torch\.|show\w*\(/, 'the frame loop never writes to the page');
});

// The whole declaration of a function in app.js, `async` included.
const declaration = (name) => {
  const start = app.indexOf(`function ${name}(`);
  const isAsync = app.slice(Math.max(0, start - 6), start) === 'async ';
  const params = app.slice(app.indexOf('(', start) + 1, app.indexOf(')', start));
  return `${isAsync ? 'async ' : ''}function ${name}(${params}) ${body(name)}`;
};

const FUNCTIONS = ['fill', 'showHint', 'showOffer', 'update', 'resetMeasurement', 'collectFrame',
  'updateControls', 'run', 'switchTorch', 'useFlashlight', 'show'];

// Runs those functions from app.js's source against fakes. `reasons` lists what
// the judgement returns on successive updates.
function display(result, { reasons = [null], hold = 2, torchAvailable = true } = {}) {
  const source = FUNCTIONS.map(declaration).join('\n');
  const noOffer = app.match(/const NO_FLASHLIGHT_OFFER = [^;]+;/);
  assert.ok(noOffer, 'NO_FLASHLIGHT_OFFER exists');
  const element = () => ({ style: { backgroundColor: '' }, textContent: '', hidden: true, disabled: false, setAttribute() {} });
  const [box, corrected, hint, offer, torch, flip] = Array.from({ length: 6 }, element);
  const fed = [];
  const pipeline = {
    reading: () => (typeof result === 'function' ? result() : result),
    reset() {},
    addFrame: (region, frame) => fed.push([region, frame]),
  };
  const camera = {
    torchAvailable,
    torchOn: false,
    canSwitch: false,
    toggles: 0,
    async toggleTorch() {
      this.toggles += 1;
      if (this.torchAvailable) this.torchOn = !this.torchOn;
      return this.torchOn;
    },
  };
  const video = { readyState: 4, videoWidth: 640, videoHeight: 480, srcObject: null, play: async () => {} };
  const context = { imageSmoothingEnabled: true, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(16) }) };
  const hintHold = createHintHold(hold);
  let call = 0;
  const judgeReading = () => reasons[Math.min(call++, reasons.length - 1)];
  const fakes = {
    box, corrected, hint, offer, torch, flip, pipeline, camera, video, hintHold, judgeReading, CONFIG,
    showName: () => {},
    showMessage: () => {},
    startFrameLoop: () => {},
    sampleRegion: () => ({ x: 0, y: 0, size: 2 }),
    regionCanvas: { width: 0, height: 0 },
    regionContext: context,
    frameContext: context,
    frameSize: 2,
  };
  const make = new Function(...Object.keys(fakes),
    // timer is non-null so show() starts no real interval.
    `let lastReading = null, busy = false, hintReason = null, settling = 0, timer = 1, loopToken = 0;
${noOffer[0]}
${source}
return { ${FUNCTIONS.join(', ')} };`);
  return { box, corrected, hint, offer, camera, video, fed, ...make(...Object.values(fakes)) };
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

// ---- flashlight offer ----------------------------------------------------------

const offered = (reason, options = {}) => {
  const d = display(COLOUR, { reasons: [reason], hold: 1, ...options });
  if (options.torchOn) d.camera.torchOn = true;
  d.update();
  return !d.offer.hidden;
};

test('the flashlight offer appears only when unsure, with a torch available and off', () => {
  for (const reason of Object.keys(CONFIG.hint.texts)) {
    if (reason === 'glare') continue;
    assert.equal(offered(reason), true, reason);
    assert.equal(offered(reason, { torchAvailable: false }), false, `${reason} without a torch`);
    assert.equal(offered(reason, { torchOn: true }), false, `${reason} with the torch on`);
  }
  assert.equal(offered(null), false, 'sure');
  assert.equal(offered('glare'), false, 'more light makes glare worse');
});

test('the offer follows the shown hint, not each single judgement', () => {
  const d = display(COLOUR, { reasons: ['dark', 'dark', null, null], hold: 2 });
  d.update();
  assert.equal(d.offer.hidden, true, 'hint not shown yet');
  d.update();
  assert.equal(d.offer.hidden, false);
  d.update();
  assert.equal(d.offer.hidden, false, 'one sure update is not enough');
  d.update();
  assert.equal(d.offer.hidden, true);
});

test('the offer is hidden while waiting for a reading and during a camera operation', async () => {
  let current = null;
  const d = display(() => current, { reasons: ['dark'], hold: 1 });
  d.update();
  assert.equal(d.offer.hidden, true, 'no reading yet');
  current = COLOUR;
  d.update();
  assert.equal(d.offer.hidden, false);
  let during;
  await d.run(async () => { during = d.offer.hidden; });
  assert.equal(during, true, 'hidden while busy');
  assert.equal(d.offer.hidden, false, 'back once the operation ends');
  d.resetMeasurement();
  assert.equal(d.offer.hidden, true, 'hidden again while measuring afresh');
});

test('after a switch to a camera with no torch the offer stays hidden', async () => {
  const d = display(COLOUR, { reasons: ['dark'], hold: 1 });
  d.update();
  assert.equal(d.offer.hidden, false);
  d.camera.torchAvailable = false;
  await d.run(() => d.show({ state: 'live', stream: {} }));
  assert.equal(d.offer.hidden, true);
  d.update();
  d.update();
  assert.equal(d.offer.hidden, true, 'still unsure, but no torch');
});

test('tapping the offer turns the torch on, measures afresh and leaves it on', async () => {
  assert.match(app, /offer\.addEventListener\('click', useFlashlight\)/);
  const d = display(COLOUR, { reasons: ['dark'], hold: 1 });
  d.update();
  await d.useFlashlight();
  assert.equal(d.camera.torchOn, true);
  assert.equal(d.camera.toggles, 1);
  assert.equal(d.offer.hidden, true, 'the torch is on now');
  assert.equal(d.box.style.backgroundColor, '', 'the measurement starts over');
  assert.equal(d.hint.hidden, true);
  // A second tap (say, a double tap) does not turn it off again.
  await d.useFlashlight();
  assert.equal(d.camera.torchOn, true);
  assert.equal(d.camera.toggles, 1);
});

test('frames right after any flashlight switch are not fed to the pipeline', async () => {
  const settle = CONFIG.flashlight.settleFrames;
  assert.ok(Number.isInteger(settle) && settle > 0);
  const d = display(COLOUR);
  d.collectFrame();
  assert.equal(d.fed.length, 1, 'frames are fed normally');

  const switches = [
    ['the offer', () => d.useFlashlight()],
    ['the Flashlight button (off)', () => d.run(d.switchTorch)],
    ['the Flashlight button (on)', () => d.run(d.switchTorch)],
  ];
  for (const [how, flip] of switches) {
    const before = d.fed.length;
    await flip();
    // A frame the video is not ready for does not count as settling.
    d.video.readyState = 0;
    d.collectFrame();
    d.video.readyState = 4;
    for (let i = 0; i < settle; i += 1) d.collectFrame();
    assert.equal(d.fed.length, before, `${how}: settling frames dropped`);
    d.collectFrame();
    assert.equal(d.fed.length, before + 1, `${how}: the next frame is fed`);
  }
  assert.match(app, /torch\.addEventListener\('click', \(\) => run\(switchTorch\)\)/);
});

test('the pipeline is reset on camera start or switch, torch toggle and return to the page', () => {
  assert.match(body('resetMeasurement'), /pipeline\.reset\(\)/);
  assert.match(body('show'), /resetMeasurement\(\)/); // start, restart and switch all go through show
  assert.match(app, /toggleTorch\(\);\s*\n(?:\s*\/\/.*\n)*\s*resetMeasurement\(\)/);
  assert.match(app, /visibilitychange[\s\S]*resetMeasurement\(\)/);
});
