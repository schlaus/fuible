// Before-and-after table on SYNTHETIC scenes (made-up pixels, seeded noise, no
// real camera). Old method: one frame, sample.js averageColour, nearest reference
// colour in OKLab over PALETTE level 1. New method: pipeline.js + nameColour.
import { pathToFileURL } from 'node:url';
import { averageColour } from '../../site/js/sample.js';
import { createPipeline } from '../../site/js/pipeline.js';
import { nameColour, rgbToOklab } from '../../site/js/naming.js';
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
  const paint = (data, i, lin) => {
    for (let c = 0; c < 3; c++) {
      data[i * 4 + c] = clampByte(linearToSrgb(Math.min(1, lin[c] * scene.cast[c])) + gauss(rand) * sigma);
    }
    data[i * 4 + 3] = 255;
  };
  const full = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    const isTarget = Math.floor((i + 1) * scene.fill) > Math.floor(i * scene.fill);
    paint(full, i, isTarget ? scene.target : VARIED[i % VARIED.length]);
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
    const reading = pipeline.reading();
    const next = reading ? nameColour(reading.colour, 1, { noise: reading.noise }) : '(no reading)';
    return {
      id: scene.id, label: scene.label, expected: scene.expected, old, new: next,
      limit: scene.limit ?? null, observed: reading?.observed ?? null,
    };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log('Naming before/after on SYNTHETIC scenes (made-up pixels, seeded noise; not real camera footage)');
  console.log('scene | expected | old | new');
  for (const r of runScenes()) {
    console.log(`${r.label} | ${r.expected} | ${r.old} | ${r.new}${r.limit ? ` | KNOWN LIMIT: ${r.limit}` : ''}`);
  }
}
