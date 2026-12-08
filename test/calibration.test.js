import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calibrationFrom } from '../site/js/calibration.js';
import { createPipeline } from '../site/js/pipeline.js';
import { judgeConfidence, shiftedNames, looksLikeTintedWhite, looksLikeDimWhite } from '../site/js/confidence.js';
import { classifyColour } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb, srgbToLinear, linearToOklab } from '../site/js/color.js';

// Synthetic frames only, without pixel noise. Not evidence about real phones.
const { window: WINDOW } = CONFIG.frames;
const WARM = [1.2, 1, 0.75];
const COOL = [0.75, 1, 1.2];
const GREY = [0.3, 0.3, 0.3]; // linear
const PATCH = [0.45, 0.2, 0.08]; // linear, an orange-brown
const RED = [0.6, 0.02, 0.02];
const LUMA = [0.2126, 0.7152, 0.0722];

// Varied scene (linear light), symmetric over channels so its average is neutral.
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];

/** RGBA pixels cycling through linear colours seen under a light `cast`, times `gain`. */
function pixels(colours, cast, count, gain = 1) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const lin = colours[i % colours.length];
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(linearToSrgb(lin[c] * cast[c] * gain));
    data[i * 4 + 3] = 255;
  }
  return data;
}

/**
 * Feed a window of frames. The box shows `colours`; the whole view shows the same
 * (one surface filling the view, so the light estimate is not trusted and gives
 * gains of 1) unless `view` is given. flicker alternates brightness +/-.
 */
function feed(pipeline, colours, cast, { view, flicker = 0 } = {}) {
  for (let f = 0; f < WINDOW; f++) {
    const gain = 1 + (f % 2 ? flicker : -flicker);
    pipeline.addFrame(pixels(colours, cast, 16 * 16, gain), pixels(view ?? colours, cast, 64 * 64, gain));
  }
  return pipeline;
}

const toLinear = ({ r, g, b }) => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
const luminance = (lin) => LUMA[0] * lin[0] + LUMA[1] * lin[1] + LUMA[2] * lin[2];
const spreadOf = ({ r, g, b }) => Math.max(r, g, b) - Math.min(r, g, b);
function oklabDistance(linA, linB) {
  const a = linearToOklab(linA);
  const b = linearToOklab(linB);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}
const round = (x) => Math.round(x * 1000) / 1000;

for (const [label, cast] of [['warm', WARM], ['cool', COOL]]) {
  test(`a grey reference under a ${label} tint: neutral after calibration, and a tinted patch comes back`, (t) => {
    const pipeline = feed(createPipeline(CONFIG), [GREY], cast);
    const before = pipeline.reading();
    assert.ok(before.stats.illuminantReliability < 0.1, 'one surface fills the view: no automatic correction');
    assert.ok(spreadOf(before.colour) > 20, 'the tint is visible before calibration');

    const result = calibrationFrom(before);
    assert.equal(result.ok, true, `refused: ${result.reason}`);
    assert.equal(result.reason, null);

    pipeline.setCalibration(result.gains);
    const after = pipeline.reading();
    assert.equal(after.stats.calibrated, true);
    assert.deepEqual(after.stats.gains, result.gains);
    assert.ok(spreadOf(after.colour) < 0.5, `reference spread ${spreadOf(after.colour)}`);
    // Only the cast is removed: the luminance of the reference is unchanged.
    assert.ok(Math.abs(luminance(toLinear(after.colour)) - luminance(toLinear(before.observed))) < 1e-6);

    // A coloured patch under the same tint, also filling the view.
    pipeline.reset();
    const calibrated = feed(pipeline, [PATCH], cast).reading();
    const plain = feed(createPipeline(CONFIG), [PATCH], cast).reading();
    assert.equal(plain.stats.calibrated, false);
    const withCal = oklabDistance(toLinear(calibrated.colour), PATCH);
    const without = oklabDistance(toLinear(plain.colour), PATCH);
    t.diagnostic(`${label}: gains ${result.gains.map(round)}; patch OKLab distance to untinted ${round(without)} uncalibrated, ${round(withCal)} calibrated`);
    assert.ok(withCal < 0.012, `calibrated distance ${withCal}`);
    assert.ok(without > 0.02, `uncalibrated distance ${without}`);
  });
}

