import { test } from 'node:test';
import assert from 'node:assert/strict';

import { judgeConfidence, shiftedNames, createHintHold, looksLikeTintedWhite } from '../site/js/confidence.js';
import { createPipeline } from '../site/js/pipeline.js';
import { classifyColour } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb, srgbToLinear } from '../site/js/color.js';

// Synthetic frames only (made-up pixels, seeded noise). Not evidence about real phones.
const LIMITS = CONFIG.confidence;
const LEVEL = 1;
const RED = [0.6, 0.02, 0.02]; // linear; sRGB about (203, 39, 39)

// Varied scene (linear light), symmetric over channels so its light is neutral.
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());

/** RGBA bytes: pixel i gets colourAt(i) (linear) times `gain`, plus sRGB noise `sigma`. */
function pixels(count, colourAt, rand, sigma, gain = 1) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const lin = colourAt(i);
    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = Math.round(linearToSrgb(lin[c] * gain) + gauss(rand) * sigma);
    }
    data[i * 4 + 3] = 255;
  }
  return data;
}

/**
 * Feed a window of synthetic frames through the pipeline.
 * region(i) = linear colour of box pixel i; view(i) = of whole-frame pixel i;
 * flicker = per-frame brightness change, alternating +flicker and -flicker.
 */
function measure({ region = () => RED, view = (i) => VARIED[i % VARIED.length], sigma = 1, flicker = 0, seed = 1, calibration = null }) {
  const rand = rng(seed);
  const pipeline = createPipeline(CONFIG);
  if (calibration) pipeline.setCalibration(calibration);
  for (let f = 0; f < CONFIG.frames.window; f++) {
    const gain = 1 + (f % 2 ? flicker : -flicker);
    pipeline.addFrame(pixels(16 * 16, region, rand, sigma, gain), pixels(64 * 64, view, rand, sigma, gain));
  }
  return pipeline.reading();
}

const classify = (reading) => classifyColour(reading.colour, LEVEL, { noise: reading.noise });
const judge = (reading, classification = classify(reading)) =>
  judgeConfidence(reading, classification, { level: LEVEL });

/** The figure the 'unsteady' check uses, for the report. */
function relativeNoise(reading) {
  const top = Math.max(LIMITS.noiseBrightnessFloor, ...['r', 'g', 'b'].map((k) => srgbToLinear(reading.colour[k])));
  return Math.max(...reading.noise) / top;
}

const clean = measure({});

test('a steady, well-exposed, clear-cut colour is sure', (t) => {
  const result = judge(clean);
  t.diagnostic(`clean: name ${classify(clean).name}, relative noise ${relativeNoise(clean).toExponential(2)}, ratios ${JSON.stringify(result.ratios)}`);
  assert.equal(classify(clean).name, 'Red');
  assert.ok(clean.stats.illuminantReliability > 0.9, 'varied view: light estimate trusted');
  assert.equal(result.reason, null);
  assert.equal(result.sure, true);
  assert.ok(result.score > 0.5 && result.score <= 1);
});

test('sensor noise alone averages away over the box and stays sure', (t) => {
  const reading = measure({ sigma: 5, seed: 2 });
  t.diagnostic(`pixel noise sigma 5 sRGB: relative noise ${relativeNoise(reading).toExponential(2)}`);
  assert.equal(judge(reading).reason, null);
});

test('high frame-to-frame noise is unsure: unsteady', (t) => {
  const reading = measure({ sigma: 5, flicker: 0.1, seed: 3 });
  const result = judge(reading);
  t.diagnostic(`flicker ±10% plus sigma 5: relative noise ${relativeNoise(reading).toExponential(2)}`);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'unsteady');
  assert.ok(result.score <= 0.5);
});

test('heavy clipping is unsure: glare', () => {
  // Blown-out glare over 60% of the box; the rest is the red surface.
  const reading = measure({ region: (i) => (i % 5 < 3 ? [1, 1, 1] : RED), seed: 4 });
  assert.ok(reading.stats.clippedFraction > 0.5);
  const result = judge(reading);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'glare');
});

test('a very dark box is unsure: dark', () => {
  const reading = measure({ region: () => [0.01, 0.01, 0.01], seed: 5 });
  const result = judge(reading);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'dark');
});

test('many rejected pixels (a box over two colours) is unsure: mixed', () => {
  const reading = measure({ region: (i) => (i % 5 < 2 ? [0.02, 0.05, 0.6] : RED), seed: 6 });
  assert.ok(reading.stats.rejectedFraction > LIMITS.rejectLimit);
  assert.equal(reading.stats.clippedFraction, 0);
  const result = judge(reading);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'mixed');
});

