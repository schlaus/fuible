import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PALETTE } from '../site/js/palette.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(at(path), 'utf8');
const NAMES = ['diner', 'advert', 'gadget'];
const mock = (name) => read(`pm/mocks/fifties/${name}.html`);

// Visible text of an HTML fragment, with tags dropped and spaces collapsed.
const text = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const body = (html) => html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '');
const labels = (html) =>
  [...body(html).matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => text(m[2]));

// The four controls and two footer links, worded and ordered as on the live page.
const IDS = ['torch', 'flip', 'fewer', 'more', 'about-open', 'github'];
const liveLabels = () => {
  const index = read('site/index.html');
  return IDS.map((id) => text(index.match(new RegExp(`<(button|a) id="${id}"[^>]*>([\\s\\S]*?)</\\1>`))[2]));
};

const blue = PALETTE[1].find((entry) => entry.name === 'Blue').refs[0];

for (const name of NAMES) {
  test(`${name} mock has the shared content in order`, () => {
    assert.ok(existsSync(at(`pm/mocks/fifties/${name}.html`)));
    const html = body(mock(name));
    const parts = [
      'src="../../../site/svg/fuible-logo.svg"',
      'src="scene.svg"',
      'class="box"',
      'class="corrected"',
      'class="reading"',
      'class="rgb"',
      '>Flashlight<',
      '>Switch camera<',
      '>Fewer shades<',
      '>More shades<',
      '>About<',
      '>GitHub<',
    ];
    const places = parts.map((part) => html.indexOf(part));
    places.forEach((place, i) => assert.ok(place >= 0, `${name}: ${parts[i]}`));
    assert.deepEqual(places, [...places].sort((a, b) => a - b), `${name}: order`);

    assert.equal(text(html.match(/<p class="reading">([\s\S]*?)<\/p>/)[1]), "It's Blue");
    assert.equal(text(html.match(/<p class="rgb">([\s\S]*?)<\/p>/)[1]), `RGB ${blue.r}, ${blue.g}, ${blue.b}`);
    assert.deepEqual(labels(mock(name)), liveLabels());
    assert.match(html, /href="https:\/\/github\.com\/schlaus\/fuible"/);
  });

  test(`${name} mock leaves the view and box untinted`, () => {
    const html = mock(name);
    const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)];
    for (const [, selector, declarations] of rules) {
      if (!/\.(view|box|corrected)\b/.test(selector)) continue;
      assert.doesNotMatch(selector, /::(before|after)/, selector);
      assert.doesNotMatch(declarations, /filter|opacity|blend|gradient/, selector);
    }
  });
}

test('the shared scene and the logo the mocks point to exist', () => {
  assert.ok(existsSync(at('pm/mocks/fifties/scene.svg')));
  assert.ok(existsSync(new URL('../../../site/svg/fuible-logo.svg', at('pm/mocks/fifties/diner.html'))));
});

test('the style-mocks entry has the listed fields and its files exist', () => {
  const { recipes } = JSON.parse(read('pm/recipes/recipes.json'));
  const entry = recipes.find((r) => r.name === 'style-mocks');
  assert.ok(entry, 'style-mocks entry');
  assert.equal(entry.machine, 'contti');
  assert.equal(entry.shell, 'bash');
  assert.equal(entry.effect, 'repo-branch');
  assert.equal(entry.branch, 'shots/mocks');
  assert.equal(entry.script, 'pm/recipes/style-mocks.sh');
  assert.deepEqual(entry.outputs, ['shots/mock-*.png']);
  assert.ok(existsSync(at(entry.script)));
  assert.ok(existsSync(at('pm/recipes/style-mocks.py')));
});

test('the recipe checks fonts, scrolling and size, and pushes only to the picture branch', () => {
  const py = read('pm/recipes/style-mocks.py');
  assert.match(py, /VIEWPORT = \{"width": 390, "height": 844\}/);
  assert.match(py, /SCALE = 2\b/);
  assert.match(py, /document\.fonts/);
  assert.match(py, /face\.status === 'loaded'/);
  assert.match(py, /page scrolls/);
  const sh = read('pm/recipes/style-mocks.sh');
  assert.match(sh, /git push --force origin "\$commit:refs\/heads\/\$branch"/);
  assert.match(sh, /-c user\.name='fuible recipe' -c user\.email=recipe@example\.invalid/);
  assert.doesNotMatch(sh, /\bmain\b/);
});

// Run in an empty directory, so a script that failed to refuse could not touch
// this checkout's pictures or remote.
for (const [label, branch] of [['empty', ''], ['not under shots/', 'main'], ['bare shots/', 'shots/']]) {
  test(`style-mocks refuses when PM_RECIPE_BRANCH is ${label}`, (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'style-mocks-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const result = spawnSync('bash', [fileURLToPath(at('pm/recipes/style-mocks.sh'))], {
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
