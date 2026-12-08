// Static checks on how site/js/app.js wires the measuring pipeline. app.js needs a
// DOM and a camera, so these read its source rather than running it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createHintHold } from '../site/js/confidence.js';
import { calibrationFrom } from '../site/js/calibration.js';
import { CONFIG } from '../site/js/config.js';
import { nameColour, stepLevel, MIN_LEVEL, MAX_LEVEL } from '../site/js/naming.js';
import { sameThingAs } from '../site/js/comparison.js';
import { writeLettering } from '../site/js/lettering.js';
import { chooseReading } from '../site/js/pipeline.js';

/** The text a browser would give for markup: tags dropped, entities decoded. */
const plainText = (markup) => markup.replace(/<[^>]*>/g, '')
  .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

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
  assert.match(app, /import\s*\{\s*createPipeline\s*,\s*chooseReading\s*\}\s*from\s*'\.\/pipeline\.js'/);
  assert.match(app, /requestVideoFrameCallback/);
  assert.match(app, /setTimeout\(\s*step/);
  assert.match(app, /CONFIG\.illuminant\.sampleSize/);
  const collect = body('collectFrame');
  assert.match(collect, /imageSmoothingEnabled\s*=\s*false/);
  assert.match(collect, /pipeline\.addFrame\(\s*regionData\s*,\s*frameData\s*\)/);
  assert.doesNotMatch(collect, /reading\.|rgb\.|box\.|corrected\.|offer|torch\.|show\w*\(/, 'the frame loop never writes to the page');
});

// The whole declaration of a function in app.js, `async` included.
const declaration = (name) => {
  const start = app.indexOf(`function ${name}(`);
  const isAsync = app.slice(Math.max(0, start - 6), start) === 'async ';
  const params = app.slice(app.indexOf('(', start) + 1, app.indexOf(')', start));
  return `${isAsync ? 'async ' : ''}function ${name}(${params}) ${body(name)}`;
};

const FUNCTIONS = ['fill', 'showName', 'rgbText','changeLevel', 'showHint', 'showOffer', 'heldReading', 'update',
  'resetMeasurement', 'collectFrame', 'updateControls', 'run', 'afterLightChange', 'endHold',
  'restartCamera', 'switchCameraNow', 'switchTorch', 'measureWindow', 'compareWithFlashlight',
  'useFlashlight', 'leavePage', 'show',
  'startCalibration', 'useCalibration', 'cancelCalibrating', 'dropCalibration'];