/** Bisect between two colours (sRGB objects) whose test(c) differs; returns the colour at the change. */
function boundary(a, b, test) {
  const at = (t) => ({ r: a.r + t * (b.r - a.r), g: a.g + t * (b.g - a.g), b: a.b + t * (b.b - a.b) });
  const start = test(at(0));
  assert.notEqual(test(at(1)), start, 'the ends must differ');
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (test(at(mid)) === start) lo = mid;
    else hi = mid;
  }
  return at(hi);
}

test('a near-tie between two names is unsure: close', () => {
  const tie = boundary({ r: 255, g: 215, b: 0 }, { r: 255, g: 165, b: 0 }, (c) => classifyColour(c, LEVEL).name);
  const reading = { ...clean, colour: tie };
  const classification = classify(reading);
  assert.ok(classification.margin < LIMITS.closeMargin, `margin ${classification.margin}`);
  const result = judge(reading, classification);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'close');
});

test('a colour right at the grey/colour cut-off is unsure: close', () => {
  const edge = boundary({ r: 140, g: 140, b: 140 }, { r: 100, g: 140, b: 190 }, (c) => classifyColour(c, LEVEL).neutral);
  const reading = { ...clean, colour: edge };
  const classification = classify(reading);
  assert.ok(classification.cutoffMargin < LIMITS.cutoffMargin, `cut-off margin ${classification.cutoffMargin}`);
  const result = judge(reading, classification);
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'close');
});

test('cutoffMargin: Infinity for exact greys, large for strong colours, small at the cut-off', () => {
  assert.equal(classifyColour({ r: 128, g: 128, b: 128 }).cutoffMargin, Infinity);
  assert.ok(classifyColour({ r: 255, g: 0, b: 0 }).cutoffMargin > 0.5);
  assert.ok(classifyColour({ r: 128, g: 128, b: 140 }).cutoffMargin > 0);
});

test('a strong one-colour view with an untrusted light estimate stays sure', () => {
  const reading = measure({ view: () => RED, seed: 7 });
  assert.ok(reading.stats.illuminantReliability < LIMITS.lightTrusted, 'one colour fills the view');
  assert.equal(classify(reading).name, 'Red');
  const result = judge(reading);
  assert.equal(result.reason, null);
  assert.equal(result.sure, true);
});

test('a borderline colour whose name flips under the light shift is unsure only when the light is untrusted', (t) => {
  // Look for a colour between two references of different names that is not a
  // near-tie or near the cut-off, yet changes name under the configured shift.
  const refs = PALETTE[LEVEL].flatMap(({ name, refs: points }) => points.map((p) => ({ name, ...p })));
  let found = null;
  search: for (const a of refs) {
    for (const b of refs) {
      if (a.name === b.name) continue;
      for (let s = 0.025; s < 1; s += 0.025) {
        const colour = { r: a.r + s * (b.r - a.r), g: a.g + s * (b.g - a.g), b: a.b + s * (b.b - a.b) };
        const c = classifyColour(colour, LEVEL, { noise: clean.noise });
        if (c.margin <= LIMITS.closeMargin || c.cutoffMargin <= LIMITS.cutoffMargin) continue;
        // Pale, weakly tinted colours are taken by the earlier 'plain' check.
        if (looksLikeTintedWhite(colour, c.name, LEVEL, clean.noise, LIMITS)) continue;
        const names = shiftedNames(colour, LEVEL, clean.noise, LIMITS.lightShift);
        if (names.some((n) => n !== c.name)) {
          found = { colour, classification: c, names };
          break search;
        }
      }
    }
  }
  assert.ok(found, 'some colour between references flips under the light shift');
  const { colour, classification, names } = found;
  t.diagnostic(`borderline ${JSON.stringify(colour)} is ${classification.name}, warm/cool ${names.join('/')}, margin ${classification.margin.toFixed(3)}`);

  const untrusted = { ...clean, colour, stats: { ...clean.stats, illuminantReliability: 0 } };
  const result = judgeConfidence(untrusted, classification, { level: LEVEL });
  assert.equal(result.sure, false);
  assert.equal(result.reason, 'light');

  const trusted = { ...clean, colour, stats: { ...clean.stats, illuminantReliability: 1 } };
  assert.equal(judgeConfidence(trusted, classification, { level: LEVEL }).reason, null);
});

