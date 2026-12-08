// Check mode, only with ?check in the page address: the owner saves what Fuible
// said about a real thing, says what colour it really is, and copies all saved
// results as text to send in a message. Nothing is sent automatically, and the
// text holds numbers only (no pictures or pixels).
//
// Each saved result is the reading as measured at the tap, BEFORE chooseReading
// (pipeline.js), plus what was shown, so replay() can repeat the name and the
// not-sure reason in a test: chooseReading, then classifyColour, then
// judgeConfidence, at the recorded shade level.
//
// Report: a header line "fuible-check <version> <date> <user agent>", then one
// compact JSON line per result. Keys (numbers to SIGNIFICANT digits):
//   at     time of the tap
//   t      the true colour the owner picked; thing: optional short name
//   level  shade level; name: name shown; hint: not-sure reason shown (held, or
//          null); judged: the reason judged for this reading at the tap
//   o, c   observed and corrected colour [r, g, b] (sRGB 0-255)
//   n      noise [r, g, b]
//   a      alternative light estimate {c, n, g} or null
//   st     stats: f frames, rj rejected, cl clipped, dk dark fraction,
//          ir light-estimate reliability, g gains, cb calibrated, cp compared
//          (a held flashlight comparison)
//   torch  [on, available]; lock: the camera can be locked
//   cam    the video track's settings when reported: fm facing mode,
//          wb white balance mode, ct colour temperature, em exposure mode,
//          et exposure time, ec exposure compensation, iso
// Saved results live in localStorage on this device only; the page works on
// without it (they are then lost on reload).

import { chooseReading } from './pipeline.js';
import { classifyColour, nameColour } from './naming.js';
import { judgeConfidence } from './confidence.js';
import { lockSupported, videoTrackOf } from './camera.js';
import { PALETTE } from './palette.js';

export const FORMAT_VERSION = 1;
export const HEADER = 'fuible-check';
export const STORAGE_KEY = 'fuible-check';
/** Enough that a replay does not flip a borderline name (at least 4 required). */
export const SIGNIFICANT = 6;
/** The eleven base names, for "What is it really?". */
export const TRUE_COLOURS = [...new Set(PALETTE[1].map((entry) => entry.name))];
const THING_LENGTH = 40;
/** How often Record is enabled or disabled to follow the reading. */
const REFRESH_MS = 250;

/** Provisional wording: replace once the owner settles it. */
export const LABELS = {
  title: 'Check mode',
  record: 'Record',
  ask: 'What is it really?',
  thing: 'What is it? (optional)',
  cancel: 'Cancel',
  deleteLast: 'Delete last',
  clearAll: 'Clear all',
  copy: 'Copy results',
  copied: 'Copied. Paste it into a message.',
  copyFailed: 'Copy did not work. Select the text below and copy it.',
  clearConfirm: 'Delete all saved results?',
};

const round = (x) => (typeof x === 'number' && Number.isFinite(x) ? Number(x.toPrecision(SIGNIFICANT)) : null);
const triple = (v) => {
  if (Array.isArray(v)) return v.slice(0, 3).map(round);
  if (v && typeof v === 'object') return [round(v.r), round(v.g), round(v.b)];
  return null;
};
const rgb = (v) => (Array.isArray(v) ? { r: v[0], g: v[1], b: v[2] } : null);

/** The track's settings that matter for colour, where the browser reports them. */
function cameraSettings(track) {
  let settings = null;
  try {
    settings = track?.getSettings?.() ?? null;
  } catch {
    settings = null;
  }
  if (!settings) return {};
  const keys = {
    fm: 'facingMode', wb: 'whiteBalanceMode', ct: 'colorTemperature', em: 'exposureMode',
    et: 'exposureTime', ec: 'exposureCompensation', iso: 'iso',
  };
  const out = {};
  for (const [short, key] of Object.entries(keys)) {
    const value = settings[key];
    if (typeof value === 'string') out[short] = value;
    else if (typeof value === 'number' && Number.isFinite(value)) out[short] = round(value);
  }
  return out;
}

/**
 * A result from the page's state at the tap, or null without a reading.
 * @param {{measured: object|null, level: number, hintReason: string|null, camera?: object}} state
 *   measured: the reading before chooseReading (app.js lastMeasured)
 */
