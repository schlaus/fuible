import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createPipeline } from '../site/js/pipeline.js';
import { sampleFrame, createFrameWindow } from '../site/js/measure.js';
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

test('reset clears both colour and light estimates', () => {
  const pipeline = feed(createPipeline(CONFIG), WINDOW, patch(COOL, 0.5), scene(COOL));
  pipeline.reset();
  assert.equal(pipeline.reading(), null);
  feed(pipeline, MIN, patch(WARM), scene(WARM));
  const fresh = feed(createPipeline(CONFIG), MIN, patch(WARM), scene(WARM));
  assert.deepEqual(pipeline.reading(), fresh.reading());
});
