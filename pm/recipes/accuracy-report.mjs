// Before-and-after table on SYNTHETIC scenes (made-up pixels, seeded noise, no
// real camera). Old method: one frame, sample.js averageColour, nearest reference
// colour in OKLab over PALETTE level 1. New method: pipeline.js + chooseReading +
// nameColour, as on the page.
import { pathToFileURL } from 'node:url';
import { averageColour } from '../../site/js/sample.js';
import { createPipeline, chooseReading } from '../../site/js/pipeline.js';
import { nameColour, rgbToOklab, classifyColour } from '../../site/js/naming.js';
import { calibrationFrom } from '../../site/js/calibration.js';
import { judgeConfidence } from '../../site/js/confidence.js';
import { PALETTE } from '../../site/js/palette.js';
import { linearToSrgb, srgbToLinear } from '../../site/js/color.js';
import { CONFIG } from '../../site/js/config.js';

const WARM = [1.2, 1, 0.75];
const COOL = [0.75, 1, 1.2];
const NEUTRAL = [1, 1, 1];

// Varied background (linear light); no colour above ~35% coverage.
const VARIED = [
  [0.7, 0.05, 0.05], [0.05, 0.7, 0.05], [0.05, 0.05, 0.7],
  [0.7, 0.7, 0.05], [0.05, 0.7, 0.7], [0.7, 0.05, 0.7],
  [0.7, 0.3, 0.05], [0.05, 0.7, 0.3], [0.3, 0.05, 0.7],
  [0.2, 0.2, 0.2], [0.5, 0.5, 0.5],
];

const fromSrgb = (rgb) => rgb.map(srgbToLinear);

// The pale pink surface; the same pixels come from white under PINK_LIGHT.
const PALE_PINK = [0.7, 0.45, 0.5];
const PINK_LIGHT = PALE_PINK;
const PAIR_LIMIT = 'pale pink and white under pink light give identical pixels; one of the pair must be wrong';

/** target = surface colour in linear light; fill = share of the frame it covers.
 *  sameNoiseAs = id of a scene whose seeded noise this one reuses. */
export const SCENES = [
  { id: 'grey-warm', label: 'grey card, warm light', expected: 'Grey', target: [0.2, 0.2, 0.2], cast: WARM, fill: 0.1 },
  { id: 'grey-cool', label: 'grey card, cool light', expected: 'Grey', target: [0.2, 0.2, 0.2], cast: COOL, fill: 0.1 },
  { id: 'red-warm', label: 'red object, warm light', expected: 'Red', target: [0.6, 0.05, 0.05], cast: WARM, fill: 0.1 },
  { id: 'green-cool', label: 'green object, cool light', expected: 'Green', target: [0.05, 0.5, 0.05], cast: COOL, fill: 0.1 },
  { id: 'red-glare', label: 'red object, glare spots', expected: 'Red', target: [0.6, 0.05, 0.05], cast: NEUTRAL, fill: 0.1, glare: 0.08 },
  { id: 'noisy-dark', label: 'near-black, noisy sensor', expected: 'Black', target: [0.004, 0.004, 0.004], cast: NEUTRAL, fill: 0.1, sigma: 5 },
  { id: 'dark-green', label: 'dark green, warm light', expected: 'Green', target: [0.01, 0.1, 0.01], cast: WARM, fill: 0.1 },
  { id: 'very-dark-navy', label: 'very dark navy, sRGB (10,15,50)', expected: 'Blue', target: fromSrgb([10, 15, 50]), cast: NEUTRAL, fill: 0.1 },
  { id: 'very-dark-green', label: 'very dark green, sRGB (10,45,20)', expected: 'Green', target: fromSrgb([10, 45, 20]), cast: NEUTRAL, fill: 0.1 },
  { id: 'mostly-red', label: 'view 70% one red', expected: 'Red', target: [0.6, 0.05, 0.05], cast: NEUTRAL, fill: 0.7 },
  { id: 'white-wall-warm', label: 'white wall fills view, warm light', expected: 'White', target: [0.8, 0.8, 0.8], cast: WARM, fill: 1, limit: 'light cannot be separated from a wall that is the whole view' },
  { id: 'pale-pink-view', label: 'pale pink fills view, neutral light', expected: 'Pink', target: PALE_PINK, cast: NEUTRAL, fill: 1, limit: PAIR_LIMIT },
  { id: 'white-under-pink-light', label: 'white fills view, pink light', expected: 'White', target: [1, 1, 1], cast: PINK_LIGHT, fill: 1, sameNoiseAs: 'pale-pink-view', limit: PAIR_LIMIT },
];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));

