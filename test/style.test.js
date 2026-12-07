import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../site/${path}`, import.meta.url), 'utf8');

const html = read('index.html');
const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');

// Innermost blocks only, so rules inside @media or @supports are included.
// Nested style rules would escape this, so they are rejected below.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({
  selectors: selectors.split(';').pop().split(',').map((s) => s.trim()),
  properties: body.split(';')
    .filter((d) => d.includes(':'))
    .map((d) => d.slice(0, d.indexOf(':')).trim().toLowerCase()),
  body,
}));

// The last compound selector: the element a rule styles.
const subject = (selector) => selector.split(/\s*[>+~]\s*|\s+/).pop();

const VIEW = /^video(?![\w-])|[.#](view|video|box|corrected)(?![\w-])/;
const SURROUNDINGS = /^(\*|html|:root|body|main)(?![\w-])|\.frame(?![\w-])/;
const ONLY_VIEW = /[.#]view(?![\w-])/;
const BOX = /[.#]box(?![\w-])/;

const rulesFor = (pattern) => rules.filter((r) => r.selectors.some((s) => pattern.test(subject(s))));

function assertNone(pattern, forbidden, what) {
  for (const rule of rulesFor(pattern)) {
    for (const property of rule.properties) {
      assert.doesNotMatch(property, forbidden, `${what}: ${rule.selectors.join(', ')} sets ${property}`);
    }
  }
}

test('the stylesheet has no nested rules this test could miss', () => {
  assert.doesNotMatch(css, /&/);
  assert.doesNotMatch(html, /<style[\s>]|\sstyle=/i, 'all styling lives in styles.css');
  for (const name of [VIEW, SURROUNDINGS, ONLY_VIEW, BOX]) assert.ok(rulesFor(name).length > 0);
});

test('nothing tints, filters or clips the camera colour', () => {
  const forbidden = /^(-webkit-)?(filter|backdrop-filter|mix-blend-mode|background-blend-mode|opacity|mask(-.*)?|clip-path)$/;
  assertNone(VIEW, forbidden, 'view, video or box');
  assertNone(SURROUNDINGS, forbidden, 'surroundings');
});

test('the view, video and box have no ::before or ::after', () => {
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      const target = subject(selector);
      if (VIEW.test(target)) assert.doesNotMatch(target, /::?(before|after)/, selector);
    }
  }
});

test('the view stays an untilted square with no border or padding', () => {
  assertNone(ONLY_VIEW, /^(border|padding)(-.*)?$|^(transform|rotate|scale|translate)$/, 'view');
});

test('the centre box keeps its own fill, square corners and black and white outline', () => {
  assertNone(BOX, /^(background|border)(-.*)?$/, 'box');
  const shadows = rulesFor(BOX).flatMap((r) => [...r.body.matchAll(/box-shadow\s*:\s*([^;]+)/g)]);
  assert.deepEqual(shadows.map((m) => m[1].trim()), ['0 0 0 2px #fff, 0 0 0 4px #000']);
});

// property -> value for every declaration on the elements matching pattern.
const declarations = (pattern) => rulesFor(pattern).flatMap((r) => r.body.split(';')
  .filter((d) => d.includes(':'))
  .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));

test('the centre box keeps its size', () => {
  const box = Object.fromEntries(declarations(BOX));
  assert.equal(box.width, 'calc(var(--box-fraction) * 100%)');
  assert.equal(box['aspect-ratio'], '1 / 1');
  for (const property of ['height', 'padding', 'min-width', 'min-height', 'scale']) {
    assert.equal(box[property], undefined, property);
  }
});

test('the divider is horizontal at mid-height, solid black and white', () => {
  // Exactly these declarations: the lower half, a black line below the middle
  // and a white one above it. No fill (app.js sets it), radius or transparency.
  assert.deepEqual(declarations(/[.#]corrected(?![\w-])/), [
    ['position', 'absolute'],
    ['left', '0'],
    ['right', '0'],
    ['top', '50%'],
    ['bottom', '0'],
    ['border-top', '1px solid #000'],
    ['box-shadow', '0 -1px 0 #fff'],
  ]);
});

test('the header is stacked above the frame, pulled down over it, and takes no pointer events', () => {
  const header = declarations(/\.site-header(?![\w-])/);
  const get = (name) => header.filter(([p]) => p === name).map(([, v]) => v);
  assert.deepEqual(get('position'), ['relative']);
  assert.deepEqual(get('z-index'), ['1']);
  assert.deepEqual(get('pointer-events'), ['none']);
  assert.deepEqual(get('margin-bottom'), ['var(--logo-pull)']);
  const pull = get('--logo-pull')[0] ?? '';
  const rem = Number(pull.match(/^-(\d+(?:\.\d+)?)rem$/)?.[1]);
  assert.ok(rem >= 1.5 && rem <= 1.9, `logo pull ${pull}`);
  // Nothing else is positioned above the view or given a z-index.
  assertNone(VIEW, /^z-index$/, 'view, video or box');
  assertNone(/\.frame(?![\w-])/, /^(z-index|position)$/, 'frame');
});

test('the hint sits in the page flow and cannot tint or cover the camera view', () => {
  const HINT = /[.#]hint(?![\w-])/;
  assert.ok(rulesFor(HINT).length > 0, '.hint rule exists');
  // No positioning (so it cannot overlay the view), no fill, blending or filters.
  assertNone(HINT, /^(position|inset|top|left|right|bottom|z-index|transform|translate|margin-top)$/, 'hint');
  assertNone(HINT, /^(background(-.*)?|filter|backdrop-filter|mix-blend-mode|opacity)$/, 'hint');
  // Hidden keeps its line, so the buttons do not jump when the hint comes and goes.
  const hidden = rules.find((r) => r.selectors.includes('.hint[hidden]'));
  assert.ok(hidden, '.hint[hidden] rule exists');
  assert.match(hidden.body, /visibility:\s*hidden/);
  assert.match(Object.fromEntries(declarations(HINT))['min-height'] ?? '', /em$/);
});

test('the frame leaves room for the hint on short screens', () => {
  const frame = rulesFor(/\.frame(?![\w-])/).flatMap((r) => [...r.body.matchAll(/calc\(100d?vh - (\d+(?:\.\d+)?)rem\)/g)]);
  assert.ok(frame.length >= 1);
  for (const m of frame) assert.ok(Number(m[1]) >= 21.5, `frame height term ${m[0]}`);
});

test('the offer row keeps a button height while empty and sits in the page flow', () => {
  const OFFERS = /\.offers(?![\w-])/;
  const row = Object.fromEntries(declarations(OFFERS));
  assert.equal(row['min-height'], '2.75rem');
  assert.equal(row.display, 'flex');
  assert.equal(row['flex-wrap'], 'wrap', 'a later second button wraps instead of overflowing');
  assertNone(OFFERS, /^(position|inset|top|left|right|bottom|z-index|transform|translate)$/, 'offers');
  // The offer button looks like the other buttons and is not given a display
  // value, so its hidden attribute keeps working.
  const button = rules.filter((r) => r.selectors.some((s) => /^\.offers button/.test(s)));
  assert.ok(button.some((r) => /min-height:\s*2\.75rem/.test(r.body)));
  for (const r of button) assert.doesNotMatch(r.body, /display\s*:/);
});

test('the "Calibrated" text keeps its hidden attribute working and stays in the flow', () => {
  const STATUS = /\.status(?![\w-])/;
  assert.ok(rulesFor(STATUS).length > 0, '.status rule exists');
  assertNone(STATUS, /^(display|position|inset|top|left|right|bottom|z-index|transform|translate)$/, 'status');
});

test('no external fonts or files are loaded', () => {
  assert.doesNotMatch(css, /@import|@font-face|url\(|image-set\(/i);
  assert.doesNotMatch(html, /<(image|use|iframe|object|embed|picture|source)[\s>/]/i);
  // Exactly one image: the owner's logo, from the site itself.
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  assert.equal(imgs.length, 1);
  assert.match(imgs[0], /\ssrc="svg\/fuible-logo\.svg"/);
  // Every tag except links (<a>, which the browser does not load) loads only these.
  const tags = [...html.matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)];
  const loaded = tags.filter((t) => t[1].toLowerCase() !== 'a')
    .flatMap((t) => [...t[0].matchAll(/\s(?:src|href|srcset|poster|data|action|formaction)="([^"]*)"/gi)].map((m) => m[1]));
  assert.deepEqual(loaded.sort(), ['js/app.js', 'styles.css', 'svg/fuible-logo.svg']);
});

test('the only outside address is the GitHub link', () => {
  const links = [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => m[0]);
  assert.deepEqual(links.map((a) => a.match(/\shref="([^"]*)"/)?.[1]), ['https://github.com/schlaus/fuible']);
  // No other absolute or protocol-relative address anywhere in the page or stylesheet.
  const addresses = [...html.matchAll(/(?:[a-z][a-z0-9+.-]*:)?\/\/[^\s"'<>)]+/gi)].map((m) => m[0]);
  assert.deepEqual(addresses, ['https://github.com/schlaus/fuible']);
  assert.doesNotMatch(css, /[a-z][a-z0-9+.-]*:\/\/|\/\/[a-z0-9]/i);
});

// WCAG contrast ratio of two #rrggbb colours.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('main text and button labels have a contrast of at least 4.5:1', () => {
  // Merge the declarations of every rule whose selector list contains `selector` exactly.
  const colours = (...selectors) => {
    const out = {};
    for (const selector of selectors) {
      for (const r of rules.filter((x) => x.selectors.includes(selector))) {
        for (const d of r.body.split(';')) {
          const i = d.indexOf(':');
          if (i < 0) continue;
          const property = d.slice(0, i).trim();
          const value = d.slice(i + 1).trim();
          if (property === 'color') out.color = value;
          if (/^background(-color)?$/.test(property) && /^#[0-9a-f]{6}$/i.test(value)) out.background = value;
        }
      }
    }
    return out;
  };
  const pairs = {
    'page text': colours('body'),
    'frame': { color: colours('body').color, background: colours('.frame').background },
    'controls button': colours('.controls button'),
    'shades button': colours('.shades button'),
    'offers button': colours('.offers button'),
    'switched-on button': colours('.controls button[aria-pressed="true"]'),
    'disabled button': colours('.controls button:disabled'),
    'about popover': colours('.about'),
    'about button': colours('.about button'),
  };
  for (const [name, { color, background }] of Object.entries(pairs)) {
    assert.match(color ?? '', /^#[0-9a-f]{6}$/i, `${name} text colour`);
    assert.match(background ?? '', /^#[0-9a-f]{6}$/i, `${name} background`);
    assert.ok(contrast(color, background) >= 4.5, `${name}: ${color} on ${background} is ${contrast(color, background).toFixed(2)}`);
  }
});

const BUTTONS = ['.controls button', '.shades button', '.offers button', '.about button'];
const bodyOf = (selector) => rules.filter((r) => r.selectors.includes(selector)).map((r) => r.body).join(';');

test('the body is plain: no background image or dot pattern', () => {
  const body = bodyOf('body');
  assert.doesNotMatch(body, /background-image|background-size|gradient/);
  assert.match(body, /background-color:\s*#[0-9a-f]{6}/i);
});

test('buttons are navy-outlined glossy pills over a solid colour', () => {
  for (const selector of BUTTONS) {
    const all = bodyOf(selector);
    assert.match(all, /border-radius:\s*999px/, `${selector} pill corners`);
    const border = all.match(/border:\s*(\d+)px solid #0B2F7A/i);
    assert.ok(border && Number(border[1]) >= 3, `${selector} thick navy border`);
    assert.match(all, /box-shadow:[^;]*0 0 0 3px #0B2F7A/i, `${selector} thin offset rim`);
    assert.match(all, /background-color:\s*#[0-9a-f]{6}/i, `${selector} solid colour`);
    assert.match(all, /background-image:[^;]*linear-gradient/, `${selector} gloss gradient`);
    assert.match(all, /background-image:[^;]*rgba\(255, 255, 255/, `${selector} highlight`);
  }
});

test('label contrast holds at both ends of every button gradient', () => {
  for (const selector of [...BUTTONS, '.controls button[aria-pressed="true"]']) {
    const all = bodyOf(selector);
    const color = [...all.matchAll(/(?:^|[;\s])color:\s*(#[0-9a-f]{6})/gi)].pop()?.[1] ?? '#00194c';
    const image = all.match(/background-image:([^;]*)/g)?.pop() ?? '';
    const ends = image.match(/#[0-9a-f]{6}/gi) ?? [];
    assert.ok(ends.length >= 2, `${selector} gradient ends`);
    for (const end of ends) assert.ok(contrast(color, end) >= 4.5, `${selector}: ${color} on ${end}`);
  }
});

test('pressed and disabled buttons differ from enabled ones', () => {
  const pressed = bodyOf('.controls button[aria-pressed="true"]');
  const disabled = bodyOf('.controls button:disabled');
  assert.match(pressed, /background-color:\s*#0B2F7A/i);
  assert.match(pressed, /translate:/);
  assert.match(disabled, /dashed/);
  assert.match(disabled, /background-image:\s*none/);
  assert.match(bodyOf('.shades button:disabled'), /dashed/);
});

test('the closed About popover stays hidden: no display value outside its open state', () => {
  const ABOUT = /[.#]about(?![\w-])|\[popover\]/;
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      const target = subject(selector);
      if (ABOUT.test(target) && !/:popover-open/.test(target)) {
        assert.doesNotMatch(rule.body, /(^|;|\s)display\s*:/, `${selector} sets display`);
      }
    }
  }
  assert.ok(rulesFor(/[.#]about(?![\w-])/).length > 0, '.about rule exists');
});