// Runs those functions from app.js's source against fakes. `reasons` lists what
// the judgement returns on successive updates. `lockable` gives the camera a track
// that lockSupported accepts; `comparison(args)` stands in for runComparison.
function display(result, {
  reasons = [null], hold = 2, torchAvailable = true, lockable = false, comparison = null,
} = {}) {
  const source = FUNCTIONS.map(declaration).join('\n');
  const noOffer = app.match(/const NO_FLASHLIGHT_OFFER = [^;]+;/);
  assert.ok(noOffer, 'NO_FLASHLIGHT_OFFER exists');
  const waiting = app.match(/const WAITING = [^;]+;/);
  assert.ok(waiting, 'WAITING exists');
  // Setting innerHTML leaves the markup's text as textContent, as in a browser.
  const element = () => ({
    style: { backgroundColor: '' }, textContent: '', hidden: true, disabled: false, setAttribute() {},
    set innerHTML(markup) { this.textContent = plainText(markup); },
  });
  const [box, corrected, hint, offer, torch, flip, reading, fewer, more,
    calibrate, useReference, cancelCalibration, calibratedLabel, clearCalibration, rgb] = Array.from({ length: 15 }, element);
  /** Camera and comparison events, in order. */
  const events = [];
  const comparisons = [];
  const judged = [];
  const fed = [];
  const pipeline = {
    calibration: null,
    calibrationCalls: 0,
    resets: 0,
    reading: () => (typeof result === 'function' ? result() : result),
    reset() { this.resets += 1; },
    addFrame: (region, frame) => fed.push([region, frame]),
    setCalibration(gains) {
      this.calibrationCalls += 1;
      this.calibration = gains;
    },
  };
  const camera = {
    torchAvailable,
    torchOn: false,
    canSwitch: false,
    toggles: 0,
    stream: lockable ? { track: { lockable: true } } : {},
    async toggleTorch() {
      this.toggles += 1;
      events.push('toggle');
      if (this.torchAvailable) this.torchOn = !this.torchOn;
      return this.torchOn;
    },
    async start() {
      events.push('start');
      this.torchOn = false;
      return { state: 'live', stream: this.stream };
    },
    async switchCamera() {
      events.push('switch');
      this.torchOn = false;
      return { state: 'live', stream: this.stream };
    },
  };
  const video = { readyState: 4, videoWidth: 640, videoHeight: 480, srcObject: null, play: async () => {} };
  const context = { imageSmoothingEnabled: true, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(16) }) };
  const hintHold = createHintHold(hold);
  let call = 0;
  const judgeReading = (r) => {
    judged.push(r);
    return reasons[Math.min(call++, reasons.length - 1)];
  };
  const runComparison = async (args) => {
    comparisons.push(args);
    events.push('compare');
    return comparison(args);
  };
  const fakes = {
    box, corrected, hint, offer, torch, flip, reading, rgb, fewer, more,
    pipeline, camera, video, hintHold, judgeReading, CONFIG,
    calibrate, useReference, cancelCalibration, calibratedLabel, clearCalibration, calibrationFrom,
    nameColour, stepLevel, MIN_LEVEL, MAX_LEVEL, runComparison, writeLettering, chooseReading,
    lockSupported: (track) => Boolean(track?.lockable),
    videoTrackOf: (stream) => stream?.track ?? null,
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
    `let lastMeasured = null, lastReading = null, busy = false, hintReason = null, settling = 0, timer = 1, loopToken = 0;
let heldReason = null, calibrating = false, calibrationText = '', calibrated = false;
let comparing = null, held = null, idle = Promise.resolve(), level = CONFIG.shadeLevel;
${noOffer[0]}
${waiting[0]}
${source}
const state = () => ({ comparing, held, settling, idle, level, lastReading });
return { state, ${FUNCTIONS.join(', ')} };`);
  return {
    box, corrected, hint, offer, torch, flip, reading, rgb, camera, video,fed, pipeline, events, comparisons, judged,
    calibrate, useReference, cancelCalibration, calibratedLabel, clearCalibration,
    ...make(...Object.values(fakes)),
  };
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

test('the RGB line shows the rounded corrected colour, not the camera colour', () => {
  const d = display({ observed: { r: 200, g: 100, b: 50 }, colour: { r: 12.4, g: 33.5, b: 55.7 } });
  d.update();
  assert.equal(d.rgb.textContent, 'RGB 12, 34, 56');
  d.changeLevel(1);
  assert.equal(d.rgb.textContent, 'RGB 12, 34, 56', 'the shade level does not change the values');
});

