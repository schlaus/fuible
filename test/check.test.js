// Check mode (site/js/check.js): the saved result, its text format, replay, and the
// controls against a fake document, storage and clipboard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import {
  snapshot, toReading, replay, formatRecord, formatReport, parseReport, startCheck,
  TRUE_COLOURS, STORAGE_KEY, FORMAT_VERSION, SIGNIFICANT, LABELS,
} from '../site/js/check.js';
import { createPipeline, chooseReading } from '../site/js/pipeline.js';
import { classifyColour, nameColour } from '../site/js/naming.js';
import { judgeConfidence } from '../site/js/confidence.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb } from '../site/js/color.js';

// ---- synthetic pipeline readings (as in test/pipeline.test.js) -----------------------

const { window: WINDOW } = CONFIG.frames;
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];
const PALE_PINK = [0.7, 0.45, 0.5];

/** RGBA pixels: a `share` of them `surface`, the rest cycling through `background`. */
function mixed(surface, share, background = VARIED, count = 64 * 64) {
  const data = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const isSurface = Math.floor((i + 1) * share) > Math.floor(i * share);
    const lin = isSurface ? surface : background[i % background.length];
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(linearToSrgb(lin[c]));
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** A window of frames of `surface` in the box; slight frame-to-frame change gives noise. */
function readingOf(surface, { share = 0.3, calibration = null } = {}) {
  const pipeline = createPipeline(CONFIG);
  if (calibration) pipeline.setCalibration(calibration);
  for (let i = 0; i < WINDOW; i++) {
    const wobble = 1 + ((i % 3) - 1) * 0.004;
    pipeline.addFrame(mixed(surface.map((c) => c * wobble), 1, VARIED, 16 * 16), mixed(surface, share));
  }
  return pipeline.reading();
}

// A held flashlight comparison, made the way app.js heldReading makes it.
const held = (measured, colour, noise) => ({
  ...measured, colour, noise,
  stats: { ...measured.stats, calibrated: true, compared: true },
  alternative: null,
});

// A camera whose track reports lockable exposure and white balance, and settings.
const TRACK = {
  getCapabilities: () => ({ exposureMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'], torch: [true, false] }),
  getSettings: () => ({
    facingMode: 'environment', whiteBalanceMode: 'continuous', colorTemperature: 4600,
    exposureMode: 'continuous', exposureTime: 33.33333, exposureCompensation: 0, iso: 250, width: 640,
  }),
  applyConstraints: async () => {},
};
const CAMERA = { torchOn: true, torchAvailable: true, stream: { getVideoTracks: () => [TRACK] } };

/** What the page's code says about a reading, done as app.js does it. */
function onPage(measured, level) {
  const shown = chooseReading(measured, level);
  const classification = classifyColour(shown.colour, level, { noise: shown.noise });
  return {
    name: nameColour(shown.colour, level, { noise: shown.noise }),
    reason: judgeConfidence(shown, classification, { level }).reason,
  };
}

/** Snapshot, a full report, parsed back; the one record. */
function roundTrip(measured, level = 1, hintReason = null) {
  const record = { ...snapshot({ measured, level, hintReason, camera: CAMERA }, new Date('2026-12-08T10:00:00Z')), t: 'White', thing: 'paper' };
  const text = formatReport([record], { date: new Date('2026-12-08T11:00:00Z'), userAgent: 'Mozilla/5.0 (Linux; Android 14) Test' });
  const parsed = parseReport(text);
  assert.equal(parsed.version, FORMAT_VERSION);
  assert.equal(parsed.date, '2026-12-08T11:00:00.000Z');
  assert.equal(parsed.userAgent, 'Mozilla/5.0 (Linux; Android 14) Test');
  assert.equal(parsed.records.length, 1);
  assert.deepEqual(parsed.records[0], record, 'parsed back unchanged');
  return { record, parsed: parsed.records[0], text };
}

function assertReplays(measured, level = 1) {
  const page = onPage(measured, level);
  const { record, parsed } = roundTrip(measured, level);
  assert.equal(record.name, page.name, 'the shown name is recorded');
  assert.equal(record.judged, page.reason, 'the judged reason is recorded');
  assert.deepEqual(replay(parsed), { name: page.name, reason: page.reason }, 'replay gives the same name and reason');
  return { record, parsed, page };
}

// ---- (1) record, format, parse, replay --------------------------------------------

test('a sure colour replays to the same name and no reason', () => {
  const candidates = [[0.75, 0.03, 0.03], [0.03, 0.05, 0.6], [0.04, 0.5, 0.06], [0.8, 0.7, 0.04]];
  const sure = candidates.map((c) => readingOf(c)).find((r) => onPage(r, 1).reason === null);
  assert.ok(sure, 'one of the candidates is read as sure');
  const { record } = assertReplays(sure);
  assert.equal(record.judged, null);
  // Every shade level gives the same name and reason again.
  for (const level of [2, 3]) {
    const { parsed } = roundTrip(sure, level);
    assert.deepEqual(replay(parsed), onPage(sure, level), `level ${level}`);
  }
});

test('a reading with an alternative light estimate keeps it, recorded before chooseReading', () => {
  const measured = readingOf(PALE_PINK);
  assert.ok(measured.alternative, 'the pipeline offers an alternative here');
  const { record } = assertReplays(measured);
  assert.ok(record.a, 'alternative recorded');
  // The measured colour, not the chosen one, so the choice is replayed too.
  const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) <= Math.abs(b[i]) * 1e-5 + 1e-12);
  assert.ok(near(record.c, [measured.colour.r, measured.colour.g, measured.colour.b]));
  assert.ok(near(record.a.c, [measured.alternative.colour.r, measured.alternative.colour.g, measured.alternative.colour.b]));
  assert.ok(near(record.a.g, measured.alternative.gains));
  assert.ok(near(record.a.n, measured.alternative.noise));
  assert.ok(near(record.st.g, measured.stats.gains));
});

test('a calibrated reading replays with its calibration', () => {
  const measured = readingOf([0.5, 0.45, 0.35], { calibration: [0.9, 1, 1.25] });
  assert.equal(measured.stats.calibrated, true);
  const { record } = assertReplays(measured);
  assert.equal(record.st.cb, true);
  assert.equal(record.st.cp, false);
  assert.deepEqual(record.st.g, [0.9, 1, 1.25]);
});

test('a held flashlight-comparison reading replays as compared', () => {
  const live = readingOf([0.3, 0.32, 0.36]);
  const measured = held(live, { r: 40, g: 150, b: 60 }, [0.002, 0.002, 0.002]);
  const { record } = assertReplays(measured);
  assert.equal(record.st.cb, true);
  assert.equal(record.st.cp, true);
  assert.equal(record.a, null);
  assert.deepEqual(record.c, [40, 150, 60]);
  // Without the compared mark a grey-ish held colour could get the 'dim' check:
  // the flag must survive the text.
  assert.equal(toReading(record).stats.compared, true);
});

test('borderline readings still replay: the numbers keep enough digits', () => {
  // Readings with a not-sure reason, at each level, across a range of pale colours.
  const surfaces = [PALE_PINK, [0.8, 0.78, 0.7], [0.6, 0.62, 0.7], [0.35, 0.35, 0.36], [0.9, 0.85, 0.85]];
  let unsure = 0;
  for (const surface of surfaces) {
    for (const share of [0.3, 1]) {
      const measured = readingOf(surface, { share });
      for (const level of [1, 2, 3]) {
        const { parsed, page } = assertReplays(measured, level);
        if (page.reason) unsure += 1;
        assert.deepEqual(replay(parsed), page);
      }
    }
  }
  assert.ok(unsure > 0, 'some of them are unsure, so a reason is replayed too');
  assert.ok(SIGNIFICANT >= 4);
});

test('a record holds the page and camera state, in one compact line without pixels', () => {
  const measured = readingOf(PALE_PINK);
  const record = snapshot({ measured, level: 2, hintReason: 'surface', camera: CAMERA });
  assert.equal(record.level, 2);
  assert.equal(record.hint, 'surface', 'the shown hint reason');
  assert.deepEqual(record.torch, [true, true]);
  assert.equal(record.lock, true);
  assert.deepEqual(record.cam, { fm: 'environment', wb: 'continuous', ct: 4600, em: 'continuous', et: 33.3333, ec: 0, iso: 250 });
  assert.match(record.at, /^\d{4}-\d\d-\d\dT/);
  const line = formatRecord({ ...record, t: 'Pink', thing: 'pale pink towel' });
  assert.ok(!line.includes('\n'), 'one line');
  assert.ok(line.length < 600, `a dozen fit in one message (${line.length} characters)`);
  // Numbers only: no array longer than three values (no pixels).
  const arrays = [];
  JSON.parse(line, (key, value) => {
    if (Array.isArray(value)) arrays.push(value.length);
    return value;
  });
  assert.ok(arrays.every((n) => n <= 3), `array lengths ${arrays}`);
  // No camera: still a record, with nothing invented.
  const bare = snapshot({ measured, level: 1, hintReason: null });
  assert.deepEqual(bare.torch, [false, false]);
  assert.equal(bare.lock, false);
  assert.deepEqual(bare.cam, {});
  // No reading: nothing to record.
  assert.equal(snapshot({ measured: null, level: 1 }), null);
});

test('the report parser skips lines that are not part of it', () => {
  const record = snapshot({ measured: readingOf(PALE_PINK), level: 1, hintReason: null });
  const text = `Here you go\n\n${formatReport([record, record], { userAgent: 'UA' })}\n\nthanks`;
  const parsed = parseReport(text.replace(/\n/g, '\r\n'));
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.userAgent, 'UA');
});

