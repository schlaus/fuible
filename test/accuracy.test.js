import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  runScenes, runHardCases, HARD_CASES, runDimLimits, DIM_LIMITS, runSurroundingsCases, SURROUNDINGS_CASES,
} from '../pm/recipes/accuracy-report.mjs';

const hard = Object.fromEntries(runHardCases().map((r) => [r.id, r]));

test('hard cases cover white under four lights and two pale surfaces', () => {
  assert.deepEqual(HARD_CASES.map((c) => c.id),
    ['white-warm', 'white-cool', 'white-pink', 'white-greenish', 'pale-pink-neutral', 'light-blue-neutral']);
});

test('no hard case carries a known-limit exception for more surroundings any more', () => {
  for (const c of HARD_CASES) {
    assert.equal(c.partialNow, undefined, c.id);
    assert.equal(c.partialLimit, undefined, c.id);
    assert.equal(c.limit, undefined, c.id);
  }
});

for (const c of HARD_CASES) {
  test(`${c.label}: first result right or unsure as plain; more surroundings give ${c.expected}; calibrating gives ${c.expected}`, () => {
    const r = hard[c.id];
    assert.ok(r.first.name === c.expected || (!r.first.sure && r.first.reason === 'plain'),
      `first: ${r.first.name}, sure ${r.first.sure}, reason ${r.first.reason}`);
    assert.equal(r.partial.name, c.expected, `0.3 of a varied view said ${r.partial.name}`);
    assert.equal(r.calibrated.name, c.expected, `after calibrating said ${r.calibrated.name}`);
  });
}

test('pale pink and light blue at 0.3 of a varied view: right name, and unsure as surface (calibrate)', () => {
  for (const [id, name] of [['pale-pink-neutral', 'Pink'], ['light-blue-neutral', 'Blue']]) {
    const r = hard[id];
    assert.equal(r.partial.name, name, id);
    assert.equal(r.partial.sure, false, id);
    assert.equal(r.partial.reason, 'surface', `${id}: reason ${r.partial.reason}`);
  }
});

test('a white surface under neutral light among warm-leaning surroundings is still White', () => {
  const results = runSurroundingsCases();
  assert.deepEqual(results.map((r) => r.id), SURROUNDINGS_CASES.map((c) => c.id));
  const r = results.find((x) => x.id === 'white-neutral-warm-surroundings');
  assert.equal(r.expected, 'White');
  assert.equal(r.hadAlternative, true, 'the surroundings-only estimate was offered, so the guard was exercised');
  assert.equal(r.result.name, 'White', `said ${r.result.name} (reason ${r.result.reason})`);
});

// Dim coloured light: known limits. After-advice names are reported, not asserted.
const dim = runDimLimits();

test('dim-light known limits are white under dim pink and dim greenish light', () => {
  assert.deepEqual(DIM_LIMITS.map((c) => c.id), ['white-pink-dim', 'white-greenish-dim']);
  assert.deepEqual(dim.map((r) => r.id), ['white-pink-dim', 'white-greenish-dim']);
});

for (const r of dim) {
  test(`${r.label} (known limit): named three ways, first result White or unsure as plain`, () => {
    assert.equal(r.expected, 'White');
    assert.ok(typeof r.limit === 'string' && r.limit.length > 0, `${r.id} needs a limit text`);
    for (const key of ['first', 'partial', 'calibrated']) {
      assert.ok(typeof r[key].name === 'string' && r[key].name.length > 0, `${r.id} ${key} gave no name`);
    }
    assert.ok(r.first.name === 'White' || (!r.first.sure && r.first.reason === 'plain'),
      `first: ${r.first.name}, sure ${r.first.sure}, reason ${r.first.reason}`);
  });
}

test('dim-light known limits after the advice: White or unsure, never a sure wrong name', () => {
  for (const r of dim) {
    for (const key of ['partial', 'calibrated']) {
      const j = r[key];
      assert.ok(j.name === 'White' || !j.sure, `${r.id} ${key}: ${j.name}, sure ${j.sure}, reason ${j.reason}`);
    }
  }
});

test('white under dim pink light ends unsure as dim, both with more surroundings and after calibrating', () => {
  const r = dim.find((x) => x.id === 'white-pink-dim');
  for (const key of ['partial', 'calibrated']) {
    assert.equal(r[key].sure, false, `${key}: ${r[key].name}`);
    assert.equal(r[key].reason, 'dim', `${key}: ${r[key].name}, reason ${r[key].reason}`);
  }
});

test('white under dim pink light gives the same pixels and first result as pale pink', () => {
  const white = dim.find((r) => r.id === 'white-pink-dim');
  assert.deepEqual(white.observed, hard['pale-pink-neutral'].observed);
  assert.deepEqual(white.first, hard['pale-pink-neutral'].first);
});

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
