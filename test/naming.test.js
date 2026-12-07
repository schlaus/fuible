import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nameColour, rgbToOklab } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';

const ELEVEN = [
  'White', 'Black', 'Grey', 'Yellow', 'Red', 'Blue',
  'Green', 'Brown', 'Pink', 'Orange', 'Purple',
];

const CASES = [
  [255, 255, 255, 'White'],
  [240, 240, 235, 'White'],
  [0, 0, 0, 'Black'],
  [20, 20, 22, 'Black'],
  [128, 128, 128, 'Grey'],
  [90, 90, 95, 'Grey'],
  [255, 220, 0, 'Yellow'],
  [220, 20, 30, 'Red'],
  [200, 40, 50, 'Red'],
  [139, 0, 0, 'Red'],
  [30, 70, 200, 'Blue'],
  [70, 130, 180, 'Blue'],
  [0, 0, 128, 'Blue'],
  [150, 200, 240, 'Blue'],
  [40, 160, 60, 'Green'],
  [100, 180, 90, 'Green'],
  [0, 90, 30, 'Green'],
  [120, 75, 40, 'Brown'],
  [255, 150, 190, 'Pink'],
  [255, 140, 0, 'Orange'],
  [130, 50, 160, 'Purple'],
];

for (const [r, g, b, expected] of CASES) {
  test(`(${r},${g},${b}) is ${expected}`, () => {
    assert.equal(nameColour({ r, g, b }), expected);
    assert.equal(nameColour({ r, g, b }, 1), expected);
  });
}

test('level 1 has exactly the eleven names', () => {
  assert.deepEqual(PALETTE[1].map((entry) => entry.name).sort(), [...ELEVEN].sort());
  for (const entry of PALETTE[1]) assert.ok(entry.refs.length >= 1, entry.name);
});

test('only the eleven names are returned across a coarse RGB grid', () => {
  const seen = new Set();
  for (let r = 0; r <= 255; r += 51) {
    for (let g = 0; g <= 255; g += 51) {
      for (let b = 0; b <= 255; b += 51) {
        const name = nameColour({ r, g, b });
        assert.ok(ELEVEN.includes(name), `(${r},${g},${b}) gave ${name}`);
        seen.add(name);
      }
    }
  }
  assert.ok(seen.size >= 8, `grid reached only ${[...seen].join(', ')}`);
});

test('every reference point is named as its own name', () => {
  for (const { name, refs } of PALETTE[1]) {
    for (const { r, g, b } of refs) assert.equal(nameColour({ r, g, b }), name);
  }
});

test('fractional averages and out-of-range values are accepted', () => {
  assert.equal(nameColour({ r: 254.6, g: 254.9, b: 255.2 }), 'White');
  assert.equal(nameColour({ r: -3, g: -1, b: 0 }), 'Black');
});

test('bad input and unknown levels are rejected', () => {
  assert.throws(() => nameColour({ r: 'x', g: 0, b: 0 }), TypeError);
  assert.throws(() => nameColour({ r: 0, g: 0 }), TypeError);
  assert.throws(() => nameColour({ r: 0, g: 0, b: 0 }, 99), RangeError);
});

test('OKLab conversion gives white L=1 and neutral a, b', () => {
  const lab = rgbToOklab({ r: 255, g: 255, b: 255 });
  assert.ok(Math.abs(lab.L - 1) < 1e-3);
  assert.ok(Math.abs(lab.a) < 1e-3);
  assert.ok(Math.abs(lab.b) < 1e-3);
});