// ---- one pale surface filling the view ('plain') ---------------------------------
// Linear scenes as in pm/recipes/accuracy-report.mjs: a surface times a light.
const WHITE = 0.8;
const lit = (surface, light) => surface.map((s, i) => s * light[i]);
const CASTS = {
  warm: [1.2, 1, 0.75],
  cool: [0.75, 1, 1.2],
  greenish: [0.75, 0.95, 0.7],
};
const PINK_PIXELS = [0.7, 0.45, 0.5]; // white under pink light, or a pale pink surface

/** The whole view (box and surroundings) is one surface. */
const filled = (linear, options = {}) => measure({ region: () => linear, view: () => linear, ...options });

function describe(label, reading) {
  const c = classify(reading);
  const result = judge(reading, c);
  return { c, result, text: `${label}: ${JSON.stringify(reading.colour)} is ${c.name}, reliability ${reading.stats.illuminantReliability.toFixed(2)}, reason ${result.reason}` };
}

test('one pale surface whose tint could be the light is unsure: plain', (t) => {
  const cases = [
    ['white under warm light', filled(lit([WHITE, WHITE, WHITE], CASTS.warm), { seed: 11 })],
    ['white under pink light', filled(PINK_PIXELS, { seed: 12 })],
    ['pale pink under neutral light', filled(PINK_PIXELS, { seed: 13 })],
  ];
  for (const [label, reading] of cases) {
    const { c, result, text } = describe(label, reading);
    t.diagnostic(text);
    assert.ok(reading.stats.illuminantReliability < LIMITS.lightTrusted, `${label}: one surface fills the view`);
    assert.notEqual(c.name, 'White', label);
    assert.equal(result.reason, 'plain', label);
    assert.equal(result.sure, false, label);
  }
});

test('white under cool or greenish light is named White or judged plain', (t) => {
  for (const cast of ['cool', 'greenish']) {
    const { c, result, text } = describe(`white under ${cast} light`, filled(lit([WHITE, WHITE, WHITE], CASTS[cast]), { seed: 14 }));
    t.diagnostic(text);
    assert.ok(c.name === 'White' || result.reason === 'plain', text);
  }
});

test('plain does not fire for neutral, strong, dark, varied or calibrated readings', (t) => {
  const cases = [
    ['white under neutral light', filled([WHITE, WHITE, WHITE], { seed: 21 })],
    ['grey under neutral light', filled([0.2, 0.2, 0.2], { seed: 22 })],
    ['strong red', filled(RED, { seed: 23 })],
    ['strong blue', filled([0.02, 0.05, 0.6], { seed: 24 })],
    ['dark navy', filled([0.01, 0.015, 0.08], { seed: 25 })],
    ['pale pink in a varied view', measure({ region: () => PINK_PIXELS, seed: 26 })],
    ['calibrated pale pink', filled(PINK_PIXELS, { seed: 27, calibration: [1, 1, 1] })],
  ];
  for (const [label, reading] of cases) {
    const { result, text } = describe(label, reading);
    t.diagnostic(text);
    assert.equal(result.ratios.plain, 0, label);
    assert.notEqual(result.reason, 'plain', label);
  }
  assert.equal(cases[5][1].stats.illuminantReliability >= LIMITS.lightTrusted, true, 'varied view: light trusted');
  assert.equal(cases[6][1].stats.calibrated, true, 'calibrated reading');
});

// ---- the two light estimates disagree ('surface') ----------------------------------
// Reference points of the palette, so their level-1 names are certain.
const LIGHT_PINK = { r: 255, g: 182, b: 193 };
const PALE_PURPLE = { r: 209, g: 196, b: 233 };
/** `clean` (steady, trusted light) showing `colour`, with `other` as the alternative. */
const withAlternative = (colour, other, stats = clean.stats) => ({
  ...clean, colour, stats, alternative: { colour: other, noise: clean.noise, gains: [1, 1, 1] },
});

test('two light estimates naming differently is unsure: surface', () => {
  assert.equal(classifyColour(LIGHT_PINK, LEVEL).name, 'Pink');
  assert.equal(classifyColour(PALE_PURPLE, LEVEL).name, 'Purple');
  for (const [shown, other] of [[LIGHT_PINK, PALE_PURPLE], [PALE_PURPLE, LIGHT_PINK]]) {
    const result = judge(withAlternative(shown, other));
    assert.equal(result.ratios.surface, 1);
    assert.equal(result.reason, 'surface');
    assert.equal(result.sure, false);
    assert.ok(result.score <= 0.5);
  }
  assert.ok(CONFIG.hint.texts.surface.includes('Calibrate'), 'the hint points to calibrating');
});

