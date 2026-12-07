// Tunable values. Change them here only; app.js passes them on.

export const CONFIG = Object.freeze({
  /** Side of the centre box as a fraction of the square view (and of the
   *  shorter video side, which is what the square view shows). */
  boxFraction: 0.2,
  /** How often the centre box is sampled, in milliseconds. */
  sampleIntervalMs: 100,
  /** Starting shade level; 1 = the eleven basic colours. */
  shadeLevel: 1,

  // Starting values for the measuring pipeline (not wired in yet).
  frames: { window: 20, min: 15 },
  illuminant: {
    p: 6,
    sampleSize: 64,
    minGain: 0.6,
    maxGain: 1.7,
    /** Share of pixels in one chromaticity bin: no correction above `dominanceHigh`,
     *  full correction below `dominanceLow`. */
    dominanceLow: 0.5,
    dominanceHigh: 0.8,
    clipLimit: 0.98,
    darkLimit: 0.02,
  },
  measure: {
    clipLevel: 0.98,
    darkLevel: 0.02,
    outlierDistance: 3,
    minKeptFraction: 0.3,
  },
});