// ---- fake document, storage, clipboard ------------------------------------------------

function fakeDocument() {
  const created = [];
  const element = (tag) => {
    const listeners = {};
    const el = {
      tag, id: '', className: '', textContent: '', hidden: false, disabled: false, type: '', value: '',
      children: [], attributes: {}, selected: false,
      append(...children) { this.children.push(...children); },
      setAttribute(name, value) { this.attributes[name] = String(value); },
      addEventListener(type, listener) { (listeners[type] ??= []).push(listener); },
      click() { return Promise.all((this.disabled ? [] : listeners.click ?? []).map((f) => f())); },
      focus() {},
      select() { this.selected = true; },
    };
    created.push(el);
    return el;
  };
  const main = { tag: 'main', children: [], append(...c) { this.children.push(...c); } };
  const body = { tag: 'body', children: [], append(...c) { this.children.push(...c); } };
  return {
    created, main, body,
    createElement: element,
    querySelector: (selector) => (selector === 'main' ? main : null),
  };
}

const all = (node) => [node, ...(node.children ?? []).flatMap(all)];
const byId = (doc, id) => all(doc.main).find((el) => el.id === id);
const colourButton = (doc, name) => all(doc.main).find((el) => el.className === 'check-colour' && el.textContent === name);

function fakeStorage() {
  const map = new Map();
  const calls = [];
  return {
    map, calls,
    getItem(key) { calls.push(['get', key]); return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { calls.push(['set', key]); map.set(key, String(value)); },
  };
}

const TIMERS = { setInterval: () => 1, clearInterval: () => {} };

function checkPage({ storage = fakeStorage(), clipboard, measured = readingOf(PALE_PINK), confirm = () => true } = {}) {
  const doc = fakeDocument();
  const page = { measured, level: 1, hintReason: null, camera: CAMERA };
  const check = startCheck({
    search: '?check', state: () => page, document: doc, storage, clipboard, timers: TIMERS,
    userAgent: 'Test UA', confirm, now: () => new Date('2026-12-08T12:00:00Z'),
  });
  return { doc, page, check, storage, el: (id) => byId(doc, id) };
}

// ---- (2) without ?check ---------------------------------------------------------------

test('without ?check nothing is added to the page and nothing is stored', () => {
  for (const search of ['', '?', '?checked=1', '?x=check']) {
    const doc = fakeDocument();
    const storage = fakeStorage();
    let timers = 0;
    const result = startCheck({
      search, state: () => ({ measured: readingOf(PALE_PINK), level: 1 }), document: doc, storage,
      timers: { setInterval: () => { timers += 1; } },
    });
    assert.equal(result, null, search);
    assert.equal(doc.created.length, 0, `${search}: no elements`);
    assert.equal(doc.main.children.length + doc.body.children.length, 0);
    assert.deepEqual(storage.calls, [], `${search}: storage untouched`);
    assert.equal(timers, 0);
  }
  // ?check, alone or with other parameters, turns it on.
  for (const search of ['?check', '?check=1', '?a=b&check']) {
    const doc = fakeDocument();
    assert.ok(startCheck({ search, state: () => null, document: doc, storage: fakeStorage(), timers: TIMERS }), search);
    assert.equal(doc.main.children.length, 1);
  }
});

test('app.js only hands its state and the address to check.js', () => {
  const app = readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /import \{ startCheck \} from '\.\/check\.js';/);
  const call = app.match(/startCheck\(\{[\s\S]*?\}\);/)?.[0] ?? '';
  assert.match(call, /search: location\.search/);
  assert.match(call, /state: \(\) => \(\{ measured: lastMeasured, level, hintReason, camera \}\)/);
  assert.equal(app.split('startCheck').length - 1, 2, 'imported and called once');
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /check/i, 'index.html is unchanged for normal visitors');
});

