// How sure Fuible is about a colour name; app.js shows a hint when unsure. Pure:
// takes a pipeline reading and its classification, nothing leaves the device.
//
// Checks, in this order; the first one that fails is the reason:
//   dark      too much of the box is near-black (under-exposed)
//   glare     too much of the box is clipped (over-exposed or glare)
//   mixed     too many box pixels were left out as outliers (several colours,
//             edges, specks)
//   unsteady  the colour changes from frame to frame (flicker, movement)
//   surface   the light estimated with and without the boxed surface give
//             different names (reading.alternative, from pipeline.js, is named
//             differently from the shown colour): the surface itself may be
//             skewing the light estimate, so a calibration should settle it.
//             Never when calibrated.
//   plain    one pale surface may fill the view: not calibrated, the light
//             estimate is not trusted, the colour is light (OKLab L at least
//             plainLightness) and only weakly tinted (largest over smallest
//             linear channel at most plainRatio, a plausible light cast), and a
//             grey of the same luminance would get a different name. A pale
//             surface and a white one under tinted light give the same pixels,
//             so the name stays what the camera sees; the hint asks for more
//             surroundings (so the light can be estimated) or a calibration.
//             Strong coloured light (party LEDs) is not covered.
//   dim      a light grey that may be a white in dim coloured light: the colour
//             is neutral, named one of dimNames, light (OKLab L at least
//             dimLightness), and the applied gains (reading.stats.gains, the
//             calibration's or the light estimate's) have largest over smallest
//             at least dimGainRatio, so a coloured cast was removed. Removing the
//             cast does not remove the dimness, so a white can read as grey; the
//             name stays, the hint asks for more light (the page also offers the
//             flashlight while calibrated). Calibrated or not. Missing gains count
//             as no cast; never for a held flashlight comparison
//             (reading.stats.compared), whose gains are not the shown colour's.
//   light    the light estimate is not trusted AND a small warm or cool shift
//             would change the name. Low trust alone is normal: it is 0 whenever
//             one colour fills the view. Never fails when calibrated.
//   close     the runner-up name is nearly as close, or the colour is near the
//             grey/colour cut-off
// Exposure comes first because it also causes noise and rejected pixels.
// Each check gives ratio = figure / limit (CONFIG.confidence); at or above 1 it
// fails. score = the lowest of (1 - ratio / 2), clamped to 0..1, so a name is
// sure exactly when score > 0.5.

import { CONFIG } from './config.js';
import { classifyColour } from './naming.js';
import { srgbToLinear, linearToSrgb, linearToOklab } from './color.js';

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
 * Whether a colour could be a white or grey surface under a plausible light cast
 * whose removal would change its name (the colour part of the 'plain' check).
 * @param {{r: number, g: number, b: number}} colour sRGB 0-255
 * @param {string} name the colour's name at `level`
 * @param {{plainLightness: number, plainRatio: number}} limits
 */
export function looksLikeTintedWhite(colour, name, level, noise, limits) {
  const linear = toLinear(colour);
  if (linearToOklab(linear).L < limits.plainLightness) return false;
  const top = Math.max(...linear);
  const bottom = Math.min(...linear);
  if (bottom <= 0 || top / bottom > limits.plainRatio) return false;
  const y = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const grey = toSrgb([y, y, y]);
  return classifyColour(grey, level, { noise }).name !== name;
}

/**
 * Whether a neutral colour could be a white in dim light whose coloured cast was
 * removed (the colour part of the 'dim' check; the caller checks neutrality).
 * @param {{r: number, g: number, b: number}} colour sRGB 0-255, as shown
 * @param {string} name the colour's name
 * @param {number[]|undefined} gains the linear gains applied to get `colour`;
 *   missing or invalid gains count as no cast
 * @param {{dimNames: string[], dimLightness: number, dimGainRatio: number}} limits
 */
export function looksLikeDimWhite(colour, name, gains, limits) {
  if (!limits.dimNames.includes(name)) return false;
  if (!Array.isArray(gains) || gains.length < 3) return false;
  const g = gains.slice(0, 3);
  if (!g.every((k) => typeof k === 'number' && Number.isFinite(k) && k > 0)) return false;
  if (Math.max(...g) / Math.min(...g) < limits.dimGainRatio) return false;
  return linearToOklab(toLinear(colour)).L >= limits.dimLightness;
}

/**
 * @param {object} reading from createPipeline().reading(): colour, noise, stats
 * @param {object} classification from classifyColour(reading.colour, level, {noise})
 * @param {{level?: number, confidence?: object}} [options] level as used for the
 *   classification (default CONFIG.shadeLevel); confidence overrides CONFIG.confidence
 * @returns {{sure: boolean, score: number,
 *   reason: null|'dark'|'glare'|'mixed'|'unsteady'|'surface'|'plain'|'dim'|'light'|'close',
 *   ratios: object}} ratios per check (figure / limit), for hints and tuning
 */
export function judgeConfidence(reading, classification, options = {}) {
  const o = { ...CONFIG.confidence, ...options.confidence };
  const level = options.level ?? CONFIG.shadeLevel;
  const stats = reading?.stats ?? {};

  const linear = toLinear(reading.colour);
  const brightness = Math.max(o.noiseBrightnessFloor, ...linear);
  const noise = Math.max(0, ...(reading.noise ?? []).map(number));

  // The two light estimates disagree on the name.
  let surface = 0;
  const other = reading?.alternative;
  if (stats.calibrated !== true && other?.colour) {
    surface = classifyColour(other.colour, level, { noise: other.noise }).name !== classification.name ? 1 : 0;
  }

  let plain = 0;
  let light = 0;
  // A calibration against a white or grey reference replaces the estimate.
  if (stats.calibrated !== true && number(stats.illuminantReliability) < o.lightTrusted) {
    plain = looksLikeTintedWhite(reading.colour, classification.name, level, reading.noise, o) ? 1 : 0;
    const names = shiftedNames(reading.colour, level, reading.noise, o.lightShift);
    light = names.some((name) => name !== classification.name) ? 1 : 0;
  }

  const dim = stats.compared !== true && classification.neutral === true
    && looksLikeDimWhite(reading.colour, classification.name, stats.gains, o) ? 1 : 0;

  const margin = classification.margin ?? Infinity;
  const cutoff = classification.cutoffMargin ?? Infinity;

  const ratios = {
    dark: number(stats.darkFraction) / o.darkLimit,
    glare: number(stats.clippedFraction) / o.clipLimit,
    mixed: number(stats.rejectedFraction) / o.rejectLimit,
    unsteady: noise / brightness / o.noiseLimit,
    surface,
    plain,
    dim,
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

/**
 * Keeps the shown hint from flickering: the shown reason (null = sure, no hint)
 * changes only after a different reason has come in `hold` updates in a row.
 * @param {number} [hold] CONFIG.hint.hold by default; values below 1 count as 1
 * @returns {{update(reason: string|null): string|null, reset(): void}}
 *   update returns the reason to show now; reset goes back to no hint
 */
export function createHintHold(hold = CONFIG.hint.hold) {
  const needed = Math.max(1, hold);
  let shown = null;
  let candidate = null;
  let seen = 0;
  return {
    update(reason) {
      const next = reason ?? null;
      if (next === shown) {
        candidate = null;
        seen = 0;
      } else {
        if (next === candidate) seen += 1;
        else {
          candidate = next;
          seen = 1;
        }
        if (seen >= needed) {
          shown = next;
          candidate = null;
          seen = 0;
        }
      }
      return shown;
    },
    reset() {
      shown = null;
      candidate = null;
      seen = 0;
    },
  };
}
