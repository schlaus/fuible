import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sampleRegion, averageColour } from '../site/js/sample.js';
import { CONFIG } from '../site/js/config.js';

test('config: box fraction 0.2/sqrt(2) (half the area of 0.2), sample interval 100 ms', () => {
  assert.equal(CONFIG.boxFraction, 0.2 / Math.SQRT2);
  assert.equal(CONFIG.sampleIntervalMs, 100);
});

test('landscape 1280x720 samples a 144 square at 568, 288', () => {
  assert.deepEqual(sampleRegion(1280, 720, 0.2), { x: 568, y: 288, size: 144 });
});

test('portrait 720x1280 samples a 144 square at 288, 568', () => {
  assert.deepEqual(sampleRegion(720, 1280, 0.2), { x: 288, y: 568, size: 144 });
});

test('square 720x720 samples a 144 square at 288, 288', () => {
  assert.deepEqual(sampleRegion(720, 720, 0.2), { x: 288, y: 288, size: 144 });
});

test('odd sizes give a whole-pixel square inside the frame, centred within one pixel', () => {
  const sizes = [[1281, 721], [721, 1281], [641, 479], [333, 333], [3, 5], [1, 1], [17, 4]];
  for (const [w, h] of sizes) {
    const r = sampleRegion(w, h, 0.2);
    assert.ok(r, `${w}x${h} sampled`);
    for (const v of [r.x, r.y, r.size]) assert.ok(Number.isInteger(v), `${w}x${h} whole pixels`);
    assert.ok(r.size >= 1);
    assert.ok(r.x >= 0 && r.y >= 0, `${w}x${h} inside`);
    assert.ok(r.x + r.size <= w && r.y + r.size <= h, `${w}x${h} inside`);
    assert.ok(Math.abs(r.x + r.size / 2 - w / 2) <= 1, `${w}x${h} centred in x`);
    assert.ok(Math.abs(r.y + r.size / 2 - h / 2) <= 1, `${w}x${h} centred in y`);
    assert.ok(Math.abs(r.size - Math.min(w, h) * 0.2) <= 1, `${w}x${h} size`);
  }
});

test('a video with zero width or height is not sampled', () => {
  assert.equal(sampleRegion(0, 720, 0.2), null);
  assert.equal(sampleRegion(1280, 0, 0.2), null);
  assert.equal(sampleRegion(0, 0, 0.2), null);
  assert.equal(sampleRegion(undefined, undefined, 0.2), null);
});

function pixels(...rgbs) {
  const data = new Uint8ClampedArray(rgbs.length * 4);
  rgbs.forEach(([r, g, b], i) => data.set([r, g, b, 255], i * 4));
  return data;
}

function near(actual, expected, tolerance = 0.01) {
  for (const key of ['r', 'g', 'b']) {
    assert.ok(Math.abs(actual[key] - expected[key]) <= tolerance,
      `${key}: ${actual[key]} vs ${expected[key]}`);
  }
}

test('a uniform block averages to its own colour', () => {
  near(averageColour(pixels([10, 128, 250], [10, 128, 250], [10, 128, 250])), { r: 10, g: 128, b: 250 });
});

test('black and white average in linear light to about 188, not 128', () => {
  // Linear 0.5 -> sRGB 0.7354 -> 187.5
  near(averageColour(pixels([0, 0, 0], [255, 255, 255])), { r: 187.51, g: 187.51, b: 187.51 }, 0.05);
});

test('channels are averaged independently', () => {
  // Pure red + pure blue: red and blue at linear 0.5, green at 0.
  near(averageColour(pixels([255, 0, 0], [0, 0, 255])), { r: 187.51, g: 0, b: 187.51 }, 0.05);
});

test('alpha is ignored and empty data gives no colour', () => {
  const data = new Uint8ClampedArray([50, 60, 70, 0]);
  near(averageColour(data), { r: 50, g: 60, b: 70 });
  assert.equal(averageColour(new Uint8ClampedArray(0)), null);
});
