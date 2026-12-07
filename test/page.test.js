import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const html = read('index.html');
const css = read('styles.css');
const app = read('js/app.js');
const jsFiles = readdirSync(new URL('../site/js/', import.meta.url)).filter((f) => f.endsWith('.js'));

test('every element id app.js uses exists in index.html', () => {
  const ids = [...app.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 4, 'app.js looks up its elements by id');
  for (const id of ids) {
    assert.match(html, new RegExp(`\\sid="${id}"`), `#${id} missing from index.html`);
  }
});

test('the header shows the owner\'s logo by a relative URL, with alt text', () => {
  const header = html.match(/<header[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
  const imgs = [...header.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(imgs.length, 1, 'one image in the header');
  assert.match(imgs[0], /\ssrc="svg\/fuible-logo\.svg"/);
  assert.match(imgs[0], /\salt="Fuible"/);
  // Its proportions: the SVG's viewBox is 1344 x 855.
  assert.match(imgs[0], /\swidth="1344"/);
  assert.match(imgs[0], /\sheight="855"/);
  // The placeholder sign and its sparkles are gone, markup and styles.
  assert.doesNotMatch(html, /logo-placeholder|sparkle|<svg[\s>]/i);
  assert.doesNotMatch(css, /logo-placeholder|sparkle/i);
});

test('the logo is at least 4rem tall and keeps its proportions', () => {
  const rule = css.match(/\n\.logo\s*\{([^}]*)\}/)?.[1] ?? '';
  const height = rule.match(/(?:^|;|\s)height:\s*(\d+(?:\.\d+)?)rem/)?.[1];
  assert.ok(Number(height) >= 4, `logo height ${height}rem`);
  assert.match(rule, /width:\s*auto/);
  assert.doesNotMatch(rule, /aspect-ratio|object-fit:\s*fill/);
});

test('page has the logo, video, box and initial reading', () => {
  assert.match(html, /Fuible/);
  assert.match(html, /<video[^>]*\sautoplay[\s>]/);
  assert.match(html, /<video[^>]*\smuted[\s>]/);
  assert.match(html, /<video[^>]*\splaysinline[\s>]/);
  assert.match(html, /id="reading"[^>]*>It's …</);
  assert.match(css, /object-fit:\s*cover/);
});

test('the on-screen box size comes from the same config value as the sampled fraction', () => {
  // styles.css sizes the box only from --box-fraction, with no fallback number.
  const boxRule = css.match(/\.box\s*\{([^}]*)\}/);
  assert.ok(boxRule, '.box rule exists');
  assert.match(boxRule[1], /width:\s*calc\(var\(--box-fraction\)\s*\*\s*100%\)/);
  assert.doesNotMatch(css, /--box-fraction\s*:/, 'styles.css must not define its own fraction');
  assert.doesNotMatch(css, /var\(--box-fraction\s*,/, 'no fallback value');
  // app.js sets that variable from CONFIG.boxFraction and samples with the same value.
  assert.match(app, /import\s*\{\s*CONFIG\s*\}\s*from\s*'\.\/config\.js'/);
  assert.match(app, /setProperty\(\s*'--box-fraction'\s*,\s*String\(CONFIG\.boxFraction\)\s*\)/);
  assert.match(app, /sampleRegion\([^)]*CONFIG\.boxFraction\s*\)/);
  assert.doesNotMatch(app, /0\.2\b/, 'no hard-coded fraction in app.js');
});

test('the box holds the lower half, filled and cleared apart from the box itself', () => {
  // One empty child inside #box, with no text or label.
  assert.match(html, /<div id="box"[^>]*><div id="corrected" class="corrected"><\/div><\/div>/);
  assert.match(app, /corrected = document\.getElementById\('corrected'\)/);
  // Upper half (the box's own fill) from observed, lower half from colour.
  assert.match(app, /box\.style\.backgroundColor = fill\(result\.observed\)/);
  assert.match(app, /corrected\.style\.backgroundColor = fill\(result\.colour\)/);
  // Both cleared on reset.
  assert.match(app, /box\.style\.backgroundColor = '';\s*corrected\.style\.backgroundColor = '';/);
});

test('the hint starts hidden, below the reading and outside the camera view', () => {
  assert.match(html, /<p id="hint" class="hint" aria-live="polite" hidden><\/p>/);
  // After the reading and its RGB line, after the view's frame has closed.
  assert.match(html, /id="reading"[^>]*>It's …<\/p>\s*<p id="rgb"[^>]*><\/p>\s*<p id="hint"/);
  const frameStart = html.indexOf('<div class="frame">');
  assert.ok(frameStart >= 0 && html.indexOf('id="hint"') > html.indexOf('id="message"'));
  assert.ok(html.indexOf('id="hint"') > html.indexOf('</div>', html.indexOf('id="message"')), 'hint is not inside the view');
  // Hidden with no text whenever nothing is unsure.
  assert.match(app, /hint\.textContent = text;\s*hint\.hidden = !text;/);
});

test('the RGB line starts blank directly under the name and keeps its height', () => {
  assert.match(html, /id="reading"[^>]*>It's …<\/p>\s*<p id="rgb" class="rgb"><\/p>/);
  const rule = css.match(/\n\.rgb\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /min-height:\s*1\.3em/);
  assert.match(rule, /line-height:\s*1\.3;/);
  assert.match(app, /rgb = document\.getElementById\('rgb'\)/);
});

test('the flashlight offer starts hidden in its own row between the hint and the buttons', () => {
  assert.match(html, /<p id="hint"[^>]*><\/p>\s*<div class="offers">\s*<button id="offer" type="button" hidden>[^<]+<\/button>[\s\S]*?<\/div>\s*<div class="controls">/);
  // Its label comes from the config, and the page's text matches it.
  assert.match(app, /offer\.textContent = CONFIG\.flashlight\.offerLabel/);
  const config = read('js/config.js');
  const label = config.match(/offerLabel:\s*'([^']+)'/)?.[1];
  assert.ok(label);
  assert.match(html, new RegExp(`id="offer"[^>]*>${label}<`));
});

test('the calibration controls start hidden in the offers row, labelled from the config', async () => {
  const { CONFIG } = await import('../site/js/config.js');
  const row = html.match(/<div class="offers">([\s\S]*?)<\/div>/)?.[1] ?? '';
  const labels = CONFIG.calibrationPage.labels;
  assert.deepEqual(Object.keys(labels), ['calibrate', 'use-reference', 'cancel-calibration', 'calibrated', 'clear-calibration']);
  for (const [id, label] of Object.entries(labels)) {
    // Hidden, with the config's text, inside the row.
    assert.match(row, new RegExp(`<(button|span) id="${id}"[^>]*\\shidden>${label}</\\1>`), id);
  }
  assert.match(row, /<span id="calibrated" class="status" hidden>/, '"Calibrated" is text, not a button');
  assert.match(app, /for \(const \[id, text\] of Object\.entries\(CONFIG\.calibrationPage\.labels\)\)/);
  // app.js looks each of them up.
  for (const id of Object.keys(labels)) {
    assert.match(app, new RegExp(`getElementById\\('${id}'\\)`), id);
  }
});

test('the footer, after main, has the About control and the GitHub link', () => {
  const footer = html.match(/<\/main>\s*<footer class="site-footer">([\s\S]*?)<\/footer>/)?.[1];
  assert.ok(footer, 'footer directly after main');
  assert.match(footer, /<button id="about-open" type="button" popovertarget="about">About<\/button>/);
  assert.match(footer, /<a id="github" href="https:\/\/github\.com\/schlaus\/fuible">GitHub<\/a>/);
  // An ordinary link: no new window, script or download. A standalone
  // target attribute is refused; popovertarget on the About button is not.
  assert.doesNotMatch(footer, /\starget=|onclick|download|javascript:/i);
});

test('the About popover is native, light-dismissable and has exactly the owner\'s text', () => {
  // popover with no value is "auto": tapping outside and Escape close it.
  const about = html.match(/<div id="about" class="about" popover>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(about, 'auto popover #about');
  const paragraphs = [...about.matchAll(/<p>([^<]*)<\/p>/g)].map((m) => m[1]);
  assert.deepEqual(paragraphs, [
    'Fuible, short for "F U, It\'s BLuE", is a simple web app aimed at resolving disagreements, arguments, marital crises and armed conflicts over what color something is.',
    'Everything runs on your device. Camera pictures are not sent anywhere.',
  ]);
  // A close button and nothing else.
  assert.equal(
    about.replace(/<p>[^<]*<\/p>/g, '').trim(),
    '<button id="about-close" type="button" popovertarget="about" popovertargetaction="hide">Close</button>',
  );
  // Outside main, so it cannot sit between the page's own rows.
  assert.ok(html.indexOf('id="about"') > html.indexOf('</main>'));
  // Needs no script: the native popover attributes do the work.
  assert.doesNotMatch(app, /getElementById\('about|#about/);
});

function assertRelative(url, where) {
  assert.ok(!/^([a-z][a-z0-9+.-]*:|\/)/i.test(url), `${where} loads non-relative URL ${url}`);
}

const GITHUB = 'https://github.com/schlaus/fuible';

test('the page loads only relative URLs; the one outside address is the GitHub link', () => {
  for (const tag of html.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)) {
    for (const m of tag[0].matchAll(/\s(?:src|href)="([^"]*)"/g)) {
      // Exactly one exception: the ordinary GitHub link, which loads nothing.
      if (tag[1] === 'a' && m[1] === GITHUB) continue;
      assertRelative(m[1], 'index.html');
    }
  }
  assert.equal(html.split(GITHUB).length - 1, 1, 'the GitHub address appears once');
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) assertRelative(m[1], 'styles.css');
  for (const m of css.matchAll(/@import\s+['"]([^'"]+)/g)) assertRelative(m[1], 'styles.css');
  for (const file of jsFiles) {
    const source = read(`js/${file}`);
    for (const m of source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      assert.ok(m[1].startsWith('./') || m[1].startsWith('../'), `js/${file} imports ${m[1]}`);
    }
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/, `js/${file} must not send data`);
  }
});