test('unusable references are refused, each with its reason', (t) => {
  const cases = [
    ['clipped', 'blown-out white', feed(createPipeline(CONFIG), [[1, 1, 1]], WARM)],
    ['clipped', 'just under the clip level', feed(createPipeline(CONFIG), [[0.97, 0.97, 0.97]], [1, 1, 1])],
    ['dark', 'near-black', feed(createPipeline(CONFIG), [[0.01, 0.01, 0.01]], [1, 1, 1])],
    ['dark', 'very dark grey', feed(createPipeline(CONFIG), [[0.03, 0.03, 0.03]], [1, 1, 1])],
    ['mixed', 'box over grey and red', feed(createPipeline(CONFIG), [RED, RED, GREY, GREY, GREY], [1, 1, 1])],
    ['unsteady', 'flicker of +/-10%', feed(createPipeline(CONFIG), [GREY], [1, 1, 1], { flicker: 0.1 })],
    ['not neutral', 'a red object', feed(createPipeline(CONFIG), [RED], [1, 1, 1])],
  ];
  for (const [reason, what, pipeline] of cases) {
    const result = calibrationFrom(pipeline.reading());
    t.diagnostic(`${what}: ${result.reason}`);
    assert.equal(result.ok, false, what);
    assert.equal(result.gains, null, what);
    assert.equal(result.reason, reason, what);
  }
  assert.equal(calibrationFrom(null).reason, 'no reading');
});

test('clearing the calibration restores the light estimate', () => {
  const reference = calibrationFrom(feed(createPipeline(CONFIG), [GREY], COOL).reading());
  assert.equal(reference.ok, true);

  const pipeline = feed(createPipeline(CONFIG), [PATCH], WARM, { view: VARIED });
  const fresh = feed(createPipeline(CONFIG), [PATCH], WARM, { view: VARIED }).reading();
  assert.equal(fresh.stats.calibrated, false);

  pipeline.setCalibration(reference.gains);
  assert.notDeepEqual(pipeline.reading().colour, fresh.colour);
  pipeline.setCalibration(null);
  assert.deepEqual(pipeline.reading(), fresh);
});

test('reset keeps the calibration; bad gains are refused', () => {
  const pipeline = createPipeline(CONFIG);
  pipeline.setCalibration([0.9, 1, 1.3]);
  feed(pipeline, [GREY], WARM);
  pipeline.reset();
  assert.equal(pipeline.reading(), null);
  feed(pipeline, [GREY], WARM);
  assert.equal(pipeline.reading().stats.calibrated, true);
  assert.deepEqual(pipeline.reading().stats.gains, [0.9, 1, 1.3]);

  for (const bad of [[1, 1], [1, 0, 1], [1, Number.NaN, 1], 'gains', [1, -1, 1]]) {
    assert.throws(() => pipeline.setCalibration(bad), TypeError, JSON.stringify(bad));
  }
  assert.deepEqual(pipeline.reading().stats.gains, [0.9, 1, 1.3], 'a refused call changes nothing');
});

test('a calibrated reading is not judged unsure for light', () => {
  const pipeline = feed(createPipeline(CONFIG), [GREY], WARM);
  pipeline.setCalibration(calibrationFrom(pipeline.reading()).gains);
  pipeline.reset();
  const reading = feed(pipeline, [PATCH], WARM).reading();
  assert.ok(reading.stats.illuminantReliability < CONFIG.confidence.lightTrusted);

  // A colour that is not a near-tie, yet changes name under the light shift.
  const LEVEL = 1;
  const limits = CONFIG.confidence;
  const refs = PALETTE[LEVEL].flatMap(({ name, refs: points }) => points.map((p) => ({ name, ...p })));
  let found = null;
  search: for (const a of refs) {
    for (const b of refs) {
      if (a.name === b.name) continue;
      for (let s = 0.025; s < 1; s += 0.025) {
        const colour = { r: a.r + s * (b.r - a.r), g: a.g + s * (b.g - a.g), b: a.b + s * (b.b - a.b) };
        const c = classifyColour(colour, LEVEL, { noise: reading.noise });
        if (c.margin <= limits.closeMargin || c.cutoffMargin <= limits.cutoffMargin) continue;
        // Pale, weakly tinted colours are taken by the earlier 'plain' check.
        if (looksLikeTintedWhite(colour, c.name, LEVEL, reading.noise, limits)) continue;
        // Light greys after a strong cast is removed are taken by the earlier 'dim' check.
        if (c.neutral && looksLikeDimWhite(colour, c.name, reading.stats.gains, limits)) continue;
        if (shiftedNames(colour, LEVEL, reading.noise, limits.lightShift).some((n) => n !== c.name)) {
          found = { colour, classification: c };
          break search;
        }
      }
    }
  }
  assert.ok(found, 'some colour flips under the light shift');

  const calibrated = { ...reading, colour: found.colour };
  assert.equal(judgeConfidence(calibrated, found.classification, { level: LEVEL }).reason, null);
  const uncalibrated = { ...calibrated, stats: { ...reading.stats, calibrated: false } };
  assert.equal(judgeConfidence(uncalibrated, found.classification, { level: LEVEL }).reason, 'light');
});

test('every calibration limit lives in CONFIG.calibration', () => {
  for (const key of ['clipLimit', 'maxLevel', 'minLevel', 'darkLimit', 'rejectLimit', 'noiseLimit', 'minGain', 'maxGain']) {
    assert.equal(typeof CONFIG.calibration[key], 'number', key);
  }
});
