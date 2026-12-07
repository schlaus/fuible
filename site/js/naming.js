// Pure colour naming: nameColour({r, g, b}, level) returns the name of the
// nearest reference colour from palette.js, with distance measured in OKLab.

import { PALETTE } from './palette.js';
import { srgbToLinear, linearToOklab } from './color.js';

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

const referenceCache = new Map();

function referencesFor(level) {
  let refs = referenceCache.get(level);
  if (!refs) {
    const names = PALETTE[level];
    if (!names) throw new RangeError(`Unknown shade level: ${level}`);
    refs = [];
    for (const { name, refs: points } of names) {
      for (const point of points) refs.push({ name, lab: rgbToOklab(point) });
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
 * Name an average colour.
 * @param {{r: number, g: number, b: number}} rgb channels 0 to 255 (fractions allowed)
 * @param {number} level shade level; 1 = the eleven basic colour names
 * @returns {string} the colour name
 */
export function nameColour(rgb, level = 1) {
  const lab = rgbToOklab({
    r: channel(rgb?.r, 'r'),
    g: channel(rgb?.g, 'g'),
    b: channel(rgb?.b, 'b'),
  });

  let best = null;
  let bestDistance = Infinity;
  for (const ref of referencesFor(level)) {
    const dL = lab.L - ref.lab.L;
    const da = lab.a - ref.lab.a;
    const db = lab.b - ref.lab.b;
    const distance = dL * dL + da * da + db * db;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = ref.name;
    }
  }
  return best;
}
