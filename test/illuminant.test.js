import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estimateIlluminant, correctionGains, applyGains } from '../site/js/illuminant.js';
import { CONFIG } from '../site/js/config.js';
import { srgbToLinear, linearToSrgb, linearToOklab, oklabToOklch } from '../site/js/color.js';
import { nameColour } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';

// Synthetic frames only: 64x64 pixels (= CONFIG sampleSize^2, so every pixel is sampled).
const N = 64 * 64;
const LUMA = [0.2126, 0.7152, 0.0722];
const lum = (c) => c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2];
const chroma = (lin) => oklabToOklch(linearToOklab(lin)).C;

function rng(seed = 12345) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

/** Byte with +-1.5 byte of sensor-like noise, rounded and clamped. */
const noisy = (v, rand) => Math.min(255, Math.max(0, Math.round(v + rand() * 3 - 1.5)));

// Varied scene, linear light: nine chromatic colours (symmetric over channels, so
// Shades of Gray gives exactly neutral light) plus two neutrals. Max channel 0.7.
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];
const GREY = [0.2, 0.2, 0.2];

/**
 * Build an RGBA frame from regions. Each region: {share, bytes?: [r,g,b] sRGB,
 * linear?: [r,g,b], varied?: true}. A cast multiplies linear-light regions and the
 * varied scene; byte regions are taken as already-captured camera bytes.
 */
function frame(regions, { cast = [1, 1, 1], scale = 1, seed = 7 } = {}) {
  const rand = rng(seed);
  const data = new Uint8ClampedArray(N * 4);
  let start = 0;
  for (const region of regions) {
    const end = Math.min(N, start + Math.round(region.share * N));
    for (let i = start; i < end; i++) {
      let bytes;
      if (region.bytes) {
        bytes = region.bytes;
      } else {
        const lin = region.varied
          ? VARIED[Math.floor(((i - start) / (end - start)) * VARIED.length)]
          : region.linear;
        bytes = lin.map((c, k) => linearToSrgb(c * cast[k] * scale));
      }
      data[i * 4] = noisy(bytes[0], rand);
      data[i * 4 + 1] = noisy(bytes[1], rand);
      data[i * 4 + 2] = noisy(bytes[2], rand);
      data[i * 4 + 3] = 255;
    }
    start = end;
  }
  return data;
}

const near = (gains, eps) =>
  gains.forEach((g) => assert.ok(Math.abs(g - 1) < eps, `gain ${g} not within ${eps} of 1`));

test('neutral varied scene: gains near 1, reliability high', () => {
  const est = estimateIlluminant(frame([{ share: 1, varied: true }]));
  assert.ok(est.reliability > 0.9, `reliability ${est.reliability}`);
  assert.ok(est.usedFraction > 0.99);
  near(correctionGains(est), 0.03);
});

for (const cast of [[1.2, 1, 0.75], [1.08, 1, 0.88]]) {
  test(`warm cast ${cast}: grey patch moves clearly toward neutral, keeps brightness`, () => {
    const est = estimateIlluminant(frame([{ share: 1, varied: true }], { cast }));
    assert.ok(est.reliability > 0.9, `reliability ${est.reliability}`);
    const gains = correctionGains(est);
    const seen = GREY.map((c, k) => c * cast[k]);
    const fixed = applyGains(seen, gains);
    const before = chroma(seen);
    const after = chroma(fixed);
    assert.ok(before > 0.008, `cast too small to test: ${before}`);
    assert.ok(after < before * 0.25, `chroma ${before} -> ${after}`);
    assert.ok(Math.abs(lum(fixed) / lum(seen) - 1) < 0.02, 'neutral brightness kept');
  });
}

// The eleven basic colours (every reference point) plus pale and muted colours.
const EXTRA = {
  cream: [255, 253, 208], 'pale yellow': [255, 255, 170], 'pale pink': [255, 214, 222],
  'light blue': [173, 216, 230], beige: [245, 245, 220], lavender: [230, 230, 250],
  mint: [189, 240, 201], khaki: [195, 176, 145], 'dusty rose': [196, 140, 150],
  sage: [156, 175, 140], slate: [112, 128, 144],
};
const SWEEP = [
  ...PALETTE[1].flatMap(({ name, refs }) =>
    refs.map((r) => ({ label: `${name} ${r.source}`, bytes: [r.r, r.g, r.b] }))),
  ...Object.entries(EXTRA).map(([label, bytes]) => ({ label, bytes })),
];

test('one colour filling 60-100% under neutral light: gains near 1, name kept', () => {
  for (const { label, bytes } of SWEEP) {
    for (const share of [0.6, 0.8, 1]) {
      const data = frame([{ share, bytes }, { share: 1 - share, varied: true }]);
      const est = estimateIlluminant(data);
      const gains = correctionGains(est);
      assert.ok(est.reliability < 0.05, `${label} @${share}: reliability ${est.reliability}`);
      near(gains, 0.03);
      const lin = applyGains(bytes.map(srgbToLinear), gains);
      const [r, g, b] = lin.map(linearToSrgb);
      assert.equal(
        nameColour({ r, g, b }),
        nameColour({ r: bytes[0], g: bytes[1], b: bytes[2] }),
        `${label} @${share}`,
      );
    }
  }
});

