// How sure Fuible is about a colour name (not yet wired into app.js). Pure:
// takes a pipeline reading and its classification, nothing leaves the device.
//
// Checks, in this order; the first one that fails is the reason:
//   dark      too much of the box is near-black (under-exposed)
//   glare     too much of the box is clipped (over-exposed or glare)
//   mixed     too many box pixels were left out as outliers (several colours,
//             edges, specks)
//   unsteady  the colour changes from frame to frame (flicker, movement)
//   light     the light estimate is not trusted AND a small warm or cool shift
//             would change the name. Low trust alone is normal: it is 0 whenever
//             one colour fills the view.
//   close     the runner-up name is nearly as close, or the colour is near the
//             grey/colour cut-off
// Exposure comes first because it also causes noise and rejected pixels.
// Each check gives ratio = figure / limit (CONFIG.confidence); at or above 1 it
// fails. score = the lowest of (1 - ratio / 2), clamped to 0..1, so a name is
// sure exactly when score > 0.5.

import { CONFIG } from './config.js';
import { classifyColour } from './naming.js';
import { srgbToLinear, linearToSrgb } from './color.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const number = (x) => (typeof x === 'number' && !Number.isNaN(x) ? x : 0);
const toLinear = ({ r, g, b }) => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
const toSrgb = ([r, g, b]) => ({ r: linearToSrgb(r), g: linearToSrgb(g), b: linearToSrgb(b) });

/**
 * Names of a colour under a warm and a cool gain shift (linear [1+s, 1, 1-s] and
 * [1-s, 1, 1+s]).
 * @param {{r: number, g: number, b: number}} colour sRGB 0-255
 * @returns {string[]} [warm name, cool name]
 */
export function shiftedNames(colour, level, noise, shift) {
  const linear = toLinear(colour);
  return [
    [1 + shift, 1, 1 - shift],
    [1 - shift, 1, 1 + shift],
  ].map((gains) => classifyColour(toSrgb(linear.map((c, i) => c * gains[i])), level, { noise }).name);
}

/**
 * @param {object} reading from createPipeline().reading(): colour, noise, stats
 * @param {object} classification from classifyColour(reading.colour, level, {noise})
 * @param {{level?: number, confidence?: object}} [options] level as used for the
 *   classification (default CONFIG.shadeLevel); confidence overrides CONFIG.confidence
 * @returns {{sure: boolean, score: number,
 *   reason: null|'dark'|'glare'|'mixed'|'unsteady'|'light'|'close',
 *   ratios: object}} ratios per check (figure / limit), for hints and tuning
 */
export function judgeConfidence(reading, classification, options = {}) {
  const o = { ...CONFIG.confidence, ...options.confidence };
  const level = options.level ?? CONFIG.shadeLevel;
  const stats = reading?.stats ?? {};

  const linear = toLinear(reading.colour);
  const brightness = Math.max(o.noiseBrightnessFloor, ...linear);
  const noise = Math.max(0, ...(reading.noise ?? []).map(number));

  let light = 0;
  if (number(stats.illuminantReliability) < o.lightTrusted) {
    const names = shiftedNames(reading.colour, level, reading.noise, o.lightShift);
    light = names.some((name) => name !== classification.name) ? 1 : 0;
  }

  const margin = classification.margin ?? Infinity;
  const cutoff = classification.cutoffMargin ?? Infinity;

  const ratios = {
    dark: number(stats.darkFraction) / o.darkLimit,
    glare: number(stats.clippedFraction) / o.clipLimit,
    mixed: number(stats.rejectedFraction) / o.rejectLimit,
    unsteady: noise / brightness / o.noiseLimit,
    light,
    close: Math.max(o.closeMargin / margin, o.cutoffMargin / cutoff),
  };

  let reason = null;
  let score = 1;
  for (const [key, ratio] of Object.entries(ratios)) {
    if (reason === null && ratio >= 1) reason = key;
    score = Math.min(score, clamp01(1 - ratio / 2));
  }
  return { sure: reason === null, score, reason, ratios };
}