// ---- (3) the controls -------------------------------------------------------------------

test('the controls: Record, the eleven true colours, a thing name, Cancel and the result buttons', () => {
  const { doc, el } = checkPage();
  assert.equal(doc.main.children.length, 1);
  assert.equal(TRUE_COLOURS.length, 11);
  for (const name of TRUE_COLOURS) assert.ok(colourButton(doc, name), name);
  for (const id of ['check-record', 'check-cancel', 'check-delete', 'check-clear', 'check-copy', 'check-thing', 'check-count', 'check-report']) {
    assert.ok(el(id), id);
  }
  assert.equal(el('check-ask').hidden, true, 'the question waits for Record');
  assert.equal(el('check-report').hidden, true);
  assert.equal(el('check-count').textContent, `${LABELS.title}: 0 saved`);
  for (const button of all(doc.main).filter((x) => x.tag === 'button')) assert.equal(button.type, 'button');
});

test('Record is disabled while there is no reading', () => {
  const { page, check, el } = checkPage({ measured: null });
  assert.equal(el('check-record').disabled, true);
  page.measured = readingOf(PALE_PINK);
  check.refresh();
  assert.equal(el('check-record').disabled, false);
});

test('Record keeps the reading as it was at the tap; choosing the true colour saves it', async () => {
  const first = readingOf(PALE_PINK);
  const later = readingOf([0.04, 0.5, 0.06]);
  const { doc, page, check, storage, el } = checkPage({ measured: first });
  await el('check-record').click();
  assert.equal(el('check-ask').hidden, false, 'asks what it really is');
  assert.equal(el('check-record').disabled, true);
  // The reading moves on while the owner answers.
  page.measured = later;
  page.level = 3;
  page.hintReason = 'close';
  el('check-thing').value = '  pale   pink towel ';
  await colourButton(doc, 'Pink').click();
  const [saved] = check.records();
  assert.equal(saved.t, 'Pink');
  assert.equal(saved.thing, 'pale pink towel');
  assert.deepEqual(saved, { ...snapshot({ measured: first, level: 1, hintReason: null, camera: CAMERA }, new Date('2026-12-08T12:00:00Z')), t: 'Pink', thing: 'pale pink towel' });
  assert.equal(el('check-ask').hidden, true);
  assert.equal(el('check-count').textContent, `${LABELS.title}: 1 saved`);
  assert.deepEqual(JSON.parse(storage.map.get(STORAGE_KEY)), [saved], 'kept in storage');
});

