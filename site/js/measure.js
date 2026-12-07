// Robust measuring of the centre region (STUB; filled in by T-018).

/**
 * Robust linear average of one frame's region, rejecting glare and outliers.
 * @param {ArrayLike<number>} rgbaData RGBA bytes of the region
 * @param {object} [options] values from CONFIG.measure
 * @returns {{linear: number[]|null, spread: number, rejectedFraction: number,
 *   clippedFraction: number, darkFraction: number}} stub: linear null
 */
export function sampleFrame(rgbaData, options = {}) {
  return { linear: null, spread: 0, rejectedFraction: 0, clippedFraction: 0, darkFraction: 0 };
}

/**
 * Rolling window of per-frame results.
 * result() = {linear, noise (per-channel std dev of per-frame means), spread,
 *   rejectedFraction, clippedFraction, darkFraction, frames}, or null until ready.
 * @param {{window?: number, min?: number}} [options]
 */
export function createFrameWindow(options = {}) {
  return {
    push(frameResult) {},
    reset() {},
    ready() {
      return false;
    },
    result() {
      return null;
    },
  };
}
