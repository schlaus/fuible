import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createPipeline, chooseReading } from '../site/js/pipeline.js';
import { sampleFrame, createFrameWindow } from '../site/js/measure.js';
import { estimateIlluminant, estimateSurroundings } from '../site/js/illuminant.js';
import { nameColour } from '../site/js/naming.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb } from '../site/js/color.js';

// Synthetic frames only, without pixel noise.
const { window: WINDOW, min: MIN } = CONFIG.frames;
const WARM = [1.2, 1, 0.75];
const COOL = [0.75, 1, 1.2];

// Varied scene (linear light), symmetric over channels so its average is neutral.
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];

/** RGBA pixels cycling through linear colours seen under a light `cast`. */
function pixels(colours, cast, count) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const lin = colours[i % colours.length];
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(linearToSrgb(lin[c] * cast[c]));
    data[i * 4 + 3] = 255;
  }
  return data;
}

const scene = (cast) => pixels(VARIED, cast, 64 * 64);
const patch = (cast, level = 0.2) => pixels([[level, level, level]], cast, 16 * 16);

function feed(pipeline, count, region, full) {
  for (let i = 0; i < count; i++) pipeline.addFrame(region, full);
  return pipeline;
}

const spreadOf = ({ r, g, b }) => Math.max(r, g, b) - Math.min(r, g, b);

test('no reading before the minimum number of frames', () => {
  const pipeline = createPipeline(CONFIG);
  assert.equal(pipeline.reading(), null);
  feed(pipeline, MIN - 1, patch(WARM), scene(WARM));
  assert.equal(pipeline.reading(), null);
  pipeline.addFrame(new Uint8ClampedArray(0), scene(WARM)); // empty region: ignored
  assert.equal(pipeline.reading(), null);
  pipeline.addFrame(patch(WARM), scene(WARM));
  assert.equal(pipeline.reading().stats.frames, MIN);
});

test('observed colour is uncorrected, the other colour is light-corrected', () => {
  const region = patch(WARM);
  const reading = feed(createPipeline(CONFIG), WINDOW, region, scene(WARM)).reading();
  const camera = { r: region[0], g: region[1], b: region[2] };
  for (const key of ['r', 'g', 'b']) {
    assert.ok(Math.abs(reading.observed[key] - camera[key]) < 0.01, `observed ${key}`);
  }
  assert.ok(spreadOf(reading.observed) > 20, 'warm cast stays in observed');
  assert.ok(spreadOf(reading.colour) < 5, `corrected spread ${spreadOf(reading.colour)}`);
  assert.ok(reading.stats.illuminantReliability > 0.9);
  assert.ok(reading.stats.gains[0] < 1 && reading.stats.gains[2] > 1);
});

test('noise is scaled by the same gains as the colour', () => {
  const pipeline = createPipeline(CONFIG);
  const plain = createFrameWindow();
  for (let i = 0; i < WINDOW; i++) {
    const region = patch(WARM, 0.18 + (i % 5) * 0.01);
    pipeline.addFrame(region, scene(WARM));
    plain.push(sampleFrame(region));
  }
  const { noise, stats } = pipeline.reading();
  const raw = plain.result().noise;
  for (let c = 0; c < 3; c++) {
    assert.ok(raw[c] > 0);
    assert.ok(Math.abs(noise[c] - raw[c] * stats.gains[c]) < 1e-12, `channel ${c}`);
  }
  // The check above means something only if the gains are not simply 1.
  assert.ok(stats.gains[0] < 0.95 && stats.gains[2] > 1.05);
});

test('one odd frame does not change the light correction', () => {
  const region = patch(WARM);
  const steady = feed(createPipeline(CONFIG), WINDOW, region, scene(WARM)).reading();
  const oneColour = pixels([[0.05, 0.1, 0.6]], [1, 1, 1], 64 * 64);
  for (const odd of [scene(COOL), oneColour]) {
    const pipeline = feed(createPipeline(CONFIG), WINDOW - 1, region, scene(WARM));
    pipeline.addFrame(region, odd);
    assert.deepEqual(pipeline.reading(), steady);
  }
});

test('old light estimates leave the window with their frames', () => {
  const pipeline = feed(createPipeline(CONFIG), WINDOW, patch(COOL), scene(COOL));
  feed(pipeline, WINDOW, patch(WARM), scene(WARM));
  const fresh = feed(createPipeline(CONFIG), WINDOW, patch(WARM), scene(WARM));
  assert.deepEqual(pipeline.reading(), fresh.reading());
});

// ---- surroundings-only light estimate ---------------------------------------------

const PALE_PINK = [0.7, 0.45, 0.5];