function makeFrame(scene, rand) {
  const sigma = scene.sigma ?? 1;
  const background = scene.background ?? VARIED;
  const paint = (data, i, lin) => {
    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = clampByte(linearToSrgb(Math.min(1, lin[c] * scene.cast[c])) + gauss(rand) * sigma);
    }
    data[i * 4 + 3] = 255;
  };
  const full = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const isTarget = Math.floor((i + 1) * scene.fill) > Math.floor(i * scene.fill);
    paint(full, i, isTarget ? scene.target : background[i % background.length]);
  }
  const region = new Uint8ClampedArray(16 * 16 * 4);
  const glareEvery = scene.glare ? Math.round(1 / scene.glare) : 0;
  for (let i = 0; i < 256; i++) {
    if (glareEvery && i % glareEvery === 0) {
      region.set([255, 255, 255, 255], i * 4);
    } else paint(region, i, scene.target);
  }
  return { region, full };
}

const refs = PALETTE[1].flatMap(({ name, refs: pts }) => pts.map((p) => ({ name, lab: rgbToOklab(p) })));
function oldName(rgb) {
  const lab = rgbToOklab(rgb);
  let best = null;
  let bestD = Infinity;
  for (const ref of refs) {
    const d = (lab.L - ref.lab.L) ** 2 + (lab.a - ref.lab.a) ** 2 + (lab.b - ref.lab.b) ** 2;
    if (d < bestD) { bestD = d; best = ref.name; }
  }
  return best;
}

export function runScenes() {
  return SCENES.map((scene) => {
    const rand = rng(1000 + SCENES.findIndex((s) => s.id === (scene.sameNoiseAs ?? scene.id)));
    const frames = Array.from({ length: CONFIG.frames.window }, () => makeFrame(scene, rand));
    const old = oldName(averageColour(frames[0].region));
    const pipeline = createPipeline(CONFIG);
    for (const f of frames) pipeline.addFrame(f.region, f.full);
    const reading = chooseReading(pipeline.reading(), 1);
    const next = reading ? nameColour(reading.colour, 1, { noise: reading.noise }) : '(no reading)';
    return {
      id: scene.id, label: scene.label, expected: scene.expected, old, new: next,
      limit: scene.limit ?? null, observed: reading?.observed ?? null,
    };
  });
}

const GREENISH = [0.85, 1, 0.9];
// A brighter pink light than PINK_LIGHT above, so white under it is still bright after calibrating.
const PINKISH = [0.95, 0.8, 0.85];
// Reference for calibrating: a grey card at about linear 0.5, so a warm cast does not clip it.
const REFERENCE = [0.5, 0.5, 0.5];

/** Pale and white surfaces. Each is read three ways: filling the view, covering
 *  ~0.3 of a varied view (same light), and filling the view after calibrating on
 *  a different grey surface under the same light. */
export const HARD_CASES = [
  // Casts stay below 1.1 on the brightest channel so the white does not clip (a clipped
  // surface is not a valid reference or reading). Calibration keeps the reference's
  // luminance, so a white must be bright enough to still be named White afterwards.
  { id: 'white-warm', label: 'white, warm light', expected: 'White', target: [0.85, 0.85, 0.85], cast: [1.1, 1, 0.8] },
  { id: 'white-cool', label: 'white, cool light', expected: 'White', target: [0.85, 0.85, 0.85], cast: [0.8, 1, 1.1] },
  { id: 'white-pink', label: 'white, pink light', expected: 'White', target: [1, 1, 1], cast: PINKISH },
  { id: 'white-greenish', label: 'white, greenish light', expected: 'White', target: [0.85, 0.85, 0.85], cast: GREENISH },
  // At 0.3 of a varied view these two need the surroundings-only light estimate
  // (pipeline.js chooseReading); the usual one gave Purple and Grey.
  { id: 'pale-pink-neutral', label: 'pale pink, neutral light', expected: 'Pink', target: PALE_PINK, cast: NEUTRAL },
  { id: 'light-blue-neutral', label: 'light blue, neutral light', expected: 'Blue', target: [0.5, 0.65, 0.9], cast: NEUTRAL },
];

// Surroundings leaning warm (reds, oranges, yellows) under neutral light, so a
// surroundings-only estimate wrongly sees warm light.
const WARM_LEANING = [
  [0.7, 0.3, 0.05], [0.7, 0.5, 0.1], [0.6, 0.1, 0.05], [0.7, 0.7, 0.2],
  [0.3, 0.2, 0.1], [0.1, 0.4, 0.1], [0.1, 0.1, 0.4], [0.5, 0.4, 0.3],
];

/** A white surface among one-sided surroundings: the surroundings-only estimate
 *  must not tint it. Read once, covering 0.3 of the view. */
export const SURROUNDINGS_CASES = [
  { id: 'white-neutral-warm-surroundings', label: 'white, neutral light, warm-leaning surroundings', expected: 'White', target: [0.85, 0.85, 0.85], cast: NEUTRAL, fill: 0.3, background: WARM_LEANING },
];

