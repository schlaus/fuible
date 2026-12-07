import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// Keeps AGENTS.md in step with the repository it describes.

const root = new URL('../', import.meta.url);
const agents = readFileSync(new URL('AGENTS.md', root), 'utf8').replace(/\r\n/g, '\n');
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

test('the test command in AGENTS.md is the one package.json runs', () => {
  assert.equal(pkg.scripts.test, 'node --test');
  assert.match(agents, /`npm test`/);
  assert.match(agents, /`node --test`/);
});

test('every repository path AGENTS.md names in code spans exists', () => {
  const paths = [...agents.matchAll(/`((?:site|test|\.github)\/[^`\s]*)`/g)]
    .map((m) => m[1])
    .filter((path) => !path.includes('*')); // globs such as site/** are patterns, not files
  assert.ok(paths.length >= 10, 'AGENTS.md names the main files');
  for (const path of paths) {
    assert.ok(existsSync(new URL(path, root)), `AGENTS.md names ${path}, which does not exist`);
  }
});

test('every module in site/js is listed in the AGENTS.md layout', () => {
  const modules = readdirSync(new URL('site/js/', root)).filter((f) => f.endsWith('.js'));
  for (const file of modules) {
    assert.ok(agents.includes(`\`site/js/${file}\``), `add site/js/${file} to the layout table in AGENTS.md`);
  }
});