/** RGBA pixels: a `share` of them `surface`, the rest cycling through `background`. */
function mixed(surface, share, background = VARIED, cast = [1, 1, 1], count = 64 * 64) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const isSurface = Math.floor((i + 1) * share) > Math.floor(i * share);
    const lin = isSurface ? surface : background[i % background.length];
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(linearToSrgb(lin[c] * cast[c]));
    data[i * 4 + 3] = 255;
  }
  return data;
}

const near = (a, b, tolerance) => a.every((x, i) => Math.abs(x - b[i]) <= tolerance);

test('surroundings-only: a pale surface no longer pulls the light towards its own tint', () => {
  const frame = mixed(PALE_PINK, 0.3);
  const all = estimateIlluminant(frame, CONFIG.illuminant);
  assert.equal(all.reliability, 1, 'the usual estimate is fully trusted here');
  assert.ok(all.illuminant[0] / all.illuminant[2] > 1.05, `usual estimate is pinkish: ${all.illuminant}`);
  const rest = estimateSurroundings(frame, PALE_PINK, CONFIG.illuminant);
  assert.ok(rest, 'offered');
  assert.ok(near(rest.illuminant, [1, 1, 1], 0.01), `surroundings only: ${rest.illuminant}`);
  assert.ok(Math.abs(rest.usedFraction - 0.7) < 0.01);
  // Under a warm light the surroundings give the light itself.
  const white = [0.8, 0.8, 0.8];
  const warm = estimateSurroundings(mixed(white, 0.3, VARIED, WARM), white.map((c, i) => c * WARM[i]), CONFIG.illuminant);
  assert.ok(warm && warm.illuminant[0] > 1.1 && warm.illuminant[2] < 0.85, `warm: ${warm?.illuminant}`);
});

test('surroundings-only: none when the surroundings are not varied or too few', () => {
  const blue = [[0.05, 0.1, 0.6]];
  assert.equal(estimateSurroundings(mixed(PALE_PINK, 0.3, blue), PALE_PINK, CONFIG.illuminant), null, 'one colour around it');
  const twoColours = [[0.05, 0.1, 0.6], [0.05, 0.1, 0.6], [0.6, 0.1, 0.05]];
  assert.equal(estimateSurroundings(mixed(PALE_PINK, 0.3, twoColours), PALE_PINK, CONFIG.illuminant), null, 'mostly one colour around it');
  assert.equal(estimateSurroundings(mixed(PALE_PINK, 0.9), PALE_PINK, CONFIG.illuminant), null, 'the surface fills most of the view');
  assert.equal(estimateSurroundings(mixed(PALE_PINK, 1), PALE_PINK, CONFIG.illuminant), null, 'the surface fills the view');
  // Mostly near-black surroundings are not varied either.
  const darkMostly = [[0.005, 0.005, 0.005], [0.005, 0.005, 0.005], [0.005, 0.005, 0.005], [0.7, 0.05, 0.05], [0.05, 0.05, 0.7]];
  assert.equal(estimateSurroundings(mixed(PALE_PINK, 0.3, darkMostly), PALE_PINK, CONFIG.illuminant), null, 'mostly dark around it');
});

test('surroundings-only: only for a weakly tinted box colour, not near-black or clipped', () => {
  const frame = mixed(PALE_PINK, 0.3);
  const o = CONFIG.illuminant;
  assert.equal(estimateSurroundings(frame, [0.6, 0.02, 0.02], o), null, 'strong red');
  assert.equal(o.surroundingsRatio, 2.2, 'the two boxes below sit either side of it');
  assert.equal(estimateSurroundings(frame, [0.67, 0.3, 0.3], o), null, 'just above surroundingsRatio');
  assert.ok(estimateSurroundings(frame, [0.65, 0.3, 0.3], o), 'just below surroundingsRatio');
  assert.equal(estimateSurroundings(frame, [0.01, 0.01, 0.015], o), null, 'near-black');
  assert.equal(estimateSurroundings(frame, [0.99, 0.9, 0.9], o), null, 'clipped');
  assert.equal(estimateSurroundings(frame, null, o), null, 'no box colour');
  assert.equal(typeof o.surroundingsRatio, 'number');
  assert.equal(typeof o.surroundingsDistance, 'number');
});