export function snapshot(state, at = new Date()) {
  const measured = state?.measured;
  if (!measured?.colour || !measured?.observed) return null;
  const { level } = state;
  const shown = chooseReading(measured, level);
  const s = measured.stats ?? {};
  const alt = measured.alternative;
  const camera = state.camera;
  const track = videoTrackOf(camera?.stream);
  return {
    at: at.toISOString(),
    t: null,
    thing: '',
    level,
    name: nameColour(shown.colour, level, { noise: shown.noise }),
    hint: state.hintReason ?? null,
    judged: judgeConfidence(shown, classifyColour(shown.colour, level, { noise: shown.noise }), { level }).reason,
    o: triple(measured.observed),
    c: triple(measured.colour),
    n: triple(measured.noise),
    a: alt?.colour ? { c: triple(alt.colour), n: triple(alt.noise), g: triple(alt.gains) } : null,
    st: {
      f: round(s.frames),
      rj: round(s.rejectedFraction),
      cl: round(s.clippedFraction),
      dk: round(s.darkFraction),
      ir: round(s.illuminantReliability),
      g: triple(s.gains),
      cb: s.calibrated === true,
      cp: s.compared === true,
    },
    torch: [camera?.torchOn === true, camera?.torchAvailable === true],
    lock: lockSupported(track),
    cam: cameraSettings(track),
  };
}

/** The reading a result was taken from, shaped like createPipeline().reading(). */
export function toReading(record) {
  const st = record.st ?? {};
  return {
    observed: rgb(record.o),
    colour: rgb(record.c),
    noise: record.n,
    alternative: record.a ? { colour: rgb(record.a.c), noise: record.a.n, gains: record.a.g } : null,
    stats: {
      frames: st.f,
      rejectedFraction: st.rj,
      clippedFraction: st.cl,
      darkFraction: st.dk,
      illuminantReliability: st.ir,
      gains: st.g,
      calibrated: st.cb === true,
      compared: st.cp === true,
    },
  };
}

/** The name and not-sure reason the page's code gives a result's reading now. */
export function replay(record) {
  const shown = chooseReading(toReading(record), record.level);
  const classification = classifyColour(shown.colour, record.level, { noise: shown.noise });
  return {
    name: classification.name,
    reason: judgeConfidence(shown, classification, { level: record.level }).reason,
  };
}

/** One line per result. */
export const formatRecord = (record) => JSON.stringify(record);

/** The text the owner copies. */
export function formatReport(records, { date = new Date(), userAgent = '' } = {}) {
  const header = `${HEADER} ${FORMAT_VERSION} ${date.toISOString()} ${userAgent}`.trim();
  return [header, ...records.map(formatRecord)].join('\n');
}

/** Back from report text (as pasted, with stray blank or other lines skipped). */
export function parseReport(text) {
  let version = null;
  let date = null;
  let userAgent = '';
  const records = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    const header = line.match(/^fuible-check (\d+) (\S+) ?(.*)$/);
    if (header) {
      [, version, date, userAgent] = header;
      version = Number(version);
    } else if (line.startsWith('{')) {
      records.push(JSON.parse(line));
    }
  }
  return { version, date, userAgent, records };
}

/** localStorage, or a list in memory where it is unavailable. */
function createStore(storage) {
  let memory = [];
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((r) => r && typeof r === 'object') : [];
    } catch {
      return memory;
    }
  };
  memory = read();
  return {
    load: () => [...memory],
    save(records) {
      memory = [...records];
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(memory));
      } catch {
        // Full or blocked: kept for this visit only.
      }
    },
  };
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // some browsers throw when storage is blocked
  }
}

/**
 * Add the check-mode controls when `search` has ?check; otherwise do nothing and
 * return null.
 * @param {object} options
 *   search: the page address's query (location.search)
 *   state: () => {measured, level, hintReason, camera} from app.js
 *   document, storage, clipboard, timers, userAgent, confirm, now: injectable
 */