test('the RGB line is blank while the name is waiting', () => {
  const waiting = display(null);
  waiting.update();
  waiting.changeLevel(0);
  assert.equal(waiting.reading.textContent, "It's …");
  assert.equal(waiting.rgb.textContent, '');

  const colour = { r: 1, g: 2, b: 3 };
  const d = display({ observed: colour, colour });
  d.update();
  assert.equal(d.rgb.textContent, 'RGB 1, 2, 3');
  d.resetMeasurement();
  assert.equal(d.rgb.textContent, '');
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

// ---- calibration ------------------------------------------------------------------

const STATS = {
  frames: CONFIG.frames.window, rejectedFraction: 0, clippedFraction: 0, darkFraction: 0,
  illuminantReliability: 1, gains: [1, 1, 1], calibrated: false,
};
// A slightly bluish grey card, a full window of steady frames.
const GREY = {
  observed: { r: 180, g: 184, b: 190 }, colour: { r: 180, g: 184, b: 190 },
  noise: [0.001, 0.001, 0.001], stats: STATS,
};
const RED = { ...GREY, observed: { r: 200, g: 60, b: 60 } };
const PAGE = CONFIG.calibrationPage;

const visible = (d) => Object.entries({
  offer: d.offer, calibrate: d.calibrate, use: d.useReference, cancel: d.cancelCalibration,
  calibrated: d.calibratedLabel, clear: d.clearCalibration,
}).filter(([, el]) => !el.hidden).map(([name]) => name);

/** Unsure (dark) with the steps started. */
const started = (result = GREY, options = {}) => {
  const d = display(result, { reasons: ['dark', null], hold: 1, ...options });
  d.update();
  d.startCalibration();
  return d;
};

const calibratedDisplay = (options) => {
  const d = started(GREY, options);
  d.useCalibration();
  assert.ok(d.pipeline.calibration, 'calibrated');
  return d;
};

test('the test references are what they claim', () => {
  assert.equal(calibrationFrom(GREY).ok, true);
  assert.equal(calibrationFrom(RED).reason, 'not neutral');
});

test('Calibrate is offered whenever the hint says unsure, with or without a torch', () => {
  for (const reason of Object.keys(CONFIG.hint.texts)) {
    for (const torchAvailable of [true, false]) {
      const d = display(COLOUR, { reasons: [reason], hold: 1, torchAvailable });
      d.update();
      assert.equal(d.calibrate.hidden, false, `${reason}, torch ${torchAvailable}`);
    }
  }
  const sure = display(COLOUR, { reasons: [null], hold: 1 });
  sure.update();
  assert.equal(sure.calibrate.hidden, true, 'sure');
  const waiting = display(null, { reasons: ['dark'], hold: 1 });
  waiting.update();
  assert.equal(waiting.calibrate.hidden, true, 'no reading yet');
  // Not during a camera operation either.
  const busy = display(COLOUR, { reasons: ['dark'], hold: 1 });
  busy.update();
  let during;
  return busy.run(async () => { during = busy.calibrate.hidden; }).then(() => assert.equal(during, true));
});

test('once started, the steps stay on screen even if the reference reads as sure', () => {
  const d = started();
  assert.equal(d.hint.hidden, false);
  assert.equal(d.hint.textContent, PAGE.step);
  assert.deepEqual(visible(d), ['use', 'cancel']);
  // The judgement now says sure (null) on every update.
  for (let i = 0; i < 4; i += 1) d.update();
  assert.equal(d.hint.textContent, PAGE.step);
  assert.deepEqual(visible(d), ['use', 'cancel']);
  assert.notEqual(d.box.style.backgroundColor, '', 'the box keeps showing the reference');
});

test('Use this applies the calibration and restarts the measurement', () => {
  const d = started();
  const resets = d.pipeline.resets;
  d.useCalibration();
  assert.deepEqual(d.pipeline.calibration, calibrationFrom(GREY).gains);
  assert.ok(d.pipeline.resets > resets, 'pipeline reset');
  assert.equal(d.box.style.backgroundColor, '', 'the measurement starts over');
  assert.equal(d.hint.hidden, true, 'the steps are gone');
  assert.deepEqual(visible(d), ['calibrated', 'clear']);
  assert.match(app, /useReference\.addEventListener\('click', useCalibration\)/);
  assert.match(app, /calibrate\.addEventListener\('click', startCalibration\)/);
});

test('a rejected reference says why and changes nothing', () => {
  const cases = [
    [RED, 'not neutral'],
    [{ ...GREY, stats: { ...STATS, frames: CONFIG.frames.window - 1 } }, 'no reading'],
    [{ ...GREY, observed: { r: 30, g: 31, b: 32 } }, 'dark'],
    [{ ...GREY, stats: { ...STATS, rejectedFraction: 0.5 } }, 'mixed'],
  ];
  for (const [reading, reason] of cases) {
    const d = started(reading);
    const resets = d.pipeline.resets;
    const fill = d.box.style.backgroundColor;
    d.useCalibration();
    assert.equal(d.pipeline.calibrationCalls, 0, `${reason}: no calibration set`);
    assert.equal(d.pipeline.resets, resets, `${reason}: measurement kept`);
    assert.equal(d.box.style.backgroundColor, fill);
    assert.equal(d.hint.textContent, PAGE.refused[reason], reason);
    assert.ok(PAGE.refused[reason], `${reason} has a text`);
    assert.deepEqual(visible(d), ['use', 'cancel'], `${reason}: still calibrating`);
  }
  // Every refusal reason has a text, no longer than the longest unsure hint (which
  // phone-check fits with the longest name).
  const longestHint = Math.max(...Object.values(CONFIG.hint.texts).map((t) => t.length));
  for (const reason of ['no reading', 'clipped', 'dark', 'mixed', 'unsteady', 'not neutral']) {
    assert.ok(PAGE.refused[reason], reason);
    assert.ok(PAGE.refused[reason].length <= longestHint, `${reason} text fits the hint line`);
  }
  assert.ok(PAGE.step.length <= longestHint, 'the step fits the hint line');
  // No reading at all.
  const none = started(GREY);
  none.pipeline.reading = () => null;
  none.useCalibration();
  assert.equal(none.hint.textContent, PAGE.refused['no reading']);
});

test('Cancel changes nothing', () => {
  const d = started();
  const resets = d.pipeline.resets;
  const fill = d.box.style.backgroundColor;
  d.cancelCalibrating();
  assert.equal(d.pipeline.calibrationCalls, 0);
  assert.equal(d.pipeline.resets, resets);
  assert.equal(d.box.style.backgroundColor, fill);
  assert.equal(d.hint.textContent, CONFIG.hint.texts.dark, 'the unsure hint is back');
  assert.deepEqual(visible(d), ['offer', 'calibrate']);
  assert.match(app, /cancelCalibration\.addEventListener\('click', cancelCalibrating\)/);

  // Cancelling while calibrated keeps the calibration.
  const c = calibratedDisplay();
  const calls = c.pipeline.calibrationCalls;
  c.startCalibration();
  c.cancelCalibrating();
  assert.equal(c.pipeline.calibrationCalls, calls);
  assert.deepEqual(visible(c), ['calibrated', 'clear']);
});

test('while calibrated a Clear control is shown, and Clear drops the calibration', () => {
  const d = calibratedDisplay({ reasons: ['dark'] });
  // Unsure again while calibrated: still only the calibrated state (a flashlight
  // switch would drop the calibration).
  d.update();
  assert.equal(d.hint.textContent, CONFIG.hint.texts.dark);
  assert.deepEqual(visible(d), ['calibrated', 'clear']);
  d.dropCalibration();
  assert.equal(d.pipeline.calibration, null);
  assert.deepEqual(visible(d), ['offer', 'calibrate'], 'still unsure: the offers are back');
  assert.match(app, /clearCalibration\.addEventListener\('click', dropCalibration\)/);
});

test('while calibrated the flashlight is offered for the dim hint only (torch available and off)', () => {
  // The first judgement ('dark') is used up before calibrating.
  const d = calibratedDisplay({ reasons: ['dark', 'dim'] });
  d.update();
  assert.equal(d.hint.textContent, CONFIG.hint.texts.dim);
  assert.deepEqual(visible(d), ['offer', 'calibrated', 'clear'], 'more light may help; calibrating again cannot');
  assert.equal(d.pipeline.calibration !== null, true, 'still calibrated');

  // Not with the torch on, or without a torch.
  const on = calibratedDisplay({ reasons: ['dark', 'dim'] });
  on.camera.torchOn = true;
  on.update();
  assert.equal(on.offer.hidden, true, 'torch already on');
  const none = calibratedDisplay({ reasons: ['dark', 'dim'], torchAvailable: false });
  none.update();
  assert.equal(none.offer.hidden, true, 'no torch');

  // Every other reason keeps the offer hidden while calibrated.
  for (const reason of Object.keys(CONFIG.hint.texts)) {
    if (reason === 'dim') continue;
    const other = calibratedDisplay({ reasons: ['dark', reason] });
    other.update();
    assert.equal(other.hint.textContent, CONFIG.hint.texts[reason], reason);
    assert.equal(other.offer.hidden, true, `${reason} while calibrated`);
    assert.deepEqual(visible(other), ['calibrated', 'clear'], reason);
  }
});

test('the calibration is dropped on camera switch, camera restart and torch toggle', async () => {
  const drops = [
    ['camera switch', (d) => d.run(() => d.show({ state: 'live', stream: {} }))],
    ['failed restart', (d) => d.run(() => d.show({ state: 'error', message: 'x' }))],
    ['Flashlight button', (d) => d.run(d.switchTorch)],
  ];
  for (const [how, drop] of drops) {
    const d = calibratedDisplay();
    await drop(d);
    assert.equal(d.pipeline.calibration, null, how);
    assert.deepEqual(visible(d), [], how);
  }
  // Every start, restart and switch goes through show(); both torch paths through switchTorch().
  assert.match(body('show'), /dropCalibration\(\)/);
  assert.match(body('switchTorch'), /dropCalibration\(\)/);
  assert.match(body('useFlashlight'), /switchTorch\(\)/);
  assert.match(body('dropCalibration'), /pipeline\.setCalibration\(null\)/);
});

// ---- two light estimates (pipeline.js chooseReading) -------------------------------

// Reference points of the palette, so their level-1 names are certain.
const LIGHT_PINK = { r: 255, g: 182, b: 193 };
const PALE_PURPLE = { r: 209, g: 196, b: 233 };
// The usual estimate pulled the pale surface to Purple; without the surface the
// light comes out neutral, and the camera's own colour is Pink.
const SURFACE = {
  observed: LIGHT_PINK, colour: PALE_PURPLE, noise: [0.001, 0.001, 0.001], stats: STATS,
  alternative: { colour: LIGHT_PINK, noise: [0.001, 0.001, 0.001], gains: [1, 1, 1] },
};
const fillOf = ({ r, g, b }) => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
const rgbOf = ({ r, g, b }) => `RGB ${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;

test('name, lower half, RGB text and hint all follow the colour chooseReading picks', () => {
  assert.equal(nameColour(LIGHT_PINK, 1), 'Pink');
  assert.equal(nameColour(PALE_PURPLE, 1), 'Purple');
  assert.equal(CONFIG.shadeLevel, 1);
  const d = display(SURFACE, { reasons: ['surface'], hold: 1 });
  d.update();
  assert.equal(d.box.style.backgroundColor, 'rgb(255 182 193)', 'upper half: the camera colour');
  assert.equal(d.corrected.style.backgroundColor, 'rgb(255 182 193)', 'lower half: the surroundings-only colour');
  assert.equal(d.reading.textContent, "It's Pink");
  assert.equal(d.rgb.textContent, 'RGB 255, 182, 193');
  const judged = d.judged.at(-1);
  assert.deepEqual(judged.colour, LIGHT_PINK, 'the hint is judged on the same colour');
  assert.deepEqual(judged.alternative.colour, PALE_PURPLE, 'with the other estimate as the alternative');
  assert.equal(d.hint.textContent, CONFIG.hint.texts.surface);
  assert.equal(d.calibrate.hidden, false, 'Calibrate shows with the surface hint');

  // Every shade level chooses again; all three outputs keep agreeing.
  for (const step of [1, 1, -1, -1]) {
    d.changeLevel(step);
    const { level } = d.state();
    const shown = chooseReading(SURFACE, level);
    assert.equal(d.corrected.style.backgroundColor, fillOf(shown.colour), `level ${level}: lower half`);
    assert.equal(d.reading.textContent, `It's ${nameColour(shown.colour, level, { noise: shown.noise })}`, `level ${level}: name`);
    assert.equal(d.rgb.textContent, rgbOf(shown.colour), `level ${level}: RGB text`);
  }
});