test('Cancel saves nothing', async () => {
  const { doc, check, el, storage } = checkPage();
  await el('check-record').click();
  await el('check-cancel').click();
  assert.equal(el('check-ask').hidden, true);
  assert.equal(check.records().length, 0);
  assert.equal(storage.map.has(STORAGE_KEY), false);
  await colourButton(doc, 'Red').click();
  assert.equal(check.records().length, 0, 'a colour without a Record tap saves nothing');
});

test('saved results survive a reload; Delete last and Clear all remove them', async () => {
  const storage = fakeStorage();
  const one = checkPage({ storage });
  for (const name of ['White', 'Grey', 'Black']) {
    await one.el('check-record').click();
    await colourButton(one.doc, name).click();
  }
  const two = checkPage({ storage });
  assert.deepEqual(two.check.records().map((r) => r.t), ['White', 'Grey', 'Black']);
  assert.equal(two.el('check-count').textContent, `${LABELS.title}: 3 saved`);
  await two.el('check-delete').click();
  assert.deepEqual(checkPage({ storage }).check.records().map((r) => r.t), ['White', 'Grey']);

  // Clear all asks first; a no keeps everything.
  const keep = checkPage({ storage, confirm: () => false });
  await keep.el('check-clear').click();
  assert.equal(keep.check.records().length, 2);
  const clear = checkPage({ storage });
  await clear.el('check-clear').click();
  assert.equal(clear.check.records().length, 0);
  assert.equal(checkPage({ storage }).check.records().length, 0);
  assert.equal(clear.el('check-delete').disabled, true);
  assert.equal(clear.el('check-copy').disabled, true);
});

