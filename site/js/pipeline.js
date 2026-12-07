// Combines light estimation and robust measuring into one reading (not yet wired
// into app.js). Pure: takes RGBA bytes, keeps a rolling window, nothing leaves
// the device.
//
// Each frame gives a region measurement and a whole-frame light estimate. Both are
// kept over the same window. The light is combined by taking the median of each
// illuminant channel and of the reliability, so one odd frame does not change the
// correction; the gains are worked out from that combined estimate.

import { linearToSrgb } from './color.js';
import { CONFIG } from './config.js';
import { estimateIlluminant, correctionGains, applyGains } from './illuminant.js';
import { sampleFrame, createFrameWindow } from './measure.js';

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const toSrgb = ([r, g, b]) => ({ r: linearToSrgb(r), g: linearToSrgb(g), b: linearToSrgb(b) });

/**
 * @param {object} [config] CONFIG-like object with frames, illuminant, measure
 *   blocks; anything left out comes from CONFIG
 * @returns {{addFrame(regionData, fullFrameData): void, reset(): void,
 *   setCalibration(gains: number[]|null): void, reading(): object|null}}
 *   addFrame takes RGBA bytes of the centre region and of the whole frame; a frame
 *   with an empty region is ignored. reset() clears frames, not the calibration.
 *   reading() is null until the minimum number of frames, else:
 *   - observed {r,g,b}: the camera's colour, sRGB 0-255 (fractional), uncorrected
 *   - colour {r,g,b}: the same, light-corrected (clamped to 0-255)
 *   - noise [r,g,b]: frame-to-frame std dev in linear light, times the gains
 *     (so it belongs to `colour`, before clamping)
 *   - stats {frames, rejectedFraction, clippedFraction, darkFraction,
 *     illuminantReliability, gains, calibrated}: gains are the calibration's when
 *     calibrated, else from the light estimate; illuminantReliability is always
 *     the estimate's
 */
export function createPipeline(config = {}) {
  const frames = { ...CONFIG.frames, ...config.frames };
  const illuminant = { ...CONFIG.illuminant, ...config.illuminant };
  const measure = { ...CONFIG.measure, ...config.measure };

  const colours = createFrameWindow({ ...frames, frameTrim: measure.frameTrim });
  let lights = [];
  let calibration = null;

  return {
    /**
     * Use fixed gains (from calibrationFrom) in place of the light estimate, or
     * null to go back to the estimate. Kept across reset(); the page decides when
     * to drop it (e.g. on camera switch).
     */
    setCalibration(gains) {
      if (gains === null || gains === undefined) {
        calibration = null;
        return;
      }
      if (!Array.isArray(gains) || gains.length !== 3 || !gains.every((k) => Number.isFinite(k) && k > 0)) {
        throw new TypeError('calibration gains must be three positive numbers, or null');
      }
      calibration = Object.freeze([...gains]);
    },
    addFrame(regionData, fullFrameData) {
      const sample = sampleFrame(regionData, measure);
      if (!sample.linear) return;
      colours.push(sample);
      lights.push(estimateIlluminant(fullFrameData, illuminant));
      if (lights.length > frames.window) lights.shift();
    },
    reset() {
      colours.reset();
      lights = [];
    },
    reading() {
      const measured = colours.result();
      if (!measured) return null;
      const light = {
        illuminant: [0, 1, 2].map((c) => median(lights.map((l) => l.illuminant[c]))),
        reliability: median(lights.map((l) => l.reliability)),
      };
      const gains = calibration ? [...calibration] : correctionGains(light, illuminant);
      return {
        observed: toSrgb(measured.linear),
        colour: toSrgb(applyGains(measured.linear, gains)),
        noise: applyGains(measured.noise, gains),
        stats: {
          frames: measured.frames,
          rejectedFraction: measured.rejectedFraction,
          clippedFraction: measured.clippedFraction,
          darkFraction: measured.darkFraction,
          illuminantReliability: light.reliability,
          gains,
          calibrated: calibration !== null,
        },
      };
    },
  };
}
