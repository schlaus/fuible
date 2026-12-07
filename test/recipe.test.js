import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

test('the logo-render entry has the listed fields and its files exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'logo-render');
  assert.ok(entry, 'logo-render entry');
  assert.equal(entry.machine, 'contti');
  assert.equal(entry.shell, 'bash');
  assert.equal(entry.effect, 'repo-branch');
  assert.equal(entry.branch, 'shots/logo');
  assert.equal(entry.timeout, '5m');
  assert.equal(entry.script, 'pm/recipes/logo-render.sh');
  assert.deepEqual(entry.outputs, ['shots/logo.png']);
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/logo-render.py')), 'pm/recipes/logo-render.py');
});

test('logo-render commits as the neutral identity and never names main', () => {
  const sh = readFileSync(at('pm/recipes/logo-render.sh'), 'utf8');
  assert.match(sh, /-c user\.name='fuible recipe' -c user\.email=recipe@example\.invalid/);
  assert.match(sh, /git push --force origin "\$commit:refs\/heads\/\$branch"/);
  assert.doesNotMatch(sh, /\bmain\b/);
  const py = readFileSync(at('pm/recipes/logo-render.py'), 'utf8');
  assert.match(py, /from playwright\.sync_api import sync_playwright/);
  assert.match(py, /WIDTH = 1000/);
  assert.match(py, /background:#fff/);
});

// Runs the script itself; it must stop before python3 or git are reached.
const runLogoRender = (branch) =>
  spawnSync('bash', ['pm/recipes/logo-render.sh'], {
    cwd: fileURLToPath(at('')),
    env: { ...process.env, PM_RECIPE_BRANCH: branch },
    encoding: 'utf8',
    timeout: 20_000,
  });

for (const [label, branch] of [['empty', ''], ['not under shots/', 'main'], ['bare shots/', 'shots/']]) {
  test(`logo-render refuses when PM_RECIPE_BRANCH is ${label}`, () => {
    const result = runLogoRender(branch);
    assert.equal(result.error, undefined, String(result.error));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /PM_RECIPE_BRANCH .*refusing to run/);
    // Nothing after the check ran: no playwright version line, no push line.
    assert.equal(result.stdout, '');
  });
}

test('the recipe script and the Python file exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'phone-check');
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/phone-check.py')), 'pm/recipes/phone-check.py');
});
