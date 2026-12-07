import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runScenes } from '../pm/recipes/accuracy-report.mjs';

// Synthetic scenes only (seeded noise). Not evidence about real phones.
const results = runScenes();

test('runs repeat exactly', () => {
  assert.deepEqual(runScenes(), results);
});

test('the new method names every solvable scene as expected', () => {
  const solvable = results.filter((r) => !r.limit);
  assert.ok(solvable.length >= 8);
  for (const r of solvable) assert.equal(r.new, r.expected, `${r.id}: new said ${r.new}`);
});

test('known-limit scenes are marked and not asserted as solved', () => {
  const limits = results.filter((r) => r.limit);
  assert.deepEqual(limits.map((r) => r.id).sort(), ['pale-pink-view', 'white-wall-warm']);
  for (const r of limits) assert.ok(r.limit.length > 0);
  // Reported as-is, deliberately not tuned: just require a name came back.
  for (const r of limits) assert.equal(typeof r.new, 'string');
});