test('the pipeline offers the surroundings-only colour, applied with the usual reliability', () => {
  const region = pixels([PALE_PINK], [1, 1, 1], 16 * 16);
  const reading = feed(createPipeline(CONFIG), WINDOW, region, mixed(PALE_PINK, 0.3)).reading();
  assert.ok(reading.alternative, 'alternative offered');
  assert.ok(reading.stats.gains[0] < 0.95, `usual gains pull the pink away: ${reading.stats.gains}`);
  assert.ok(near(reading.alternative.gains, [1, 1, 1], 0.01), `surroundings-only gains: ${reading.alternative.gains}`);
  for (const key of ['r', 'g', 'b']) {
    assert.ok(Math.abs(reading.alternative.colour[key] - reading.observed[key]) < 2, `alternative ${key} near the camera colour`);
  }
  for (let c = 0; c < 3; c++) {
    assert.ok(Math.abs(reading.alternative.noise[c] - (reading.noise[c] / reading.stats.gains[c]) * reading.alternative.gains[c]) < 1e-12);
  }
  // With reliability 0 (from a one-colour light estimate) nothing is offered.
  const lowTrust = createPipeline({ illuminant: { dominanceLow: 0.1, dominanceHigh: 0.2 } });
  assert.equal(feed(lowTrust, WINDOW, region, mixed(PALE_PINK, 0.3)).reading().alternative, null);
});

test('the pipeline offers nothing when the surface fills the view, when calibrated, or for most frames without one', () => {
  const region = pixels([PALE_PINK], [1, 1, 1], 16 * 16);
  assert.equal(feed(createPipeline(CONFIG), WINDOW, region, mixed(PALE_PINK, 1)).reading().alternative, null);
  const calibrated = createPipeline(CONFIG);
  calibrated.setCalibration([1, 1, 1]);
  assert.equal(feed(calibrated, WINDOW, region, mixed(PALE_PINK, 0.3)).reading().alternative, null);
  const half = createPipeline(CONFIG);
  feed(half, WINDOW / 2, region, mixed(PALE_PINK, 0.3));
  feed(half, WINDOW / 2, region, mixed(PALE_PINK, 1));
  assert.equal(half.reading().alternative, null, 'exactly half the frames is not most');
  // A strongly coloured box gets none.
  const red = pixels([[0.6, 0.02, 0.02]], [1, 1, 1], 16 * 16);
  assert.equal(feed(createPipeline(CONFIG), WINDOW, red, scene([1, 1, 1])).reading().alternative, null);
});

test('chooseReading: the surroundings-only colour only when its name differs and is the camera colour\'s', () => {
  const region = pixels([PALE_PINK], [1, 1, 1], 16 * 16);
  const reading = feed(createPipeline(CONFIG), WINDOW, region, mixed(PALE_PINK, 0.3)).reading();
  const name = (c, noise) => nameColour(c, 1, { noise });
  const shown = chooseReading(reading, 1);
  if (name(reading.colour, reading.noise) !== name(reading.alternative.colour, reading.alternative.noise)) {
    assert.equal(shown.colour, reading.alternative.colour);
    assert.equal(shown.alternative.colour, reading.colour, 'the other colour stays as the alternative');
    assert.deepEqual(shown.stats.gains, reading.alternative.gains);
  } else {
    assert.equal(shown, reading);
  }
  // Without an alternative the reading is returned as it is.
  const plain = { observed: { r: 1, g: 2, b: 3 }, colour: { r: 1, g: 2, b: 3 }, alternative: null };
  assert.equal(chooseReading(plain, 1), plain);
  assert.equal(chooseReading(null, 1), null);
  // Made-up readings with palette reference points.
  const pink = { r: 255, g: 182, b: 193 };
  const purple = { r: 209, g: 196, b: 233 };
  const grey = { r: 128, g: 128, b: 128 };
  const made = (observed) => ({ observed, colour: purple, noise: [0, 0, 0], stats: { gains: [0.9, 1, 1.1] },
    alternative: { colour: pink, noise: [0, 0, 0], gains: [1, 1, 1] } });
  assert.equal(chooseReading(made(pink), 1).colour, pink, 'names differ, the camera says Pink: surroundings-only');
  assert.equal(chooseReading(made(grey), 1).colour, purple, 'the camera says Grey: the usual one stays');
  const same = { ...made(pink), colour: { r: 255, g: 192, b: 203 } };
  assert.equal(chooseReading(same, 1), same, 'both Pink: the usual one stays');
});

test('reset clears both colour and light estimates', () => {
  const pipeline = feed(createPipeline(CONFIG), WINDOW, patch(COOL, 0.5), scene(COOL));
  pipeline.reset();
  assert.equal(pipeline.reading(), null);
  feed(pipeline, MIN, patch(WARM), scene(WARM));
  const fresh = feed(createPipeline(CONFIG), MIN, patch(WARM), scene(WARM));
  assert.deepEqual(pipeline.reading(), fresh.reading());
});