test('without usable storage the results are kept for the visit', async () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  for (const storage of [broken, null]) {
    const { doc, check, el } = checkPage({ storage });
    await el('check-record').click();
    await colourButton(doc, 'Blue').click();
    assert.deepEqual(check.records().map((r) => r.t), ['Blue']);
  }
  // Garbage in storage is ignored.
  const garbage = fakeStorage();
  garbage.map.set(STORAGE_KEY, '{not json');
  assert.equal(checkPage({ storage: garbage }).check.records().length, 0);
});

test('Copy writes the report to the clipboard', async () => {
  const written = [];
  const { doc, check, el } = checkPage({ clipboard: { writeText: async (text) => { written.push(text); } } });
  await el('check-record').click();
  await colourButton(doc, 'Pink').click();
  await el('check-copy').click();
  assert.equal(written.length, 1);
  const parsed = parseReport(written[0]);
  assert.equal(parsed.userAgent, 'Test UA');
  assert.equal(parsed.date, '2026-12-08T12:00:00.000Z');
  assert.deepEqual(parsed.records, check.records());
  assert.deepEqual(replay(parsed.records[0]), { name: parsed.records[0].name, reason: parsed.records[0].judged });
  assert.equal(el('check-status').textContent, LABELS.copied);
  assert.equal(el('check-report').hidden, true);
});

test('when the clipboard fails, the report is shown as selectable text', async () => {
  const failing = [
    { writeText: async () => { throw new Error('NotAllowedError'); } },
    {},
    null, // no clipboard at all
  ];
  for (const clipboard of failing) {
    const { doc, check, el } = checkPage({ clipboard });
    await el('check-record').click();
    await colourButton(doc, 'Grey').click();
    await el('check-copy').click();
    const report = el('check-report');
    assert.equal(report.hidden, false);
    assert.equal(report.readOnly, true);
    assert.equal(report.selected, true, 'selected, ready to copy');
    assert.deepEqual(parseReport(report.value).records, check.records());
    assert.equal(el('check-status').textContent, LABELS.copyFailed);
  }
});

test('phone-check takes a check-<size> picture with one result saved, at every size', () => {
  const py = readFileSync(new URL('../pm/recipes/phone-check.py', import.meta.url), 'utf8');
  const fn = py.match(/def check_check_mode\([\s\S]*?\n\ndef /)?.[0] ?? '';
  assert.match(fn, /page\.goto\(url \+ "\?check"\)/);
  assert.match(fn, /page\.click\("#check-record"\)/);
  assert.match(fn, /1 saved/);
  assert.match(fn, /save\(page, where, f"check-\{width\}x\{height\}\.png", full_page=True\)/);
  assert.match(py, /for width, height in SIZES:\s*\n\s*run_checked\(f"check \{width\}x\{height\}",\s*\n\s*partial\(check_check_mode,/);
});

// ---- (4) no network --------------------------------------------------------------------

test('no module in site/js makes a network request', () => {
  const dir = new URL('../site/js/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  assert.ok(files.includes('check.js'));
  const network = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|RTCPeerConnection|new\s+Image\s*\(|navigator\.share|\.src\s*=|window\.open\s*\(|location\.(href|assign|replace)\s*[=(]|<form/;
  for (const file of files) {
    const source = readFileSync(new URL(file, dir), 'utf8');
    assert.doesNotMatch(source, network, `js/${file}`);
    for (const m of source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      assert.ok(m[1].startsWith('./'), `js/${file} imports ${m[1]}`);
    }
  }
});