test('the usual estimate stays when the surroundings-only name is not the camera colour\'s', () => {
  const grey = { r: 128, g: 128, b: 128 };
  assert.equal(nameColour(grey, 1), 'Grey');
  const d = display({ ...SURFACE, observed: grey }, { hold: 1 });
  d.update();
  assert.equal(d.corrected.style.backgroundColor, 'rgb(209 196 233)');
  assert.equal(d.reading.textContent, "It's Purple");
  assert.equal(d.rgb.textContent, 'RGB 209, 196, 233');
  assert.deepEqual(d.judged.at(-1).colour, PALE_PURPLE);
});

test('calibration lives only in the page', () => {
  assert.doesNotMatch(app, /localStorage|sessionStorage|indexedDB|document\.cookie/);
});

test('the pipeline is reset on camera start or switch, torch toggle and return to the page', () => {
  assert.match(body('resetMeasurement'), /pipeline\.reset\(\)/);
  assert.match(body('show'), /resetMeasurement\(\)/); // start, restart and switch all go through show
  assert.match(app, /toggleTorch\(\);\s*\n(?:\s*\/\/.*\n)*\s*resetMeasurement\(\)/);
  assert.match(app, /visibilitychange[\s\S]*backOnPage\(\)/);
  assert.match(body('backOnPage'), /resetMeasurement\(\)/);
});