export function startCheck({
  search = '',
  state,
  document = globalThis.document,
  storage,
  clipboard = globalThis.navigator?.clipboard,
  timers = globalThis,
  userAgent = globalThis.navigator?.userAgent ?? '',
  confirm = globalThis.confirm,
  now = () => new Date(),
} = {}) {
  if (!new URLSearchParams(search).has('check')) return null;

  // Looked up only now, so normal visits never touch storage. null: none.
  const store = createStore(storage === undefined ? defaultStorage() : storage);
  let records = store.load();
  /** The result frozen at the Record tap, waiting for its true colour. */
  let pending = null;

  const make = (tag, { id, className, text, hidden } = {}) => {
    const element = document.createElement(tag);
    if (id) element.id = id;
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    if (hidden) element.hidden = true;
    if (tag === 'button') element.type = 'button';
    return element;
  };
  const row = (...children) => {
    const div = make('div', { className: 'check-row' });
    div.append(...children);
    return div;
  };

  const root = make('section', { id: 'check', className: 'check' });
  root.setAttribute('aria-label', LABELS.title);
  const count = make('p', { id: 'check-count', className: 'check-count' });
  count.setAttribute('aria-live', 'polite');
  const record = make('button', { id: 'check-record', text: LABELS.record });

  const ask = make('div', { id: 'check-ask', className: 'check-ask', hidden: true });
  const question = make('p', { className: 'check-question', text: LABELS.ask });
  const thing = make('input', { id: 'check-thing', className: 'check-thing' });
  thing.type = 'text';
  thing.maxLength = THING_LENGTH;
  thing.placeholder = LABELS.thing;
  thing.setAttribute('aria-label', LABELS.thing);
  const colours = TRUE_COLOURS.map((name) => {
    const button = make('button', { className: 'check-colour', text: name });
    button.addEventListener('click', () => choose(name));
    return button;
  });
  const cancel = make('button', { id: 'check-cancel', text: LABELS.cancel });
  ask.append(question, thing, row(...colours), row(cancel));

  const deleteLast = make('button', { id: 'check-delete', text: LABELS.deleteLast });
  const clearAll = make('button', { id: 'check-clear', text: LABELS.clearAll });
  const copy = make('button', { id: 'check-copy', text: LABELS.copy });
  const status = make('p', { id: 'check-status', className: 'check-status', hidden: true });
  status.setAttribute('aria-live', 'polite');
  const report = make('textarea', { id: 'check-report', className: 'check-report', hidden: true });
  report.readOnly = true;
  report.setAttribute('aria-label', LABELS.copy);

  const recordRow = row(record);
  root.append(count, recordRow, ask, row(deleteLast, clearAll, copy), status, report);
  (document.querySelector?.('main') ?? document.body).append(root);

  function say(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  function refresh() {
    count.textContent = `${LABELS.title}: ${records.length} saved`;
    record.disabled = pending !== null || !state?.()?.measured;
    deleteLast.disabled = records.length === 0;
    clearAll.disabled = records.length === 0;
    copy.disabled = records.length === 0;
  }

  function startRecord() {
    if (pending) return;
    pending = snapshot(state?.(), now());
    if (!pending) return;
    thing.value = '';
    ask.hidden = false;
    recordRow.hidden = true;
    say('');
    refresh();
  }

  function endAsk() {
    pending = null;
    ask.hidden = true;
    recordRow.hidden = false;
    refresh();
  }

  function choose(name) {
    if (!pending) return;
    const saved = {
      ...pending,
      t: name,
      thing: String(thing.value ?? '').replace(/\s+/g, ' ').trim().slice(0, THING_LENGTH),
    };
    records = [...records, saved];
    store.save(records);
    endAsk();
  }

  function removeLast() {
    records = records.slice(0, -1);
    store.save(records);
    say('');
    refresh();
  }

  function removeAll() {
    if (typeof confirm === 'function' && !confirm(LABELS.clearConfirm)) return;
    records = [];
    store.save(records);
    report.hidden = true;
    say('');
    refresh();
  }

  /** Copy the report; when the clipboard fails, show it as selectable text. */
  async function copyResults() {
    const text = formatReport(records, { date: now(), userAgent });
    report.value = text;
    report.textContent = text;
    try {
      if (typeof clipboard?.writeText !== 'function') throw new Error('no clipboard');
      await clipboard.writeText(text);
      report.hidden = true;
      say(LABELS.copied);
    } catch {
      report.hidden = false;
      say(LABELS.copyFailed);
      try {
        report.focus?.();
        report.select?.();
      } catch {
        // Selecting is only a convenience.
      }
    }
  }

  record.addEventListener('click', startRecord);
  cancel.addEventListener('click', endAsk);
  deleteLast.addEventListener('click', removeLast);
  clearAll.addEventListener('click', removeAll);
  copy.addEventListener('click', () => copyResults());

  refresh();
  const interval = timers.setInterval?.(refresh, REFRESH_MS);

  return {
    root,
    refresh,
    records: () => [...records],
    copyResults,
    stop: () => timers.clearInterval?.(interval),
  };
}
