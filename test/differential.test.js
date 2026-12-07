import { test } from 'node:test';
import assert from 'node:assert/strict';

import { differentialColour } from '../site/js/differential.js';
import { createPipeline } from '../site/js/pipeline.js';
import { nameColour } from '../site/js/naming.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb, srgbToLinear, linearToOklab } from '../site/js/color.js';

// Synthetic frames only, without pixel noise, and a camera whose lock holds
// perfectly. Not evidence about real phones.
const { window: WINDOW } = CONFIG.frames;
const WARM = [1.3, 1, 0.65];
const COOL = [0.7, 1, 1.3];
const PATCH = [0.45, 0.2, 0.08]; // linear, an orange-brown
const LUMA = [0.2126, 0.7152, 0.0722];

/** RGBA pixels of one linear colour under a light (linear per-channel), times `gain`. */
function pixels(albedo, light, count, gain = 1) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(linearToSrgb(albedo[c] * light[c] * gain));
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** A window of frames of one surface filling the view; flicker alternates brightness +/-. */
function reading(albedo, light, { gain = 1, flicker = 0 } = {}) {
  const pipeline = createPipeline(CONFIG);
  for (let f = 0; f < WINDOW; f++) {
    const g = gain * (1 + (f % 2 ? flicker : -flicker));
    pipeline.addFrame(pixels(albedo, light, 16 * 16, g), pixels(albedo, light, 32 * 32, g));
  }
  return pipeline.reading();
}

const room = (tint, level) => tint.map((t) => t * level);
const plus = (a, b) => a.map((v, i) => v + b[i]);
const flash = (level) => [level, level, level]; // assumed neutral, as CONFIG.differential.flashTint

/** Off, on and off-again readings of one object; `after` changes the off-again one. */
function readings(albedo, roomLight, flashLight, { on = {}, after = {} } = {}) {
  return {
    off: reading(albedo, roomLight),
    on: reading(albedo, plus(roomLight, flashLight), on),
    offAfter: reading(albedo, roomLight, after),
  };
}

const toLinear = ({ r, g, b }) => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
const luminance = (lin) => LUMA[0] * lin[0] + LUMA[1] * lin[1] + LUMA[2] * lin[2];
/** The object's own colour at a given luminance. */
const atLuminance = (lin, y) => lin.map((v) => (v * y) / luminance(lin));
function oklabDistance(linA, linB) {
  const a = linearToOklab(linA);
  const b = linearToOklab(linB);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}
const round = (x) => Math.round(x * 1000) / 1000;

for (const [label, tint] of [['warm', WARM], ['cool', COOL]]) {
  test(`under a ${label} room light, off and on give the object's untinted colour`, (t) => {
    const input = readings(PATCH, room(tint, 0.35), flash(0.5));
    const result = differentialColour(input);
    assert.equal(result.ok, true, `refused: ${result.reason}`);
    assert.equal(result.reason, null);

    // The luminance is that of the flashlight-on reading; the colour the object's.
    const yOn = luminance(toLinear(input.on.observed));
    assert.ok(Math.abs(luminance(result.linear) - yOn) < 1e-9);
    const target = atLuminance(PATCH, yOn);
    const diff = oklabDistance(result.linear, target);
    const plainOn = oklabDistance(toLinear(input.on.observed), target);
    const plainOff = oklabDistance(atLuminance(toLinear(input.off.observed), yOn), target);
    t.diagnostic(`${label}: OKLab distance to untinted ${round(plainOff)} off, ${round(plainOn)} on, ${round(diff)} off/on difference`);
    assert.ok(diff < 0.01, `difference distance ${diff}`);
    assert.ok(plainOff > 0.02, `the room light tints the object (${plainOff})`);
    assert.ok(diff < plainOn, `the on reading alone is more tinted (${plainOn})`);

    // The sRGB colour and gains agree with the linear result.
    toLinear(result.colour).forEach((v, c) => assert.ok(Math.abs(v - result.linear[c]) < 1e-9));
    const viaGains = toLinear(input.on.observed).map((v, c) => v * result.gains[c]);
    viaGains.forEach((v, c) => assert.ok(Math.abs(v - result.linear[c]) < 1e-9));
  });
}

test('black, grey and white keep their names: the luminance comes from the on reading', (t) => {
  const warmRoom = room(WARM, 0.1);
  for (const [name, level] of [['Black', 0.02], ['Grey', 0.25], ['White', 0.95]]) {
    const result = differentialColour(readings([level, level, level], warmRoom, flash(0.82)));
    assert.equal(result.ok, true, `${name}: refused: ${result.reason}`);
    const named = nameColour(result.colour, 1, { noise: result.noise });
    t.diagnostic(`${name}: ${Object.values(result.colour).map(Math.round)} named ${named}`);
    assert.equal(named, name);
  }
});

test('unusable comparisons are refused, each with its reason', (t) => {
  const warmRoom = room(WARM, 0.35);
  const cases = [
    ['weak', 'flashlight too weak for the room', readings(PATCH, warmRoom, flash(0.02))],
    ['weak', 'flashlight on in name only', readings(PATCH, warmRoom, flash(0))],
    ['clipped', 'flashlight-on reading blown out', readings([0.9, 0.9, 0.9], warmRoom, flash(0.9))],
    ['unsteady', 'flicker of +/-10% with the flashlight on', readings(PATCH, warmRoom, flash(0.5), { on: { flicker: 0.1 } })],
    ['unsteady', 'flicker of +/-10% in the off reading', readings(PATCH, warmRoom, flash(0.5), { after: { flicker: 0.1 } })],
    ['drift', 'off reading 25% brighter after the flashlight (lock not held)', readings(PATCH, warmRoom, flash(0.5), { after: { gain: 1.25 } })],
    ['drift', 'off reading 10% darker after the flashlight', readings(PATCH, warmRoom, flash(0.5), { after: { gain: 0.9 } })],
  ];
  for (const [reason, what, input] of cases) {
    const result = differentialColour(input);
    t.diagnostic(`${what}: ${result.reason}`);
    assert.equal(result.ok, false, what);
    assert.equal(result.reason, reason, what);
    assert.equal(result.colour, null, what);
    assert.equal(result.gains, null, what);
  }

  // A channel that gets darker with the flashlight on cannot be real.
  const darker = readings(PATCH, warmRoom, flash(0.5));
  darker.on = reading(PATCH, plus(warmRoom, [0.5, 0.5, -0.2]));
  assert.equal(differentialColour(darker).reason, 'drift');

  const complete = readings(PATCH, warmRoom, flash(0.5));
  assert.equal(differentialColour({ ...complete, offAfter: null }).reason, 'no reading');
  assert.equal(differentialColour({ ...complete, on: null }).reason, 'no reading');
  assert.equal(differentialColour().reason, 'no reading');
});

test('every differential limit lives in CONFIG.differential', () => {
  for (const key of ['clipLimit', 'maxLevel', 'rejectLimit', 'noiseLimit', 'minDifference',
    'minFlashShare', 'driftLimit', 'noiseSigmas', 'settingTolerance']) {
    assert.equal(typeof CONFIG.differential[key], 'number', key);
  }
  assert.equal(CONFIG.differential.flashTint.length, 3);
});