// ---- flashlight off/on comparison ---------------------------------------------------

// A live reading under the locked camera with the flashlight on (bluish grey), and
// the comparison's colour for the same box (green, as if the room light were odd).
const LIVE = {
  observed: { r: 120, g: 130, b: 140 }, colour: { r: 125, g: 130, b: 135 },
  noise: [0.001, 0.001, 0.001], stats: { ...STATS, illuminantReliability: 0 },
};
const ELSEWHERE = { ...LIVE, observed: { r: 200, g: 60, b: 40 }, colour: { r: 200, g: 60, b: 40 } };
const COMPARED = { ok: true, colour: { r: 40, g: 150, b: 60 }, noise: [0.002, 0.002, 0.002] };
const ABORTED = {
  outcome: 'aborted', reason: 'aborted', step: 'off', unlockFailed: false,
  result: null, reference: null, sameThing: null, release: null,
};
const fallback = (extra = {}) => ({ ...ABORTED, outcome: 'fallback', reason: 'weak', step: 'compute', ...extra });

/** A display on a lockable camera whose comparison succeeds. `live` is what the
 *  pipeline reads (a value or a function); the release resolves `unlocks`. */
function compared({ live = LIVE, unlocks = true, reasons = ['dark'] } = {}) {
  let d;
  const releases = [];
  const outcome = {
    outcome: 'success', reason: null, step: null, unlockFailed: false,
    result: COMPARED,
    reference: { ...LIVE.observed },
    sameThing: (r) => sameThingAs(LIVE.observed, r),
    release: () => {
      releases.push(1);
      d.events.push('release');
      return Promise.resolve(unlocks);
    },
  };
  d = display(live, {
    reasons, hold: 1, lockable: true,
    comparison: () => {
      // The comparison leaves the flashlight on and the camera locked.
      d.camera.torchOn = true;
      return outcome;
    },
  });
  d.releases = releases;
  return d;
}

