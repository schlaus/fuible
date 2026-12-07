// Tunable values. Change them here only; app.js passes them on.

export const CONFIG = Object.freeze({
  /** Side of the centre box as a fraction of the square view (and of the
   *  shorter video side, which is what the square view shows). */
  boxFraction: 0.2,
  /** How often the centre box is sampled, in milliseconds. */
  sampleIntervalMs: 100,
  /** Shade level passed to nameColour; 1 = the eleven basic colours. */
  shadeLevel: 1,
});
