// Colour from the difference between flashlight-off and flashlight-on readings
// (not wired into app.js yet). Pure: takes pipeline readings, nothing leaves the
// device.
//
// With exposure and white balance locked (camera.js lockCamera), the camera's
// response is the same in both readings, so in linear light
//   on - off = object colour x flashlight
// and the room's light cancels. How much the flashlight adds depends on distance,
// so only the colour (channel ratios) of the difference is used; the luminance is
// that of the flashlight-on reading, so black, grey and white stay apart.
//
// Works from the uncorrected colours (reading.observed). A result is refused, with
// the first failing reason, when:
//   no reading  a reading is missing
//   clipped     the flashlight-on reading is near or at its top
//   mixed       too many box pixels were left out (glare from the flashlight, edges)
//   unsteady    a reading changes from frame to frame
//   weak        the flashlight adds too little to tell its colour from noise
//   drift       the off reading taken after the flashlight differs from the one
//               before it, or a channel got darker with the flashlight on: the lock
//               or the scene did not hold
// Untested on a real phone: limits are starting values.

import { srgbToLinear, linearToSrgb } from './color.js';
import { CONFIG } from './config.js';

const LUMA = [0.2126, 0.7152, 0.0722];
const number = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const luminance = (lin) => LUMA[0] * lin[0] + LUMA[1] * lin[1] + LUMA[2] * lin[2];
const linearOf = ({ r, g, b }) => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];

/** Frame-to-frame std dev of the uncorrected colour (reading.noise is scaled by the gains). */
function noiseOf(reading) {
  const gains = reading.stats?.gains ?? [1, 1, 1];
  return [0, 1, 2].map((c) => Math.max(0, number(reading.noise?.[c]) / (number(gains[c]) || 1)));
}

/**
 * @param {{off: object|null, on: object|null, offAfter: object|null}} readings
 *   pipeline readings, all taken with the camera locked: flashlight off, then on,
 *   then off again
 * @param {object} [options] overrides CONFIG.differential
 * @returns {{ok: boolean, reason: null|'no reading'|'clipped'|'mixed'|'unsteady'|'weak'|'drift',
 *   linear: number[]|null, colour: {r,g,b}|null, noise: number[]|null, gains: number[]|null}}
 *   linear is the object's colour (luminance of the on reading); colour is the same
 *   in sRGB 0-255; noise is its std dev in linear light (for classifyColour);
 *   gains map the on reading's observed linear colour to `linear` (null when a
 *   channel is zero); they hold only while the lock, flashlight and distance do
 */
export function differentialColour({ off, on, offAfter } = {}, options = {}) {
  const o = { ...CONFIG.differential, ...options };
  const refuse = (reason) => ({ ok: false, reason, linear: null, colour: null, noise: null, gains: null });
  if (!off?.observed || !on?.observed || !offAfter?.observed) return refuse('no reading');

  const offLin = linearOf(off.observed);
  const onLin = linearOf(on.observed);
  const afterLin = linearOf(offAfter.observed);
  const onTop = Math.max(...onLin);

  const onStats = on.stats ?? {};
  if (number(onStats.clippedFraction) > o.clipLimit || onTop >= o.maxLevel) return refuse('clipped');
  const readings = [off, on, offAfter];
  if (readings.some((r) => number(r.stats?.rejectedFraction) > o.rejectLimit)) return refuse('mixed');

  // Every reading's noise is judged against the brightest one, so a dark room
  // (small off reading) is not called unsteady.
  const noises = readings.map(noiseOf);
  if (noises.some((n) => Math.max(...n) / Math.max(onTop, o.minDifference) > o.noiseLimit)) return refuse('unsteady');

  // The off reading is the average of before and after; their gap is checked below.
  const offMean = [0, 1, 2].map((c) => (offLin[c] + afterLin[c]) / 2);
  const raw = [0, 1, 2].map((c) => onLin[c] - offMean[c]);
  const rawTop = Math.max(...raw);
  const yOn = luminance(onLin);
  if (rawTop < o.minDifference || luminance(raw) < o.minFlashShare * yOn) return refuse('weak');

  const diffNoise = [0, 1, 2].map((c) => Math.hypot(noises[1][c], noises[0][c] / 2, noises[2][c] / 2));
  const drift = Math.max(...[0, 1, 2].map((c) => Math.abs(afterLin[c] - offLin[c])));
  if (drift > o.driftLimit * rawTop) return refuse('drift');
  // A channel that got darker beyond noise and the allowed drift: not a real difference.
  if (raw.some((d, c) => d < -(o.noiseSigmas * diffNoise[c] + o.driftLimit * rawTop))) return refuse('drift');

  // Remove the flashlight's own tint (provisional: assumed neutral, see config).
  const tint = o.flashTint;
  const object = raw.map((d, c) => Math.max(0, d) / tint[c]);
  const scale = yOn / luminance(object);
  const linear = object.map((v) => v * scale);
  const gains = linear.map((v, c) => v / onLin[c]);
  return {
    ok: true,
    reason: null,
    linear,
    colour: { r: linearToSrgb(linear[0]), g: linearToSrgb(linear[1]), b: linearToSrgb(linear[2]) },
    noise: diffNoise.map((n, c) => (n / tint[c]) * scale),
    gains: gains.every((k) => Number.isFinite(k) && k > 0) ? gains : null,
  };
}
