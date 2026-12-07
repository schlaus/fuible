import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sampleFrame, createFrameWindow } from '../site/js/measure.js';
import { CONFIG } from '../site/js/config.js';
import { srgbToLinear } from '../site/js/color.js';

// Synthetic regions only: 32x32 pixels of camera bytes with +-1 byte of noise.
const N = 32 * 32;

function rng(seed = 12345) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

const noisy = (v, rand) => Math.min(255, Math.max(0, Math.round(v + rand() * 3 - 1.5)));

/** Region of `bytes` with noise; `overrides(i, rand)` may return other bytes for pixel i. */
function region(bytes, { seed = 7, noise = true, overrides } = {}) {
  const rand = rng(seed);
  const data = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) {
    const px = (overrides && overrides(i, rand)) || bytes;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = noise ? noisy(px[c], rand) : px[c];
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** Plain linear mean of every pixel: what the old single-frame average did. */
function plainMean(data) {
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) sum[c] += srgbToLinear(data[i + c]);
  }
  return sum.map((s) => s / (data.length / 4));
}

const maxDiff = (a, b) => Math.max(...a.map((v, c) => Math.abs(v - b[c])));

const RED = [200, 40, 40];
const GREEN = [50, 160, 70];

// A square spot of `side` pixels in the top-left of the 32x32 region.
const spot = (side, bytes) => (i) => (i % 32 < side && Math.floor(i / 32) < side ? bytes : null);

test('clipped glare spot on a coloured patch does not shift the result', () => {
  const clean = sampleFrame(region(RED));
  const data = region(RED, { overrides: spot(10, [255, 255, 255]) }); // ~10% glare
  const glare = sampleFrame(data);
  assert.ok(maxDiff(plainMean(data), clean.linear) > 0.04, 'plain mean is pulled by glare');
  assert.ok(maxDiff(glare.linear, clean.linear) < 0.002, `shift ${maxDiff(glare.linear, clean.linear)}`);
  assert.ok(glare.clippedFraction > 0.09 && glare.clippedFraction < 0.11);
  assert.ok(glare.rejectedFraction >= glare.clippedFraction);
});

test('unclipped specular highlight on a coloured patch does not shift the result', () => {
  const clean = sampleFrame(region(RED));
  const data = region(RED, { overrides: spot(12, [250, 215, 210]) }); // ~14%, not clipped
  const glare = sampleFrame(data);
  assert.ok(maxDiff(plainMean(data), clean.linear) > 0.04);
  assert.ok(maxDiff(glare.linear, clean.linear) < 0.002, `shift ${maxDiff(glare.linear, clean.linear)}`);
  assert.equal(glare.clippedFraction, 0);
  assert.ok(glare.rejectedFraction > 0.13);
});

test('stray outlier pixels are rejected', () => {
  const clean = sampleFrame(region(GREEN));
  const data = region(GREEN, {
    seed: 11,
    overrides: (i, rand) =>
      rand() < 0.05 ? [Math.floor(rand() * 256), Math.floor(rand() * 256), Math.floor(rand() * 256)] : null,
  });
  const stray = sampleFrame(data);
  assert.ok(maxDiff(stray.linear, clean.linear) < 0.003, `shift ${maxDiff(stray.linear, clean.linear)}`);
  assert.ok(stray.rejectedFraction > 0.02 && stray.rejectedFraction < 0.1);
});

test('a clean patch keeps all its pixels', () => {
  const r = sampleFrame(region(GREEN));
  assert.equal(r.rejectedFraction, 0);
  assert.ok(r.spread > 0 && r.spread < 0.01);
});

test('a white object is not treated as glare', () => {
  const white = sampleFrame(region([245, 245, 245]));
  assert.equal(white.rejectedFraction, 0);
  assert.ok(Math.min(...white.linear) > 0.9);

  // Blown-out white paper: 80% at 255, the rest just below. Mostly clipped, so it is
  // the object and still measured as white, not thrown away as glare.
  const blown = sampleFrame(
    region([250, 250, 250], { noise: false, overrides: (i) => (i % 5 ? [255, 255, 255] : null) }),
  );
  assert.ok(Math.min(...blown.linear) > 0.95);
  assert.ok(blown.clippedFraction > 0.79);
  assert.ok(blown.rejectedFraction < 0.5);
});