test('reliability ~0 when one chromaticity covers 60%+, even with a wide spread elsewhere', () => {
  // Mostly blue view with a few strong other colours: overall spread is large.
  const blue = estimateIlluminant(frame([{ share: 0.6, linear: [0.05, 0.1, 0.6] }, { share: 0.4, varied: true }]));
  assert.ok(blue.reliability < 0.05, `blue ${blue.reliability}`);
  const blueWarm = estimateIlluminant(frame(
    [{ share: 0.7, linear: [0.05, 0.1, 0.6] }, { share: 0.3, varied: true }], { cast: [1.2, 1, 0.75] }));
  assert.ok(blueWarm.reliability < 0.05);
  near(correctionGains(blueWarm), 1e-9);
  // Plain white wall under warm light: deliberately left uncorrected.
  const wall = estimateIlluminant(frame([{ share: 1, linear: [0.6, 0.6, 0.6] }], { cast: [1.2, 1, 0.75] }));
  assert.ok(wall.reliability < 0.05);
  // Varied scene is trusted.
  const varied = estimateIlluminant(frame([{ share: 1, varied: true }], { cast: [1.2, 1, 0.75] }));
  assert.ok(varied.reliability > 0.9);
});

test('clipped and near-black pixels are ignored', () => {
  const cast = [1.2, 1, 0.75];
  const clean = estimateIlluminant(frame([{ share: 1, varied: true }], { cast }));
  const mixed = estimateIlluminant(frame([
    { share: 0.6, varied: true },
    { share: 0.3, bytes: [255, 255, 255] }, // blown-out highlight
    { share: 0.1, bytes: [30, 5, 5] }, // near-black (linear max ~0.013)
  ], { cast }));
  assert.ok(Math.abs(mixed.usedFraction - 0.6) < 0.01, `used ${mixed.usedFraction}`);
  assert.ok(mixed.reliability > 0.9, `reliability ${mixed.reliability}`);
  const a = correctionGains(clean);
  const b = correctionGains(mixed);
  a.forEach((g, k) => assert.ok(Math.abs(g - b[k]) < 0.02, `gain ${k}: ${g} vs ${b[k]}`));
  // Not just neutral by luck: the cast is still being corrected.
  assert.ok(b[2] > 1.2 && b[0] < 0.95, `gains ${b}`);
});

test('mostly unusable frame gives low reliability', () => {
  const est = estimateIlluminant(frame([{ share: 0.75, bytes: [0, 0, 0] }, { share: 0.25, varied: true }]));
  assert.ok(est.reliability < 0.05, `reliability ${est.reliability}`);
});

test('empty or fully rejected input: gains 1, reliability 0', () => {
  for (const data of [
    new Uint8ClampedArray(0),
    null,
    frame([{ share: 1, bytes: [0, 0, 0] }]),
    frame([{ share: 1, bytes: [255, 255, 255] }]),
  ]) {
    const est = estimateIlluminant(data);
    assert.equal(est.reliability, 0);
    assert.deepEqual(correctionGains(est), [1, 1, 1]);
  }
  assert.deepEqual(correctionGains(undefined), [1, 1, 1]);
});

test('gains stay within the configured limits', () => {
  const { minGain, maxGain } = CONFIG.illuminant;
  // Strong cast, scaled down so nothing clips.
  const est = estimateIlluminant(frame([{ share: 1, varied: true }], { cast: [2.5, 1, 0.35], scale: 0.5 }));
  assert.ok(est.reliability > 0.9);
  const g = correctionGains(est);
  g.forEach((v) => assert.ok(v >= minGain && v <= maxGain, `gain ${v}`));
  assert.equal(g[0], minGain);
  assert.equal(g[2], maxGain);
  const tight = correctionGains(est, { minGain: 0.9, maxGain: 1.1 });
  tight.forEach((v) => assert.ok(v >= 0.9 && v <= 1.1, `gain ${v}`));
});

test('gains shrink toward 1 with reliability', () => {
  const ill = [1.2, 1, 0.75].map((c) => c / lum([1.2, 1, 0.75]));
  const full = correctionGains({ illuminant: ill, reliability: 1 });
  const half = correctionGains({ illuminant: ill, reliability: 0.5 });
  full.forEach((f, k) => {
    assert.ok(Math.abs(half[k] - 1) < Math.abs(f - 1), `channel ${k}`);
    assert.ok(Math.abs(half[k] - Math.sqrt(f)) < 1e-9);
  });
  assert.deepEqual(correctionGains({ illuminant: ill, reliability: 0 }), [1, 1, 1]);
});
