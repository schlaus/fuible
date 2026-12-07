import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);
const manifest = () => JSON.parse(readFileSync(at('pm/recipes/recipes.json'), 'utf8'));

test('the manifest parses and has only version and recipes', () => {
  const data = manifest();
  assert.deepEqual(Object.keys(data).sort(), ['recipes', 'version']);
  assert.equal(data.version, 1);
  assert.ok(Array.isArray(data.recipes));
});

test('the phone-check entry has the listed fields', () => {
  const entry = manifest().recipes.find((r) => r.name === 'phone-check');
  assert.deepEqual(entry, {
    name: 'phone-check',
    description: 'Screenshots of site/ at phone sizes with a fake camera, and a live-page check',
    machine: 'contti',
    shell: 'bash',
    script: 'pm/recipes/phone-check.sh',
    timeout: '10m',
    effect: 'none',
    outputs: ['shots/*.png'],
  });
});

test('the accuracy-report entry has effect none and its files exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'accuracy-report');
  assert.equal(entry.effect, 'none');
  assert.equal(entry.machine, 'contti');
  assert.equal(entry.shell, 'bash');
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/accuracy-report.mjs')));
});

test('the recipe script and the Python file exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'phone-check');
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/phone-check.py')), 'pm/recipes/phone-check.py');
});