const nameOf = (colour, level = CONFIG.shadeLevel, noise = COMPARED.noise) => `It's ${nameColour(colour, level, { noise })}`;

test('the page runs the comparison from comparison.js, only where the camera can be locked', () => {
  assert.match(app, /import\s*\{\s*runComparison\s*\}\s*from\s*'\.\/comparison\.js'/);
  assert.match(body('useFlashlight'), /lockSupported\(videoTrackOf\(camera\.stream\)\)/);
  assert.match(body('compareWithFlashlight'), /runComparison\(\{ camera, measure: measureWindow, signal: controller\.signal \}\)/);
  assert.match(app, /window\.addEventListener\('pagehide', leavePage\)/);
  assert.match(app, /visibilitychange[\s\S]*else leavePage\(\)/);
  assert.match(app, /flip\.addEventListener\('click', \(\) => run\(switchCameraNow\)\)/);
  assert.match(app, /const start = \(\) => run\(restartCamera\)/);
  assert.ok(CONFIG.flashlight.measuringText);
});

test('a phone that cannot lock the camera: the offer only switches the flashlight on, as before', async () => {
  const d = display(COLOUR, { reasons: ['dark'], hold: 1, lockable: false, comparison: () => assert.fail('no comparison') });
  d.update();
  await d.useFlashlight();
  assert.equal(d.comparisons.length, 0);
  assert.deepEqual(d.events, ['toggle']);
  assert.equal(d.camera.torchOn, true);
  assert.equal(d.state().held, null);
  assert.equal(d.state().settling, CONFIG.flashlight.settleFrames);
});

