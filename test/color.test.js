import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  srgbToLinear, linearToSrgb, byteToLinear,
  linearToOklab, oklabToLinear, oklabToOklch,
} from '../site/js/color.js';

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('linearisation of known values', () => {
  close(srgbToLinear(0), 0, 1e-12);
  close(srgbToLinear(255), 1, 1e-12);
  close(srgbToLinear(128), 0.2158605, 1e-6);
  close(byteToLinear(128), srgbToLinear(128), 1e-12);
});

test('sRGB round trip for every byte', () => {
  for (let i = 0; i < 256; i++) close(linearToSrgb(srgbToLinear(i)), i, 1e-6);
});

test('linearToSrgb clamps', () => {
  assert.equal(linearToSrgb(-1), 0);
  assert.equal(linearToSrgb(2), 255);
});

test('OKLab of white, black and red', () => {
  const w = linearToOklab([1, 1, 1]);
  close(w.L, 1); close(w.a, 0); close(w.b, 0);
  const k = linearToOklab([0, 0, 0]);
  close(k.L, 0, 1e-9);
  const r = linearToOklab([1, 0, 0]);
  close(r.L, 0.628, 2e-3); close(r.a, 0.2249, 2e-3); close(r.b, 0.1258, 2e-3);
});

test('OKLab round trip', () => {
  for (const c of [[0.2, 0.5, 0.7], [1, 0, 0], [0.01, 0.02, 0.03]]) {
    const back = oklabToLinear(linearToOklab(c));
    c.forEach((v, i) => close(back[i], v, 1e-6));
  }
});

test('OKLCH of known colours', () => {
  const red = oklabToOklch(linearToOklab([1, 0, 0]));
  close(red.C, 0.2577, 2e-3); close(red.h, 29.23, 0.2);
  const blue = oklabToOklch(linearToOklab([0, 0, 1]));
  close(blue.h, 264.05, 0.3);
  const grey = oklabToOklch(linearToOklab([0.2, 0.2, 0.2]));
  close(grey.C, 0, 1e-4);
});
