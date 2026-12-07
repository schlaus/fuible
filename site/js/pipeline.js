// Combines light estimation and robust measuring (STUB; not wired into app.js).

/**
 * @param {object} config CONFIG-like object with frames, illuminant, measure blocks
 * @returns {{addFrame(regionData, fullFrameData): void, reset(): void, reading(): object|null}}
 *   reading() is null until ready, else {observed {r,g,b 0-255}, colour {r,g,b 0-255,
 *   light-corrected}, noise, stats {frames, rejectedFraction, clippedFraction,
 *   darkFraction, illuminantReliability, gains}}. Stub: always null.
 */
export function createPipeline(config = {}) {
  return {
    addFrame(regionData, fullFrameData) {},
    reset() {},
    reading() {
      return null;
    },
  };
}