test('while comparing: hold-still hint, no offers, waiting name, nothing written; leaving the page aborts', async () => {
  const d = display(LIVE, {
    reasons: ['dark'], hold: 1, lockable: true,
    comparison: ({ signal }) => new Promise((resolve) => {
      signal.addEventListener('abort', () => resolve(ABORTED), { once: true });
    }),
  });
  d.update();
  assert.deepEqual(visible(d), ['offer', 'calibrate']);
  const running = d.useFlashlight();
  assert.equal(d.comparisons.length, 1);
  assert.equal(d.hint.textContent, CONFIG.flashlight.measuringText);
  assert.equal(d.hint.hidden, false);
  assert.deepEqual(visible(d), []);
  assert.equal(d.reading.textContent, "It's …");
  assert.equal(d.torch.disabled, true, 'Flashlight disabled while it runs');
  d.update();
  assert.equal(d.box.style.backgroundColor, '', 'the display timer writes nothing');
  assert.equal(d.reading.textContent, "It's …");
  assert.equal(d.hint.textContent, CONFIG.flashlight.measuringText);

  d.leavePage();
  assert.equal(d.comparisons[0].signal.aborted, true);
  await running;
  assert.equal(d.state().comparing, null);
  assert.equal(d.state().held, null);
  assert.deepEqual(d.events, ['compare'], 'no plain flashlight after an abort');
  assert.notEqual(d.hint.textContent, CONFIG.flashlight.measuringText);
  assert.equal(d.torch.disabled, false);
});

test('the comparison measures a full window after the settle frames, and stops on abort', async () => {
  let frames = 0;
  const d = display(() => ({ ...LIVE, stats: { ...STATS, frames } }));
  const resets = d.pipeline.resets;
  const done = d.measureWindow({ settleFrames: 7, signal: new AbortController().signal });
  assert.equal(d.state().settling, 7);
  assert.equal(d.pipeline.resets, resets + 1, 'earlier frames dropped');
  frames = CONFIG.frames.window;
  assert.equal((await done).stats.frames, CONFIG.frames.window);

  frames = 0;
  const controller = new AbortController();
  const stopped = d.measureWindow({ settleFrames: 1, signal: controller.signal });
  controller.abort();
  assert.equal(await stopped, null);
});

test('success: upper half live, lower half and name from the comparison, judged as calibrated', async () => {
  const d = compared();
  d.update();
  await d.useFlashlight();
  assert.ok(d.state().held, 'held');
  assert.equal(d.box.style.backgroundColor, 'rgb(120 130 140)', 'upper half: the live camera colour');
  assert.equal(d.corrected.style.backgroundColor, 'rgb(40 150 60)', 'lower half: the comparison colour');
  assert.equal(d.reading.textContent, nameOf(COMPARED.colour));
  assert.equal(d.rgb.textContent, 'RGB 40, 150, 60', 'the values of the held comparison colour');
  const last = d.judged.at(-1);
  assert.deepEqual(last.colour, COMPARED.colour);
  assert.deepEqual(last.noise, COMPARED.noise);
  assert.equal(last.stats.calibrated, true, 'no light-estimate check');
  assert.equal(last.stats.compared, true, 'marked as a comparison, so no dim check on the live gains');
  assert.equal(d.camera.torchOn, true);
  // Unsure about the comparison colour: the hint shows, but no offers (the torch is on, and
  // the comparison replaces the light correction).
  d.update();
  assert.equal(d.hint.textContent, CONFIG.hint.texts.dark);
  assert.deepEqual(visible(d), []);
  // The shade buttons rename the comparison colour.
  d.changeLevel(1);
  assert.equal(d.reading.textContent, nameOf(COMPARED.colour, stepLevel(CONFIG.shadeLevel, 1)));
  assert.equal(d.rgb.textContent, 'RGB 40, 150, 60', 'still held on later updates');
  assert.equal(d.releases.length, 0, 'still the same thing: kept');
});