test('surface never fires when calibrated, when both name alike, or without an alternative', () => {
  const calibrated = judge(withAlternative(LIGHT_PINK, PALE_PURPLE, { ...clean.stats, calibrated: true }));
  assert.equal(calibrated.ratios.surface, 0);
  assert.notEqual(calibrated.reason, 'surface');
  const alike = judge(withAlternative(LIGHT_PINK, { r: 255, g: 192, b: 203 }));
  assert.equal(alike.ratios.surface, 0);
  assert.equal(judge(clean).ratios.surface, 0);
  assert.equal(clean.alternative, null, 'a strongly coloured box gets no surroundings-only estimate');
  assert.equal(judge({ ...clean, alternative: undefined }).ratios.surface, 0);
});

test('surface comes after unsteady and before plain', () => {
  // Frame-to-frame noise of 0.05 (linear) on a colour whose brightest channel is 1.
  const shaky = { ...withAlternative(LIGHT_PINK, PALE_PURPLE), noise: [0.05, 0.05, 0.05] };
  const both = judge(shaky);
  assert.ok(both.ratios.unsteady >= 1);
  assert.equal(both.ratios.surface, 1);
  assert.equal(both.reason, 'unsteady');
  // A pale, weakly tinted colour with untrusted light is also 'plain'; surface wins.
  const untrusted = { ...clean.stats, illuminantReliability: 0 };
  const plainToo = judge(withAlternative(LIGHT_PINK, PALE_PURPLE, untrusted));
  assert.equal(plainToo.ratios.plain, 1);
  assert.equal(plainToo.reason, 'surface');
});

test('a pale pink box covering 0.3 of a varied view gets an alternative from the pipeline', () => {
  const reading = measure({ region: () => PINK_PIXELS, view: (i) => (i % 10 < 3 ? PINK_PIXELS : VARIED[i % VARIED.length]), seed: 31 });
  assert.ok(reading.alternative, 'surroundings-only estimate offered');
  const calibrated = measure({
    region: () => PINK_PIXELS, view: (i) => (i % 10 < 3 ? PINK_PIXELS : VARIED[i % VARIED.length]), seed: 31, calibration: [1, 1, 1],
  });
  assert.equal(calibrated.alternative, null, 'none when calibrated');
  assert.equal(judge(calibrated).ratios.surface, 0);
});

// ---- a light grey that may be a white in dim coloured light ('dim') ---------------
/** sRGB colour of a linear grey. */
const greyOf = (v) => ({ r: linearToSrgb(v), g: linearToSrgb(v), b: linearToSrgb(v) });
const STRONG_WARM = [0.8, 1, 1.35]; // removes a warm cast
const STRONG_COOL = [1.35, 1, 0.8]; // removes a cool cast
/** `clean` (steady, trusted light) showing `colour` with the given applied gains. */
const shownWith = (colour, gains, extra = {}) => ({
  ...clean, colour, alternative: null, stats: { ...clean.stats, gains, ...extra },
});

test('the dim test colours are what they claim', () => {
  assert.equal(classify({ colour: greyOf(0.2), noise: clean.noise }).name, 'Grey');
  assert.equal(classify({ colour: greyOf(0.5), noise: clean.noise }).name, 'Grey');
  assert.equal(classify({ colour: greyOf(0.95), noise: clean.noise }).name, 'White');
  assert.equal(classify({ colour: LIGHT_PINK, noise: clean.noise }).neutral, false);
  assert.ok(clean.stats.gains.every((k) => Math.abs(k - 1) < 0.1), `clean gains ${clean.stats.gains}`);
});

test('dim fires for a light grey, calibrated or not, once a strong cast was removed', () => {
  for (const calibrated of [true, false]) {
    for (const gains of [STRONG_WARM, STRONG_COOL]) {
      const result = judge(shownWith(greyOf(0.5), gains, { calibrated }));
      assert.equal(result.ratios.dim, 1, `calibrated ${calibrated}, gains ${gains}`);
      assert.equal(result.reason, 'dim', `calibrated ${calibrated}, gains ${gains}`);
      assert.equal(result.sure, false);
    }
  }
});

test('dim fires through the pipeline: white under dim pink light, calibrated on a grey card', (t) => {
  // The calibration a grey card (linear 0.5) under the same light gives: luminance / channel.
  const card = PINK_PIXELS.map((c) => c * 0.5);
  const y = 0.2126 * card[0] + 0.7152 * card[1] + 0.0722 * card[2];
  const gains = card.map((c) => y / c);
  const reading = filled(PINK_PIXELS, { seed: 41, calibration: gains });
  const { c, result, text } = describe('calibrated white under dim pink light', reading);
  t.diagnostic(text);
  assert.equal(reading.stats.calibrated, true);
  assert.equal(c.name, 'Grey');
  assert.equal(result.reason, 'dim');
});