export function runSurroundingsCases() {
  return SURROUNDINGS_CASES.map((c, index) => {
    const pipeline = createPipeline(CONFIG);
    for (const f of readScene(c, 7000 + index)) pipeline.addFrame(f.region, f.full);
    const reading = pipeline.reading();
    return {
      id: c.id, label: c.label, expected: c.expected,
      hadAlternative: reading.alternative !== null,
      result: judged(reading),
    };
  });
}

function readScene(scene, seed) {
  const rand = rng(seed);
  const frames = Array.from({ length: CONFIG.frames.window }, () => makeFrame(scene, rand));
  return frames;
}

/** Name and verdict as the page gives them at level 1 (chooseReading first). */
function judged(measured) {
  const reading = chooseReading(measured, 1);
  const classification = classifyColour(reading.colour, 1, { noise: reading.noise });
  const verdict = judgeConfidence(reading, classification, { level: 1 });
  return { name: classification.name, sure: verdict.sure, reason: verdict.reason };
}

const DIM_LIMIT = 'calibrating and light correction remove the colour of the light but not its dimness, so a white in dim light can read as Grey';

/** Known limits: white under dim coloured light. Read the same three ways as
 *  HARD_CASES. The name can still be Grey after the advice; the page then marks
 *  it unsure ('dim', confidence.js) and asks for more light. The tests require
 *  White or unsure after the advice, not the right name. */
export const DIM_LIMITS = [
  // Identical pixels and noise to pale-pink-neutral (target x cast give the same numbers).
  { id: 'white-pink-dim', label: 'white, dim pink light', expected: 'White', target: [1, 1, 1], cast: PINK_LIGHT, sameNoiseAs: 'pale-pink-neutral', limit: DIM_LIMIT },
  { id: 'white-greenish-dim', label: 'white, dim greenish light', expected: 'White', target: [0.85, 0.85, 0.85], cast: [0.75, 0.95, 0.7], limit: DIM_LIMIT },
];

export function runHardCases() {
  return runThreeWays(HARD_CASES, (c, index) => 5000 + index);
}

export function runDimLimits() {
  return runThreeWays(DIM_LIMITS, (c, index) => {
    const partner = HARD_CASES.findIndex((h) => h.id === c.sameNoiseAs);
    return partner >= 0 ? 5000 + partner : 6000 + index;
  });
}

function runThreeWays(cases, seedFor) {
  return cases.map((c, index) => {
    const seed = seedFor(c, index);
    const run = (scene, calibration) => {
      const pipeline = createPipeline(CONFIG);
      if (calibration) pipeline.setCalibration(calibration);
      for (const f of readScene(scene, seed)) pipeline.addFrame(f.region, f.full);
      return pipeline.reading();
    };
    const full = run({ ...c, fill: 1 });
    const partial = run({ ...c, fill: 0.3 });
    const reference = calibrationFrom(run({ target: REFERENCE, cast: c.cast, fill: 1 }));
    const after = reference.ok ? run({ ...c, fill: 1 }, reference.gains) : null;
    return {
      id: c.id, label: c.label, expected: c.expected, limit: c.limit ?? null,
      observed: full.observed,
      first: judged(full),
      partial: judged(partial),
      calibrated: after ? judged(after) : { name: `(reference refused: ${reference.reason})`, sure: false, reason: reference.reason },
    };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log('\nPale and white surfaces: first result, then after following the advice (SYNTHETIC scenes)');
  console.log('case | expected | first (sure?) | 0.3 of varied view | after calibrating on grey');
  const show = (j) => `${j.name}${j.sure ? '' : ` (unsure: ${j.reason})`}`;
  for (const r of runHardCases()) {
    console.log(`${r.label} | ${r.expected} | ${show(r.first)} | ${show(r.partial)} | ${show(r.calibrated)}`);
  }
  for (const r of runDimLimits()) {
    console.log(`${r.label} | ${r.expected} | ${show(r.first)} | ${show(r.partial)} | ${show(r.calibrated)} | KNOWN LIMIT: ${r.limit}`);
  }
  console.log('\nWhite among one-sided surroundings, covering 0.3 of the view (SYNTHETIC)');
  console.log('case | expected | result | surroundings-only estimate offered');
  for (const r of runSurroundingsCases()) {
    console.log(`${r.label} | ${r.expected} | ${show(r.result)} | ${r.hadAlternative ? 'yes' : 'no'}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log('Naming before/after on SYNTHETIC scenes (made-up pixels, seeded noise; not real camera footage)');
  console.log('scene | expected | old | new');
  for (const r of runScenes()) {
    console.log(`${r.label} | ${r.expected} | ${r.old} | ${r.new}${r.limit ? ` | KNOWN LIMIT: ${r.limit}` : ''}`);
  }
}