test('when the same-thing check says the box changed, it releases and measures live with the flashlight on', async () => {
  let current = LIVE;
  const d = compared({ live: () => current });
  d.update();
  await d.useFlashlight();
  assert.ok(sameThingAs(LIVE.observed, LIVE) && !sameThingAs(LIVE.observed, ELSEWHERE));
  current = ELSEWHERE;
  d.update();
  await d.state().idle;
  assert.equal(d.releases.length, 1);
  assert.equal(d.state().held, null);
  assert.equal(d.camera.torchOn, true, 'the flashlight stays on');
  assert.deepEqual(d.events, ['compare', 'release']);
  assert.equal(d.state().settling, CONFIG.flashlight.settleFrames);
  assert.equal(d.box.style.backgroundColor, '', 'measuring afresh');
  d.update();
  assert.equal(d.corrected.style.backgroundColor, 'rgb(200 60 40)', 'the plain live colour again');
  assert.equal(d.reading.textContent, nameOf(ELSEWHERE.colour, CONFIG.shadeLevel, ELSEWHERE.noise));
});

test('a failed unlock after the box changed reopens the camera', async () => {
  let current = LIVE;
  const d = compared({ live: () => current, unlocks: false });
  await d.useFlashlight();
  current = ELSEWHERE;
  d.update();
  await d.state().idle;
  assert.deepEqual(d.events, ['compare', 'release', 'start']);
  assert.equal(d.state().held, null);
});

test('Flashlight, camera switch, restart and leaving the page release a held result first', async () => {
  const cases = [
    ['Flashlight', (d) => d.run(d.switchTorch), ['release', 'toggle']],
    ['camera switch', (d) => d.run(d.switchCameraNow), ['release', 'switch']],
    ['restart', (d) => d.run(d.restartCamera), ['release', 'start']],
    ['leaving the page', (d) => { d.leavePage(); return d.state().idle; }, ['release']],
  ];
  for (const [how, act, after] of cases) {
    const d = compared();
    await d.useFlashlight();
    assert.ok(d.state().held, how);
    await act(d);
    assert.deepEqual(d.events, ['compare', ...after], how);
    assert.equal(d.state().held, null, how);
  }
  // Flashlight: the flashlight goes off after the release.
  const d = compared();
  await d.useFlashlight();
  await d.run(d.switchTorch);
  assert.equal(d.camera.torchOn, false);
});

test('a failed unlock on Flashlight, switch or restart reopens the camera', async () => {
  const cases = [
    ['Flashlight', (d) => d.run(d.switchTorch), ['release', 'start']],
    ['camera switch', (d) => d.run(d.switchCameraNow), ['release', 'start', 'switch']],
    ['restart', (d) => d.run(d.restartCamera), ['release', 'start']],
  ];
  for (const [how, act, after] of cases) {
    const d = compared({ unlocks: false });
    await d.useFlashlight();
    await act(d);
    assert.deepEqual(d.events, ['compare', ...after], how);
  }
});

test('a failed comparison falls back to the plain flashlight', async () => {
  // Flashlight still off: switched on once.
  const off = display(LIVE, { reasons: ['dark'], hold: 1, lockable: true, comparison: () => fallback() });
  await off.useFlashlight();
  assert.deepEqual(off.events, ['compare', 'toggle']);
  assert.equal(off.camera.torchOn, true);
  assert.equal(off.state().held, null);

  // The comparison left it on: not toggled off again, the measurement settles afresh.
  let on;
  on = display(LIVE, {
    reasons: ['dark'], hold: 1, lockable: true,
    comparison: () => {
      on.camera.torchOn = true;
      return fallback({ step: 'torch off again', reason: 'lock lost' });
    },
  });
  await on.useFlashlight();
  assert.deepEqual(on.events, ['compare']);
  assert.equal(on.camera.torchOn, true);
  assert.equal(on.state().settling, CONFIG.flashlight.settleFrames);
  assert.equal(on.box.style.backgroundColor, '');

  // The camera could not be confirmed unlocked: reopened.
  const stuck = display(LIVE, { reasons: ['dark'], hold: 1, lockable: true, comparison: () => fallback({ unlockFailed: true }) });
  await stuck.useFlashlight();
  assert.deepEqual(stuck.events, ['compare', 'start']);
});

test('a held comparison result has no alternative to choose', async () => {
  const d = compared({ live: { ...LIVE, alternative: SURFACE.alternative } });
  await d.useFlashlight();
  assert.deepEqual(d.judged.at(-1).colour, COMPARED.colour);
  assert.equal(d.judged.at(-1).alternative, null);
  assert.equal(d.corrected.style.backgroundColor, 'rgb(40 150 60)');
});
