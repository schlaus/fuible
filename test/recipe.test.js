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

test('phone-check fits the longest hint and the flashlight offer at 360x640', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  assert.match(py, /SIZES = \[[^\]]*\(360, 640\)/);
  // The longest hint text from the config, shown, with the offer shown too.
  assert.match(py, /Object\.values\(CONFIG\.hint\.texts\)/);
  assert.match(py, /hint\.hidden = false/);
  assert.match(py, /querySelector\('#offer'\)\.hidden = false/);
  // Both measured in the fit check of that state.
  assert.match(py, /LONGEST_SELECTORS = FIT_SELECTORS \+ \["#hint", "#offer", "#calibrate"\]/);
  assert.match(py, /querySelector\('#calibrate'\)\.hidden = false/);
  assert.match(py, /check_fit\(page, size, "longest", width, height, LONGEST_SELECTORS\)/);
  assert.match(py, /page\.evaluate\(MEASURE, selectors\)/);
});

test('phone-check fits the calibration steps and the calibrated state', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  // The steps: the longest step or refusal text, with Use this and Cancel.
  assert.match(py, /longestOf\(\[page\.step, \.\.\.Object\.values\(page\.refused\)\]\)/);
  assert.match(py, /CALIBRATING_SELECTORS = FIT_SELECTORS \+ \["#hint", "#use-reference", "#cancel-calibration"\]/);
  assert.match(py, /check_fit\(page, size, "calibrating", width, height, CALIBRATING_SELECTORS\)/);
  // Calibrated: "Calibrated" and Clear with the longest unsure hint.
  assert.match(py, /CALIBRATED_SELECTORS = FIT_SELECTORS \+ \["#hint", "#calibrated", "#clear-calibration"\]/);
  assert.match(py, /check_fit\(page, size, "calibrated", width, height, CALIBRATED_SELECTORS\)/);
});

test('the recipe script and the Python file exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'phone-check');
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/phone-check.py')), 'pm/recipes/phone-check.py');
});