test('an entirely clipped patch still gives a colour and reports it', () => {
  const white = sampleFrame(region([255, 255, 255], { noise: false }));
  assert.ok(white.linear.every((v) => Math.abs(v - 1) < 1e-9), `white ${white.linear}`);
  assert.equal(white.clippedFraction, 1);

  const brightRed = sampleFrame(region([255, 30, 30]));
  assert.equal(brightRed.clippedFraction, 1);
  assert.ok(brightRed.linear[0] > 0.9 && brightRed.linear[1] < 0.05 && brightRed.linear[2] < 0.05);
});

test('an entirely black patch still gives a colour and reports it', () => {
  const black = sampleFrame(region([0, 0, 0], { noise: false }));
  assert.deepEqual(black.linear, [0, 0, 0]);
  assert.equal(black.darkFraction, 1);

  const nearBlack = sampleFrame(region([4, 4, 6]));
  assert.ok(nearBlack.linear.every((v) => v >= 0 && v < 0.01));
  assert.equal(nearBlack.darkFraction, 1);
});

test('never rejects everything: a mixed scene keeps at least the minimum share', () => {
  const colours = [[230, 20, 20], [20, 20, 230], [20, 230, 20], [240, 240, 20]];
  const r = sampleFrame(region([0, 0, 0], { overrides: (i) => colours[i % 4] }));
  assert.ok(r.linear.every(Number.isFinite));
  assert.ok(1 - r.rejectedFraction >= CONFIG.measure.minKeptFraction);
});

test('an empty region gives no colour', () => {
  assert.equal(sampleFrame(new Uint8ClampedArray(0)).linear, null);
});

// --- Rolling window ---

const fake = (v, extra = {}) => ({
  linear: [v, v / 2, v / 4],
  spread: 0.01,
  rejectedFraction: 0.1,
  clippedFraction: 0,
  darkFraction: 0,
  ...extra,
});

test('window is ready only after the minimum number of frames', () => {
  const w = createFrameWindow();
  for (let k = 1; k < CONFIG.frames.min; k++) {
    w.push(fake(0.3));
    assert.equal(w.ready(), false);
    assert.equal(w.result(), null);
  }
  w.push(fake(0.3));
  assert.equal(w.ready(), true);
  assert.equal(w.result().frames, CONFIG.frames.min);
});

test('window keeps at most the configured number of frames, dropping the oldest', () => {
  const w = createFrameWindow();
  for (let k = 0; k < 8; k++) w.push(fake(0.9));
  for (let k = 0; k < CONFIG.frames.window; k++) w.push(fake(0.3));
  const r = w.result();
  assert.equal(r.frames, CONFIG.frames.window);
  assert.deepEqual(r.linear, [0.3, 0.15, 0.075]);
});

test('reset empties the window', () => {
  const w = createFrameWindow();
  for (let k = 0; k < CONFIG.frames.window; k++) w.push(fake(0.3));
  w.reset();
  assert.equal(w.ready(), false);
  assert.equal(w.result(), null);
  for (let k = 1; k < CONFIG.frames.min; k++) w.push(fake(0.3));
  assert.equal(w.ready(), false);
});

test('frames without a colour are ignored', () => {
  const w = createFrameWindow({ window: 3, min: 1 });
  w.push({ linear: null });
  w.push(null);
  assert.equal(w.ready(), false);
});

test('identical frames give zero noise', () => {
  const w = createFrameWindow();
  const data = region(RED);
  for (let k = 0; k < CONFIG.frames.window; k++) w.push(sampleFrame(data));
  const r = w.result();
  assert.deepEqual(r.noise, [0, 0, 0]);
  assert.deepEqual(r.linear, sampleFrame(data).linear);
});

test('one bad frame is rejected and noise reflects frame-to-frame variation', () => {
  const good = [];
  for (let k = 0; k < CONFIG.frames.window - 1; k++) good.push(sampleFrame(region(RED, { seed: 100 + k })));
  const goodMean = [0, 1, 2].map((c) => good.reduce((s, f) => s + f.linear[c], 0) / good.length);

  const w = createFrameWindow();
  good.slice(0, 9).forEach((f) => w.push(f));
  w.push(sampleFrame(region([20, 60, 230]))); // a frame of something else entirely
  good.slice(9).forEach((f) => w.push(f));

  const r = w.result();
  assert.equal(r.frames, CONFIG.frames.window);
  assert.ok(maxDiff(r.linear, goodMean) < 0.001, `shift ${maxDiff(r.linear, goodMean)}`);
  assert.ok(r.noise.every((v) => v > 0 && v < 0.002), `noise ${r.noise}`);
});