test('dim does not fire for a mid grey, gains near 1, White, a colour, missing gains or a held comparison', () => {
  const cases = [
    ['mid grey, strong warm correction', shownWith(greyOf(0.2), STRONG_WARM)],
    ['mid grey, strong cool correction', shownWith(greyOf(0.2), STRONG_COOL, { calibrated: true })],
    ['light grey, gains near 1', shownWith(greyOf(0.5), [1.05, 1, 0.95])],
    ['light grey, gains near 1, calibrated', shownWith(greyOf(0.5), [0.95, 1, 1.08], { calibrated: true })],
    ['White, strong correction', shownWith(greyOf(0.95), STRONG_WARM, { calibrated: true })],
    ['a colour, strong correction', shownWith(LIGHT_PINK, STRONG_WARM, { calibrated: true })],
    ['light grey, no gains', shownWith(greyOf(0.5), undefined)],
    ['held comparison', shownWith(greyOf(0.5), STRONG_WARM, { calibrated: true, compared: true })],
  ];
  for (const [label, reading] of cases) {
    const result = judge(reading);
    assert.equal(result.ratios.dim, 0, label);
    assert.notEqual(result.reason, 'dim', label);
  }
});

test('dim also fires with an untrusted light estimate, before any light shift', () => {
  // A light grey with untrusted light and a strong cast (the key order is checked below).
  const grey = judge(shownWith(greyOf(0.5), STRONG_WARM, { illuminantReliability: 0 }));
  assert.equal(grey.ratios.dim, 1);
  assert.equal(grey.reason, 'dim');
});

test('every reason judgeConfidence can return has a short hint text', () => {
  const reasons = Object.keys(judge(clean).ratios);
  assert.deepEqual(reasons, ['dark', 'glare', 'mixed', 'unsteady', 'surface', 'plain', 'dim', 'light', 'close'], 'checked in this order');
  assert.deepEqual(reasons.sort(), ['close', 'dark', 'glare', 'dim', 'light', 'mixed', 'plain', 'surface', 'unsteady']);
  for (const reason of reasons) {
    const text = CONFIG.hint.texts[reason];
    assert.equal(typeof text, 'string', reason);
    assert.match(text, /^Not sure\. /, reason);
    // One short line at 360 px wide (about 40 characters at 16 px).
    assert.ok(text.length <= 40, `${reason}: "${text}" is too long`);
  }
  assert.ok(Number.isInteger(CONFIG.hint.hold) && CONFIG.hint.hold >= 2, 'hold needs at least two updates');
});

test('the hint holds against a single differing update and changes once the new state persists', () => {
  const hold = createHintHold(3);
  assert.equal(hold.update(null), null);
  // Unsure: shown only on the third update in a row.
  assert.equal(hold.update('dark'), null);
  assert.equal(hold.update('dark'), null);
  assert.equal(hold.update('dark'), 'dark');
  // One sure update, or a single different reason, changes nothing.
  assert.equal(hold.update(null), 'dark');
  assert.equal(hold.update('dark'), 'dark');
  assert.equal(hold.update('glare'), 'dark');
  // An interrupted run starts counting again.
  assert.equal(hold.update('glare'), 'dark');
  assert.equal(hold.update(null), 'dark');
  assert.equal(hold.update('glare'), 'dark');
  assert.equal(hold.update('glare'), 'dark');
  assert.equal(hold.update('glare'), 'glare');
  // Sure again once that lasts.
  assert.equal(hold.update(undefined), 'glare');
  assert.equal(hold.update(null), 'glare');
  assert.equal(hold.update(null), null);
  // Reset goes straight back to no hint.
  for (let i = 0; i < 3; i++) hold.update('close');
  hold.reset();
  assert.equal(hold.update('close'), null);
});

test('the default hold comes from CONFIG.hint.hold', () => {
  const hold = createHintHold();
  for (let i = 1; i < CONFIG.hint.hold; i++) assert.equal(hold.update('mixed'), null);
  assert.equal(hold.update('mixed'), 'mixed');
});

test('every threshold lives in CONFIG.confidence', () => {
  for (const key of ['darkLimit', 'clipLimit', 'rejectLimit', 'noiseLimit', 'noiseBrightnessFloor',
    'lightTrusted', 'lightShift', 'plainLightness', 'plainRatio', 'dimLightness', 'dimGainRatio', 'closeMargin', 'cutoffMargin']) {
    assert.equal(typeof LIMITS[key], 'number', key);
  }
  assert.deepEqual([...LIMITS.dimNames], ['Grey', 'Light grey']);
});
