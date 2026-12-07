import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = new URL("../.github/workflows/pages.yml", import.meta.url);
const yml = readFileSync(file, "utf8").replace(/\r\n/g, "\n");

test("named Publish site", () => {
  assert.match(yml, /^name: Publish site$/m);
});

test("triggers on pushes to main limited to site/** and manual dispatch", () => {
  assert.match(yml, /^on:\n  push:\n    branches: \[main\]\n    paths:\n      - "?site\/\*\*"?\n  workflow_dispatch:/m);
  assert.doesNotMatch(yml, /- "?\.github/);
});

test("uploads site/ and deploys", () => {
  assert.match(yml, /actions\/checkout@v5/);
  assert.match(yml, /actions\/configure-pages@v5/);
  assert.match(yml, /actions\/upload-pages-artifact@v4\n\s+with:\n\s+path: site\s*\n/);
  assert.match(yml, /actions\/deploy-pages@v4/);
  assert.match(yml, /name: github-pages/);
  assert.match(yml, /group: pages/);
});

test("permissions are only contents read, pages write, id-token write", () => {
  const m = yml.match(/^permissions:\n((?:  .+\n)+)/m);
  assert.ok(m);
  const lines = m[1].trim().split("\n").map((l) => l.trim()).sort();
  assert.deepEqual(lines, ["contents: read", "id-token: write", "pages: write"]);
});
