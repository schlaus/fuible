import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('phone-check fits the RGB line with its widest value', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  const longest = py.match(/SET_LONGEST_TEXTS = """[\s\S]*?"""/)?.[0] ?? '';
  assert.match(longest, /querySelector\('#rgb'\)\.textContent = "RGB 255, 255, 255"/);
  // Measured in every fit state.
  assert.match(py, /FIT_SELECTORS = \["#logo", "#reading", "#rgb",/);
});

test('phone-check writes the result line through the page\'s writeLettering', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  assert.doesNotMatch(py, /querySelector\('#reading'\)\.(textContent|innerHTML|innerText)\s*=/);
  for (const name of ['SET_LONGEST_TEXTS', 'SET_MEASURING', 'END_MEASURING']) {
    const script = py.match(new RegExp(`${name} = """[\\s\\S]*?"""`))?.[0] ?? '';
    assert.ok(script, `${name} exists`);
    assert.match(script, /const \{ writeLettering \} = await import\('\.\/js\/lettering\.js'\);/, name);
    assert.match(script, /writeLettering\(document\.querySelector\('#reading'\), "It's /, name);
  }
  // The wait for a name still reads the element's text: the plain sentence.
  assert.match(py, /document\.querySelector\('#reading'\)\.textContent\.trim\(\) !== \\"It's \\\\u2026/);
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

test('phone-check fails when the local logo does not load and fits it at every size', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  // The local server serves the SVG with its content type.
  assert.match(py, /"\.svg": "image\/svg\+xml"/);
  // A loaded-but-broken logo (natural width 0) is a problem.
  assert.match(py, /img\.naturalWidth/);
  assert.match(py, /if state\["naturalWidth"\] == 0:\s*\n\s*problem\(where, "logo did not load/);
  // At least 5rem tall, with the SVG's proportions.
  assert.match(py, /LOGO_MIN_HEIGHT_REM = 5\b/);
  // The logo's bottom must reach below the view's top, at most 1.5rem, and not touch the box.
  assert.match(py, /LOGO_MAX_OVERLAP_REM = 1\.5\b/);
  assert.match(py, /state\["bottom"\] <= state\["viewTop"\]/);
  assert.match(py, /max_overlap = LOGO_MAX_OVERLAP_REM \* state\["rootFontSize"\]/);
  assert.match(py, /state\["bottom"\] - state\["viewTop"\] > max_overlap/);
  assert.match(py, /state\["bottom"\] >= state\["boxTop"\]/);
  assert.match(py, /LOGO_RATIO = 1344 \/ 855/);
  // Run on the local page at each size, before the fit checks, and measured in every fit state.
  const checkSize = py.match(/def check_size\([\s\S]*?\n\ndef /)?.[0] ?? '';
  assert.match(checkSize, /check_logo\(page, size\)/);
  assert.match(py, /FIT_SELECTORS = \["#logo",/);
  assert.match(py, /for width, height in SIZES:\s*\n\s*run_checked\(f"\{width\}x\{height\}",\s*\n\s*partial\(check_size,/);
  // Not on the live page, which shows main rather than this branch.
  const checkLive = py.match(/def check_live\([\s\S]*?\n\ndef /)?.[0] ?? '';
  assert.ok(checkLive.length > 0, 'check_live exists');
  assert.doesNotMatch(checkLive, /logo|LOGO|FIT_SELECTORS/);
});

test('phone-check fits the footer and checks the About popover at every size', () => {
  const py = readFileSync(at('pm/recipes/phone-check.py'), 'utf8');
  // Both footer controls measured in every fit state.
  assert.match(py, /FIT_SELECTORS = \[[^\]]*"#about-open", "#github"\]/);
  // Hidden while closed: not open, display none.
  assert.match(py, /about\.matches\(':popover-open'\)/);
  assert.match(py, /state\["display"\] != "none"/);
  // Opened: popover and close button inside the screen, with a picture.
  const checkAbout = py.match(/def check_about\([\s\S]*?\n\ndef /)?.[0] ?? '';
  assert.match(checkAbout, /page\.click\("#about-open"\)/);
  assert.match(checkAbout, /for name in \("about", "close"\)/);
  assert.match(checkAbout, /r\["right"\] > width \+ 0\.5 or r\["bottom"\] > height \+ 0\.5/);
  assert.match(checkAbout, /save\(page, where, f"about-\{width\}x\{height\}\.png"\)/);
  // Closed by its button, Escape and a tap outside.
  assert.match(checkAbout, /page\.click\("#about-close"\)/);
  assert.match(checkAbout, /page\.keyboard\.press\("Escape"\)/);
  assert.match(checkAbout, /page\.mouse\.click\(2, 2\)/);
  // Run at each size on the local page.
  const checkSize = py.match(/def check_size\([\s\S]*?\n\ndef /)?.[0] ?? '';
  assert.match(checkSize, /check_about\(page, size, width, height\)/);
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

test('the page-shots entry has the listed fields and reuses the phone check', () => {
  const entry = manifest().recipes.find((r) => r.name === 'page-shots');
  assert.ok(entry, 'page-shots entry');
  assert.equal(entry.machine, 'contti');
  assert.equal(entry.shell, 'bash');
  assert.equal(entry.effect, 'repo-branch');
  assert.equal(entry.branch, 'shots/page');
  assert.equal(entry.timeout, '10m');
  assert.equal(entry.script, 'pm/recipes/page-shots.sh');
  assert.deepEqual(entry.outputs, ['shots/*.png']);
  const sh = readFileSync(at(entry.script), 'utf8');
  assert.match(sh, /bash pm\/recipes\/phone-check\.sh \|\| status=\$\?/);
  assert.match(sh, /-c user\.name='fuible recipe' -c user\.email=recipe@example\.invalid/);
  assert.match(sh, /git push --force origin "\$commit:refs\/heads\/\$branch"/);
  assert.doesNotMatch(sh, /\bmain\b/);
});

// Run in an empty directory, so a script that failed to refuse could not touch
// this checkout's pictures or remote.
for (const [label, branch] of [['empty', ''], ['not under shots/', 'main'], ['bare shots/', 'shots/']]) {
  test(`page-shots refuses when PM_RECIPE_BRANCH is ${label}`, (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'page-shots-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const result = spawnSync('bash', [fileURLToPath(at('pm/recipes/page-shots.sh'))], {
      cwd: dir,
      env: { ...process.env, PM_RECIPE_BRANCH: branch },
      encoding: 'utf8',
      timeout: 20_000,
    });
    assert.equal(result.error, undefined, String(result.error));
    assert.equal(result.status, 2);
    assert.match(result.stderr, /PM_RECIPE_BRANCH .*refusing to run/);
    assert.equal(result.stdout, '');
  });
}

// A throwaway repository with a local bare origin and a stand-in phone check.
const runPageShots = (t, phoneCheck) => {
  const dir = mkdtempSync(join(tmpdir(), 'page-shots-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const work = join(dir, 'work');
  const origin = join(dir, 'origin.git');
  // Without GIT_DIR and the like, which would point git at another repository.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
  );
  const git = (cwd, ...args) => {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git(dir, 'init', '--quiet', '--bare', origin);
  git(dir, 'init', '--quiet', work);
  git(work, 'remote', 'add', 'origin', origin);
  git(work, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '--quiet', '--allow-empty', '-m', 'start');
  mkdirSync(join(work, 'pm/recipes'), { recursive: true });
  mkdirSync(join(work, 'shots'));
  writeFileSync(join(work, 'shots/stale.png'), 'stale');
  writeFileSync(join(work, 'pm/recipes/phone-check.sh'), phoneCheck);
  const result = spawnSync('bash', [fileURLToPath(at('pm/recipes/page-shots.sh'))], {
    cwd: work,
    env: { ...env, PM_RECIPE_BRANCH: 'shots/page' },
    encoding: 'utf8',
    timeout: 20_000,
  });
  const pushed = () => git(origin, 'ls-tree', '-r', '--name-only', 'refs/heads/shots/page').split('\n');
  const branches = () => git(origin, 'for-each-ref', '--format=%(refname)');
  return { result, pushed, branches };
};

const TWO_PICTURES = 'echo a > shots/a.png\necho b > shots/b.png\necho c > shots/notes.txt\n';

for (const status of [0, 3]) {
  test(`page-shots pushes only this run's pictures and exits ${status} like the phone check`, (t) => {
    const { result, pushed } = runPageShots(t, `${TWO_PICTURES}exit ${status}\n`);
    assert.equal(result.status, status, result.stderr);
    assert.deepEqual(pushed(), ['shots/a.png', 'shots/b.png']);
  });
}

test('page-shots pushes nothing and fails when there are no pictures', (t) => {
  const { result, branches } = runPageShots(t, 'exit 0\n');
  assert.equal(result.status, 1, result.stderr);
  assert.equal(branches(), '');
});

test('the recipe script and the Python file exist', () => {
  const entry = manifest().recipes.find((r) => r.name === 'phone-check');
  assert.ok(existsSync(at(entry.script)), entry.script);
  assert.ok(existsSync(at('pm/recipes/phone-check.py')), 'pm/recipes/phone-check.py');
});
