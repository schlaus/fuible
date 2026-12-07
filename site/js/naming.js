// Pure colour naming. classifyColour first decides whether a colour is neutral
// (white, grey, black) or chromatic, then picks the nearest reference colour
// in OKLab among the references that pass the same test. Each reference is
// tested exactly like an input without noise, so every reference keeps its
// own name. nameColour returns just the name.
//
// The neutral test, in order (values in CONFIG.classify):
//   1. All linear channel differences within noise (an absolute floor plus the
//      reported noise): neutral. A tinted near-black is noise, not colour.
//   2. OKLCH chroma above a lightness-dependent threshold: chromatic.
//   3. Dark colours: chromatic when the linear channels differ by a large share
//      of the brightest one, since chroma shrinks towards black.
//   4. Otherwise neutral.
// Dark chromatic colours are matched as if lit up towards `darkLightness`
// (same channel ratios), because the palette has few very dark references.

import { PALETTE } from './palette.js';
import { CONFIG } from './config.js';
import { srgbToLinear, linearToOklab, oklabToOklch } from './color.js';

const RULES = CONFIG.classify;
const PAIRS = [[0, 1], [0, 2], [1, 2]];

/** Convert sRGB (0 to 255 per channel) to OKLab {L, a, b}. */
export function rgbToOklab({ r, g, b }) {
  return linearToOklab([srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)]);
}

export const MIN_LEVEL = 1;
export const MAX_LEVEL = Math.max(...Object.keys(PALETTE).map(Number));

/** The shade level `step` away from `level`, kept within the available levels. */
export function stepLevel(level, step) {
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level + step));
}

/** Chroma at or below which a colour of lightness L may be neutral. */
export function neutralChroma(L) {
  const points = RULES.neutralChroma;
  const last = points[points.length - 1];
  if (L <= points[0][0]) return points[0][1];
  if (L >= last[0]) return last[1];
  let i = 1;
  while (L > points[i][0]) i++;
  const [L0, C0] = points[i - 1];
  const [L1, C1] = points[i];
  return C0 + ((C1 - C0) * (L - L0)) / (L1 - L0);
}

function noiseAt(noise, i) {
  const value = Array.isArray(noise) ? noise[i] : noise?.[['r', 'g', 'b'][i]];
  return typeof value === 'number' && value > 0 ? value : 0;
}

function isNeutral(linear, lab, noise) {
  const within = PAIRS.every(([i, j]) => {
    const spread = RULES.noiseSigmas * Math.hypot(noiseAt(noise, i), noiseAt(noise, j));
    return Math.abs(linear[i] - linear[j]) <= RULES.noiseFloor + spread;
  });
  if (within) return true;

  const { L, C } = oklabToOklch(lab);
  if (C > neutralChroma(L)) return false;
  if (L < RULES.darkLightness) {
    const max = Math.max(...linear);
    const min = Math.min(...linear);
    if (max > 0 && (max - min) / max >= RULES.darkRelative) return false;
  }
  return true;
}

// Scale a dark colour (all of L, a, b, which keeps its channel ratios) so it
// keeps only `darkKeep` of its distance below `darkLightness`.
function liftDark(lab) {
  const top = RULES.darkLightness;
  if (lab.L >= top || lab.L <= 0) return lab;
  const f = (top - (top - lab.L) * RULES.darkKeep) / lab.L;
  return { L: lab.L * f, a: lab.a * f, b: lab.b * f };
}

const referenceCache = new Map();

function referencesFor(level) {
  let refs = referenceCache.get(level);
  if (!refs) {
    const names = PALETTE[level];
    if (!names) throw new RangeError(`Unknown shade level: ${level}`);
    refs = { neutral: [], chromatic: [] };
    for (const { name, refs: points } of names) {
      for (const { r, g, b } of points) {
        const linear = [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
        const lab = linearToOklab(linear);
        if (isNeutral(linear, lab)) refs.neutral.push({ name, lab });
        else refs.chromatic.push({ name, lab: liftDark(lab) });
      }
    }
    referenceCache.set(level, refs);
  }
  return refs;
}

function channel(value, key) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError(`Colour channel ${key} must be a number`);
  }
  return Math.min(255, Math.max(0, value));
}

/**
 * Classify an average colour.
 * @param {{r: number, g: number, b: number}} rgb channels 0 to 255 (fractions allowed)
 * @param {number} level shade level; 1 = the eleven basic colour names
 * @param {{noise?: number[] | {r: number, g: number, b: number}}} [options]
 *   noise: per-channel linear std dev of the average (may be tiny, zero or absent;
 *   CONFIG.classify.noiseFloor applies regardless)
 * @returns {{name: string, runnerUp: string | null, margin: number, neutral: boolean}}
 *   runnerUp is the nearest other name in the same group (neutral or chromatic),
 *   margin how much farther it is (OKLab distance; Infinity without a runner-up)
 */
export function classifyColour(rgb, level = 1, options = {}) {
  const linear = [
    srgbToLinear(channel(rgb?.r, 'r')),
    srgbToLinear(channel(rgb?.g, 'g')),
    srgbToLinear(channel(rgb?.b, 'b')),
  ];
  const refs = referencesFor(level);
  const lab = linearToOklab(linear);
  const neutral = isNeutral(linear, lab, options?.noise);

  let group = neutral ? refs.neutral : refs.chromatic;
  if (group.length === 0) group = [...refs.neutral, ...refs.chromatic];
  const point = neutral ? lab : liftDark(lab);

  // Nearest distance per name.
  const nearest = new Map();
  for (const ref of group) {
    const distance = Math.hypot(point.L - ref.lab.L, point.a - ref.lab.a, point.b - ref.lab.b);
    if (!(nearest.get(ref.name) <= distance)) nearest.set(ref.name, distance);
  }
  const ranked = [...nearest].sort((x, y) => x[1] - y[1]);
  const [name, best] = ranked[0];
  const runnerUp = ranked[1] ? ranked[1][0] : null;
  const margin = ranked[1] ? ranked[1][1] - best : Infinity;
  return { name, runnerUp, margin, neutral };
}

/**
 * Name an average colour.
 * @param {{r: number, g: number, b: number}} rgb channels 0 to 255 (fractions allowed)
 * @param {number} level shade level; 1 = the eleven basic colour names
 * @param {{noise?: number[] | {r: number, g: number, b: number}}} [options] see classifyColour
 * @returns {string} the colour name
 */
export function nameColour(rgb, level = 1, options = {}) {
  return classifyColour(rgb, level, options).name;
}
