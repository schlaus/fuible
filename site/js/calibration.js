// Calibration against a white or neutral grey reference. Pure: takes a pipeline
// reading of the reference, nothing leaves the device.
//
// Works from the uncorrected colour (reading.observed) in linear light. The user
// does not say whether the reference is white or grey, so the gains only remove
// the colour cast: they map the reference to a grey of the same luminance
// (gain_c = Y / observed_c, and the luminance weights sum to 1).
//
// A reference is refused, with the first failing reason, when it is:
//   no reading   the pipeline has no reading yet
//   clipped      a channel is near or at its top, so the ratios are wrong
//   dark         too dark for the channel ratios to be more than noise
//   mixed        too many box pixels were left out (box not on one surface)
//   unsteady     the colour changes from frame to frame
//   not neutral  a gain falls outside the configured bounds (a coloured object,
//                or a cast too strong to trust)
// A pale tinted object (cream, pale pink) within the bounds cannot be told from a
// grey under tinted light; that is a known limit of any grey-card calibration.

import { srgbToLinear } from './color.js';
import { CONFIG } from './config.js';

const LUMA = [0.2126, 0.7152, 0.0722];
const number = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

/**
 * @param {object|null} reading from createPipeline().reading()
 * @param {object} [options] overrides CONFIG.calibration
 * @returns {{ok: boolean, gains: number[]|null,
 *   reason: null|'no reading'|'clipped'|'dark'|'mixed'|'unsteady'|'not neutral'}}
 *   gains are linear per-channel factors for pipeline.setCalibration
 */
export function calibrationFrom(reading, options = {}) {
  const o = { ...CONFIG.calibration, ...options };
  const refuse = (reason) => ({ ok: false, gains: null, reason });
  if (!reading?.observed) return refuse('no reading');

  const stats = reading.stats ?? {};
  const { r, g, b } = reading.observed;
  const linear = [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
  const top = Math.max(...linear);

  if (number(stats.clippedFraction) > o.clipLimit || top >= o.maxLevel) return refuse('clipped');
  if (number(stats.darkFraction) > o.darkLimit || top < o.minLevel) return refuse('dark');
  if (number(stats.rejectedFraction) > o.rejectLimit) return refuse('mixed');

  // reading.noise belongs to the corrected colour; undo the gains it was scaled by.
  const applied = stats.gains ?? [1, 1, 1];
  const noise = Math.max(0, ...[0, 1, 2].map((c) => number(reading.noise?.[c]) / (number(applied[c]) || 1)));
  if (noise / top > o.noiseLimit) return refuse('unsteady');

  const y = LUMA[0] * linear[0] + LUMA[1] * linear[1] + LUMA[2] * linear[2];
  const gains = linear.map((c) => (c > 0 ? y / c : Infinity));
  if (gains.some((k) => !(k >= o.minGain && k <= o.maxGain))) return refuse('not neutral');
  return { ok: true, gains, reason: null };
}
