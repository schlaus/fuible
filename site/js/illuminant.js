// Light estimation (STUB; filled in by T-017). Linear colours are [r,g,b] in 0-1.

/**
 * Estimate the scene light from a whole RGBA frame (Shades of Gray, in linear light).
 * @param {ArrayLike<number>} rgbaData RGBA bytes of the full frame
 * @param {object} [options] values from CONFIG.illuminant
 * @returns {{illuminant: number[], reliability: number, usedFraction: number}}
 *   stub: neutral light, reliability 0
 */
export function estimateIlluminant(rgbaData, options = {}) {
  return { illuminant: [1, 1, 1], reliability: 0, usedFraction: 0 };
}

/**
 * Per-channel gains that cancel the estimated light; [1,1,1] when unreliable.
 * @returns {number[]} [gr, gg, gb]
 */
export function correctionGains(estimate, options = {}) {
  return [1, 1, 1];
}

/** Multiply a linear colour by gains. @returns {number[]} */
export function applyGains(linear, gains) {
  return [linear[0] * gains[0], linear[1] * gains[1], linear[2] * gains[2]];
}
