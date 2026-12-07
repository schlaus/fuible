// Light estimation: Shades of Gray on the whole frame, in linear light.
// Linear colours are [r,g,b] in 0-1. Pure functions; nothing leaves the device.
//
// The estimate is only trusted when the view is varied. When one chromaticity
// (one surface colour, or the group of clipped or near-black pixels) covers a
// large share of the frame, reliability goes to 0 and the gains go to 1, so a
// mostly-blue or mostly-cream view does not get its own colour corrected away.
//
// Deliberate limit: a plain white surface filling the view under warm light is
// left uncorrected. It is indistinguishable from a cream surface under neutral
// light, and phone cameras already apply their own white balance, so only
// modest residual casts are expected; correcting single-colour views would do
// more harm than good.

import { byteToLinear } from './color.js';
import { CONFIG } from './config.js';

const LUMA = [0.2126, 0.7152, 0.0722];
const luminance = (c) => LUMA[0] * c[0] + LUMA[1] * c[1] + LUMA[2] * c[2];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function settings(options) {
  return { ...CONFIG.illuminant, ...options };
}

/** Largest share of `total` falling in any 3x3 window of chromaticity bins. */
function largestChromaShare(counts, nBins, total) {
  let best = 0;
  for (let i = 0; i < nBins; i++) {
    for (let j = 0; j < nBins; j++) {
      if (counts[i * nBins + j] === 0) continue;
      let sum = 0;
      for (let di = -1; di <= 1; di++) {
        const ii = i + di;
        if (ii < 0 || ii >= nBins) continue;
        for (let dj = -1; dj <= 1; dj++) {
          const jj = j + dj;
          if (jj < 0 || jj >= nBins) continue;
          sum += counts[ii * nBins + jj];
        }
      }
      if (sum > best) best = sum;
    }
  }
  return total > 0 ? best / total : 0;
}

/**
 * Estimate the scene light from a whole RGBA frame (Shades of Gray, in linear light).
 * Point-samples about sampleSize^2 pixels (no blending in sRGB), skips pixels with
 * any channel at or above clipLimit and pixels whose brightest channel is below
 * darkLimit (both in linear light).
 * @param {ArrayLike<number>} rgbaData RGBA bytes of the full frame
 * @param {object} [options] values from CONFIG.illuminant
 * @returns {{illuminant: number[], reliability: number, usedFraction: number,
 *   dominance: number}} illuminant is scaled to luminance 1; [1,1,1] when nothing usable
 */
export function estimateIlluminant(rgbaData, options = {}) {
  const o = settings(options);
  const none = { illuminant: [1, 1, 1], reliability: 0, usedFraction: 0, dominance: 1 };
  const pixels = rgbaData ? Math.floor(rgbaData.length / 4) : 0;
  if (pixels === 0) return none;

  const target = Math.max(1, Math.round(o.sampleSize * o.sampleSize));
  const samples = Math.min(pixels, target);
  const step = pixels / samples;

  const nBins = Math.ceil(1 / o.chromaBin);
  const counts = new Uint32Array(nBins * nBins);
  const p = o.p;
  let sr = 0, sg = 0, sb = 0;
  let used = 0, clipped = 0, dark = 0;

  for (let k = 0; k < samples; k++) {
    const i = Math.min(pixels - 1, Math.floor((k + 0.5) * step)) * 4;
    const r = byteToLinear(rgbaData[i] | 0);
    const g = byteToLinear(rgbaData[i + 1] | 0);
    const b = byteToLinear(rgbaData[i + 2] | 0);
    if (r >= o.clipLimit || g >= o.clipLimit || b >= o.clipLimit) { clipped++; continue; }
    if (Math.max(r, g, b) < o.darkLimit) { dark++; continue; }
    used++;
    sr += r ** p; sg += g ** p; sb += b ** p;
    const sum = r + g + b;
    const ci = Math.min(nBins - 1, Math.floor(r / sum / o.chromaBin));
    const cj = Math.min(nBins - 1, Math.floor(g / sum / o.chromaBin));
    counts[ci * nBins + cj]++;
  }

  const usedFraction = used / samples;
  if (used === 0) return { ...none, usedFraction: 0 };

  // Clipped and near-black pixels each count as one "chromaticity": a view that
  // is mostly blown-out white or mostly black is not a varied scene either.
  const dominance = Math.max(
    largestChromaShare(counts, nBins, samples),
    clipped / samples,
    dark / samples,
  );
  const dominanceFactor = clamp01((o.dominanceHigh - dominance) / (o.dominanceHigh - o.dominanceLow));
  const usedFactor = clamp01((usedFraction - o.usedLow) / (o.usedHigh - o.usedLow));

  const raw = [(sr / used) ** (1 / p), (sg / used) ** (1 / p), (sb / used) ** (1 / p)];
  const y = luminance(raw);
  const illuminant = y > 0 ? raw.map((c) => c / y) : [1, 1, 1];

  return {
    illuminant,
    reliability: dominanceFactor * usedFactor,
    usedFraction,
    dominance,
  };
}

/**
 * Per-channel gains that cancel the estimated light; [1,1,1] when unreliable.
 * Full gains keep a neutral patch's luminance; they are shrunk toward 1 by
 * reliability (in log space) and then clamped to [minGain, maxGain].
 * @param {{illuminant: number[], reliability: number}} estimate from estimateIlluminant
 * @param {object} [options] values from CONFIG.illuminant
 * @returns {number[]} [gr, gg, gb]
 */
export function correctionGains(estimate, options = {}) {
  const o = settings(options);
  const rel = clamp01(Number(estimate?.reliability) || 0);
  const e = estimate?.illuminant;
  if (rel === 0 || !e || e.length < 3) return [1, 1, 1];
  const ill = [0, 1, 2].map((c) => Math.max(1e-6, Number(e[c]) || 0));
  const y = luminance(ill);
  return ill.map((c) => {
    const full = y / c;
    return Math.min(o.maxGain, Math.max(o.minGain, full ** rel));
  });
}

/** Multiply a linear colour by gains. @returns {number[]} */
export function applyGains(linear, gains) {
  return [linear[0] * gains[0], linear[1] * gains[1], linear[2] * gains[2]];
}
