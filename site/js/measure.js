// Robust measuring of the centre region: per-frame spatial average in linear light
// with glare and outlier rejection, and a rolling window combining frames.
//
// Per frame:
//  1. Bytes -> linear light. A pixel is "clipped" if any channel >= clipLevel and
//     "dark" if its brightest channel < darkLevel.
//  2. Candidates are the pixels that are neither clipped nor dark. If fewer than
//     minKeptFraction of the pixels are candidates (a white object filling the box
//     and blown out, or a black patch), all pixels are candidates: such a patch is
//     the object, not glare, and still gets a colour.
//  3. Per channel median and MAD of the candidates; a pixel is an outlier when any
//     channel is more than outlierDistance robust deviations (1.4826 * MAD, plus
//     spreadFloor so a perfectly flat patch is not over-strict) from the median.
//     Glare spots and stray pixels go here; a uniformly white object does not,
//     because its median is white.
//  4. Never reject everything: if fewer than minKeptFraction of all pixels survive,
//     fall back to the candidates, and if those are too few, to all pixels.
//
// Across frames: per-channel trimmed mean (frameTrim from each end), so one bad
// frame is dropped. Noise is the per-channel standard deviation of the per-frame
// means that survive the same trim.

import { byteToLinear } from './color.js';
import { CONFIG } from './config.js';

function settings(options) {
  return { ...CONFIG.measure, ...options };
}

function median(values, count) {
  const sorted = Float64Array.from(values.subarray(0, count)).sort();
  const mid = count >> 1;
  return count % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function meanAndSpread(lin, indices) {
  const n = indices.length;
  const sum = [0, 0, 0];
  const sq = [0, 0, 0];
  for (const i of indices) {
    for (let c = 0; c < 3; c++) {
      const v = lin[i * 3 + c];
      sum[c] += v;
      sq[c] += v * v;
    }
  }
  const linear = sum.map((s) => s / n);
  const sd = sq.map((s, c) => Math.sqrt(Math.max(0, s / n - linear[c] * linear[c])));
  return { linear, spread: (sd[0] + sd[1] + sd[2]) / 3 };
}

/**
 * Robust linear average of one frame's region, rejecting glare and outliers.
 * @param {ArrayLike<number>} rgbaData RGBA bytes of the region
 * @param {object} [options] values from CONFIG.measure
 * @returns {{linear: number[]|null, spread: number, rejectedFraction: number,
 *   clippedFraction: number, darkFraction: number}} linear is null only for an
 *   empty region. spread = mean per-channel std dev of the kept pixels (linear).
 *   rejectedFraction = share of pixels left out of the average.
 */
export function sampleFrame(rgbaData, options = {}) {
  const o = settings(options);
  const n = Math.floor(rgbaData.length / 4);
  if (n === 0) {
    return { linear: null, spread: 0, rejectedFraction: 0, clippedFraction: 0, darkFraction: 0 };
  }

  const lin = new Float64Array(n * 3);
  const candidates = [];
  let clipped = 0;
  let dark = 0;
  for (let i = 0; i < n; i++) {
    const r = byteToLinear(rgbaData[i * 4]);
    const g = byteToLinear(rgbaData[i * 4 + 1]);
    const b = byteToLinear(rgbaData[i * 4 + 2]);
    lin[i * 3] = r;
    lin[i * 3 + 1] = g;
    lin[i * 3 + 2] = b;
    const isClipped = r >= o.clipLevel || g >= o.clipLevel || b >= o.clipLevel;
    const isDark = Math.max(r, g, b) < o.darkLevel;
    if (isClipped) clipped++;
    else if (isDark) dark++;
    else candidates.push(i);
  }

  const minKept = Math.max(1, Math.ceil(o.minKeptFraction * n));
  const all = Array.from({ length: n }, (_, i) => i);
  const base = candidates.length >= minKept ? candidates : all;

  // Robust centre and scale per channel over the base set.
  const buf = new Float64Array(base.length);
  const centre = [0, 0, 0];
  const scale = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < base.length; k++) buf[k] = lin[base[k] * 3 + c];
    centre[c] = median(buf, base.length);
    for (let k = 0; k < base.length; k++) buf[k] = Math.abs(buf[k] - centre[c]);
    scale[c] = 1.4826 * median(buf, base.length) + o.spreadFloor;
  }

  const kept = [];
  for (const i of base) {
    let worst = 0;
    for (let c = 0; c < 3; c++) {
      worst = Math.max(worst, Math.abs(lin[i * 3 + c] - centre[c]) / scale[c]);
    }
    if (worst <= o.outlierDistance) kept.push(i);
  }

  const used = kept.length >= minKept ? kept : base;
  const { linear, spread } = meanAndSpread(lin, used);
  return {
    linear,
    spread,
    rejectedFraction: 1 - used.length / n,
    clippedFraction: clipped / n,
    darkFraction: dark / n,
  };
}

function trimmedStats(values, trim) {
  const sorted = [...values].sort((a, b) => a - b);
  const cut = Math.min(Math.floor(sorted.length * trim), Math.floor((sorted.length - 1) / 2));
  const kept = sorted.slice(cut, sorted.length - cut);
  // Exact for identical values (avoids rounding noise in the sum).
  if (kept[0] === kept[kept.length - 1]) return { mean: kept[0], sd: 0 };
  const mean = kept.reduce((s, v) => s + v, 0) / kept.length;
  const variance = kept.reduce((s, v) => s + (v - mean) ** 2, 0) / kept.length;
  return { mean, sd: Math.sqrt(variance) };
}

/**
 * Rolling window of per-frame results (from sampleFrame). Frames without a colour
 * are ignored.
 * result() = {linear, noise (per-channel std dev of the per-frame means left after
 *   trimming), spread, rejectedFraction, clippedFraction, darkFraction (means over
 *   the window), frames}, or null until ready.
 * @param {{window?: number, min?: number, frameTrim?: number}} [options]
 *   window/min default to CONFIG.frames, frameTrim to CONFIG.measure.
 */
export function createFrameWindow(options = {}) {
  const o = { ...CONFIG.frames, frameTrim: CONFIG.measure.frameTrim, ...options };
  let frames = [];
  return {
    push(frameResult) {
      if (!frameResult || !frameResult.linear) return;
      frames.push(frameResult);
      if (frames.length > o.window) frames = frames.slice(frames.length - o.window);
    },
    reset() {
      frames = [];
    },
    ready() {
      return frames.length >= o.min;
    },
    result() {
      if (frames.length < o.min || frames.length === 0) return null;
      const linear = [];
      const noise = [];
      for (let c = 0; c < 3; c++) {
        const { mean, sd } = trimmedStats(
          frames.map((f) => f.linear[c]),
          o.frameTrim,
        );
        linear.push(mean);
        noise.push(sd);
      }
      const avg = (key) => frames.reduce((s, f) => s + (f[key] || 0), 0) / frames.length;
      return {
        linear,
        noise,
        spread: avg('spread'),
        rejectedFraction: avg('rejectedFraction'),
        clippedFraction: avg('clippedFraction'),
        darkFraction: avg('darkFraction'),
        frames: frames.length,
      };
    },
  };
}
