import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nameColour, stepLevel, MIN_LEVEL, MAX_LEVEL } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';

const ELEVEN = [
  'White', 'Black', 'Grey', 'Yellow', 'Red', 'Blue',
  'Green', 'Brown', 'Pink', 'Orange', 'Purple',
];

// "Silver" is left out on purpose (see palette.js).
const ADDED = {
  2: [
    'Navy', 'Sky blue', 'Teal', 'Turquoise', 'Lime', 'Olive', 'Dark green',
    'Maroon', 'Crimson', 'Salmon', 'Coral', 'Magenta', 'Lavender', 'Violet',
    'Beige', 'Tan', 'Gold', 'Light grey', 'Dark grey',
  ],
  3: [
    'Ivory', 'Mint', 'Khaki', 'Mustard', 'Amber', 'Peach', 'Rust', 'Chocolate',
    'Burgundy', 'Plum', 'Lilac', 'Indigo', 'Royal blue', 'Cyan', 'Emerald',
    'Forest green', 'Charcoal',
  ],
};

const names = (level) => PALETTE[level].map((entry) => entry.name);

test('each level holds the level below plus its own shades', () => {
  assert.deepEqual(names(1).sort(), [...ELEVEN].sort());
  for (const level of [2, 3]) {
    assert.deepEqual(names(level).sort(), [...names(level - 1), ...ADDED[level]].sort());
  }
});

test('every added shade is named as itself from its level upwards', () => {
  for (const added of [2, 3]) {
    for (let level = added; level <= 3; level += 1) {
      for (const name of ADDED[added]) {
        const entry = PALETTE[level].find((candidate) => candidate.name === name);
        assert.ok(entry.refs.length >= 1, name);
        for (const point of entry.refs) {
          assert.equal(nameColour(point, level), name, `${name} at level ${level}`);
        }
      }
    }
  }
});

test('no two names share a reference value, and every name keeps one', () => {
  for (const level of [1, 2, 3]) {
    const values = PALETTE[level].flatMap(({ refs }) => refs.map(({ r, g, b }) => `${r},${g},${b}`));
    assert.equal(new Set(values).size, values.length, `level ${level}`);
    for (const { name, refs } of PALETTE[level]) assert.ok(refs.length >= 1, name);
  }
});

test('level 1 still gives only the eleven', () => {
  for (const level of [2, 3]) {
    for (const { refs } of PALETTE[level]) {
      for (const point of refs) assert.ok(ELEVEN.includes(nameColour(point, 1)));
    }
  }
});

test('the level cannot go below 1 or above 3', () => {
  assert.equal(MIN_LEVEL, 1);
  assert.equal(MAX_LEVEL, 3);
  assert.equal(stepLevel(1, -1), 1);
  assert.equal(stepLevel(1, 1), 2);
  assert.equal(stepLevel(2, 1), 3);
  assert.equal(stepLevel(3, 1), 3);
  assert.equal(stepLevel(3, -1), 2);
});
