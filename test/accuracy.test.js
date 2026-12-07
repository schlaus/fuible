import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runScenes } from '../pm/recipes/accuracy-report.mjs';

// Synthetic scenes only (seeded noise). Not evidence about real phones.
const results = runScenes();
const byId = Object.fromEntries(results.map((r) => [r.id, r]));

const SOLVABLE = [
  'grey-warm',
  'grey-cool',
  'red-warm',
  'green-cool',
  'red-glare',
  'noisy-dark',
  'dark-green',
  'very-dark-navy',
  'very-dark-green',
  'mostly-red',
];
const KNOWN_LIMITS = ['white-wall-warm', 'pale-pink-view', 'white-under-pink-light'];

test('runs repeat exactly', () => {
  assert.deepEqual(runScenes(), results);
});

test('the scene list is the agreed one', () => {
  assert.deepEqual(results.map((r) => r.id), [...SOLVABLE, ...KNOWN_LIMITS]);
});

test('the new method names every solvable scene as expected', () => {
  for (const id of SOLVABLE) {
    const r = byId[id];
    assert.equal(r.limit, null, `${id} must not be marked as a known limit`);
    assert.equal(r.new, r.expected, `${id}: new said ${r.new}`);
  }
});

test('very dark colours keep their expected names', () => {
  assert.equal(byId['very-dark-navy'].expected, 'Blue');
  assert.equal(byId['very-dark-green'].expected, 'Green');
});

test('known-limit scenes are marked and not asserted as solved', () => {
  for (const id of KNOWN_LIMITS) {
    const r = byId[id];
    assert.ok(typeof r.limit === 'string' && r.limit.length > 0, `${id} needs a limit note`);
    // Reported as-is, deliberately not tuned: just require a name came back.
    assert.equal(typeof r.new, 'string');
  }
});

test('pale pink and white under pink light are the same pixels with different true names', () => {
  const pink = byId['pale-pink-view'];
  const white = byId['white-under-pink-light'];
  assert.equal(pink.expected, 'Pink');
  assert.equal(white.expected, 'White');
  assert.ok(pink.observed);
  assert.deepEqual(white.observed, pink.observed);
  assert.equal(white.old, pink.old);
  assert.equal(white.new, pink.new);
});
