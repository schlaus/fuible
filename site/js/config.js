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
    /** Share of sampled pixels in one chromaticity (3x3 bins of `chromaBin`, or all
     *  clipped, or all near-black): no correction at or above `dominanceHigh`, full
     *  correction at or below `dominanceLow`. 0.55 so that 60% coverage gives 0. */
    dominanceLow: 0.35,
    dominanceHigh: 0.55,
    /** Bin width in r/(r+g+b), g/(r+g+b) chromaticity (linear light). */
    chromaBin: 0.02,
    /** Share of usable pixels: no correction at or below `usedLow`, full at `usedHigh`. */
    usedLow: 0.2,
    usedHigh: 0.5,
    /** Linear-light limits: any channel >= clipLimit is clipped; brightest channel
     *  < darkLimit is near-black. Both are ignored by the estimate. */
    clipLimit: 0.98,
    darkLimit: 0.02,
  },
  measure: {
    /** Linear light: any channel >= clipLevel is clipped; brightest < darkLevel is dark. */
    clipLevel: 0.98,
    darkLevel: 0.02,
    /** A pixel is an outlier beyond this many robust deviations from the median. */
    outlierDistance: 3,
    /** Added to the robust deviation (linear) so a flat patch is not over-strict. */
    spreadFloor: 0.01,
    /** Never average fewer than this share of the region's pixels. */
    minKeptFraction: 0.3,
    /** Share of frames trimmed from each end, per channel, when combining frames. */
    frameTrim: 0.2,
  },
});
