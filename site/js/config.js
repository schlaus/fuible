// Tunable values. Change them here only; app.js passes them on.

export const CONFIG = Object.freeze({
  /** Side of the centre box as a fraction of the square view (and of the
   *  shorter video side, which is what the square view shows). */
  boxFraction: 0.2 / Math.SQRT2, // half the area of the earlier 0.2 box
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
    /** The surroundings-only estimate (estimateSurroundings): only for a box colour
     *  whose largest over smallest linear channel is at most surroundingsRatio, and
     *  it leaves out frame pixels within surroundingsDistance of the box colour in
     *  r/(r+g+b), g/(r+g+b) chromaticity. Starting values, from made-up scenes only. */
    surroundingsRatio: 2.2,
    surroundingsDistance: 0.03,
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
  /** Accepting a white or grey reference (calibration.js; on the page via
   *  calibrationPage below).
   *  Stricter than `confidence`, since one bad reference skews every later name.
   *  Untested on a real phone. */
  calibration: {
    /** Share of box pixels with a channel at or above measure.clipLevel. */
    clipLimit: 0.05,
    /** Brightest linear channel of the reference: at or above maxLevel counts as
     *  clipped (about sRGB 250), below minLevel as dark (about sRGB 63). */
    maxLevel: 0.95,
    minLevel: 0.05,
    /** Share of box pixels whose brightest channel is below measure.darkLevel. */
    darkLimit: 0.1,
    /** Share of box pixels left out as outliers, glare or dark. */
    rejectLimit: 0.15,
    /** Frame-to-frame std dev (linear, largest channel) relative to the brightest
     *  linear channel of the reference. */
    noiseLimit: 0.02,
    /** Allowed per-channel gains; outside them the reference is "not neutral".
     *  Same bounds as the automatic light correction. */
    minGain: 0.6,
    maxGain: 1.7,
  },
  /** Colour from flashlight off and on with the camera locked (differential.js,
   *  camera.js lockCamera; on the page through the flashlight offer, comparison.js).
   *  Starting values, untested on a
   *  real phone: any doubt refuses the result. */
  differential: {
    /** The flashlight-on reading: share of box pixels with a channel at or above
     *  measure.clipLevel, and the highest allowed brightest linear channel. */
    clipLimit: 0.05,
    maxLevel: 0.95,
    /** Share of box pixels left out as outliers, glare or dark, in any reading. */
    rejectLimit: 0.3,
    /** Frame-to-frame std dev (linear, largest channel) of any reading, relative
     *  to the brightest linear channel of the flashlight-on reading. */
    noiseLimit: 0.02,
    /** The flashlight's addition: brightest linear channel at least minDifference,
     *  and at least this share of the flashlight-on luminance. */
    minDifference: 0.01,
    minFlashShare: 0.2,
    /** Largest channel change between the off readings before and after the
     *  flashlight, relative to the flashlight's brightest channel. */
    driftLimit: 0.05,
    /** A channel darker with the flashlight on by more than this many std devs
     *  (plus driftLimit) means the lock or the scene did not hold. */
    noiseSigmas: 3,
    /** The flashlight's colour as the locked camera sees it, linear [r, g, b].
     *  Mock: assumed neutral. Replace once measured on real phones (the locked
     *  white balance is the room's, so a white LED may look bluish). */
    flashTint: [1, 1, 1],
    /** Relative tolerance when reading locked camera settings back (exposure
     *  time, ISO, colour temperature, exposure compensation). */
    settingTolerance: 0.02,
    /** Running the sequence (comparison.js). Longest wait, in milliseconds, for one
     *  reading (settle frames plus a full window, about 1.2 s at 30 frames/s);
     *  beyond it frames are taken as not arriving and the plain flashlight is used. */
    readingTimeoutMs: 6000,
    /** Same thing still in the box: OKLab distance between a live reading's
     *  observed colour and the one taken right after the comparison. Includes
     *  lightness, since the result holds only at the same distance. Starting
     *  value, untested on a real phone. */
    sameThingTolerance: 0.04,
  },
  /** Neutral or chromatic, then nearest name (naming.js). Live on the page. */
  classify: {
    /** Linear light. Channel differences at or below this always count as noise,
     *  even when the reported noise is zero or missing (about 18 sRGB steps above
     *  black, under 2 steps at mid grey). */
    noiseFloor: 0.006,
    /** Reported per-channel noise (std dev) counts this many times, per channel pair. */
    noiseSigmas: 3,
    /** The reported-noise part of that allowance (not noiseFloor) is at most this
     *  share of the colour's brightest linear channel. Starting value, untested
     *  on a real phone. */
    noiseCapShare: 0.5,
    /** OKLCH chroma at or below which a colour is neutral, as [lightness, chroma]
     *  points joined by straight lines and flat beyond the ends. Higher near black
     *  (casts in shadows; dark colours have their own rule below) and near white
     *  (white-balance casts), lowest at mid grey. Ivory (C 0.020) and beige
     *  (C 0.033, L 0.96) stay neutral; pale pink (C 0.040, L 0.91) and light
     *  blue (C 0.049, L 0.86) do not. */
    neutralChroma: [[0.3, 0.04], [0.6, 0.025], [1, 0.038]],
    /** Below this OKLab lightness a colour is "dark": it is also chromatic when
     *  (max - min) / max of its linear channels reaches `darkRelative`, and it is
     *  matched as if lit up towards this lightness. */
    darkLightness: 0.4,
    darkRelative: 0.6,
    /** Share of the gap to `darkLightness` a dark colour keeps when matched
     *  (0 = every dark colour matched at that lightness, 1 = no lift). */
    darkKeep: 0.25,
  },
  /** The short hint under "It's X" when Fuible is unsure (app.js). Provisional
   *  wording: replace once the owner settles the texts. */
  hint: {
    /** A new sure/unsure state must last this many display updates (each
     *  sampleIntervalMs) before the hint changes, so it does not flicker. */
    hold: 5,
    /** One text per judgeConfidence reason. */
    texts: {
      dark: 'Not sure. Try more light.',
      glare: 'Not sure. Avoid the glare.',
      mixed: 'Not sure. Fill the box with one colour.',
      unsteady: 'Not sure. Hold steady.',
      surface: 'Not sure. Calibrate on white or grey.',
      plain: 'Not sure. Show more colours around it.',
      dim: 'Not sure. Try more light.',
      light: 'Not sure. Try different light.',
      close: 'Not sure. Close to another name.',
    },
  },
  /** The flashlight (app.js). Starting values, untested on a real phone. */
  flashlight: {
    /** Frames not fed to the measurement after any flashlight switch, while auto
     *  exposure and white balance settle (about half a second at 30 frames/s). */
    settleFrames: 15,
    /** The button offered when Fuible is unsure. Provisional wording. */
    offerLabel: 'Try with flashlight',
    /** The hint line while the flashlight off/on comparison runs. Provisional
     *  wording: replace once the owner settles it. */
    measuringText: 'Hold still. Measuring…',
  },
  /** Calibrating on the page against something white or grey (app.js). Kept for
   *  the session only. Provisional wording: replace once the owner settles it. */
  calibrationPage: {
    /** Button and label texts, by element id. */
    labels: {
      calibrate: 'Calibrate',
      'use-reference': 'Use this',
      'cancel-calibration': 'Cancel',
      calibrated: 'Calibrated',
      'clear-calibration': 'Clear',
    },
    /** Shown in the hint line from Calibrate until Use this or Cancel. */
    step: 'Box a different white or grey thing',
    /** Shown instead when the reference is refused, one per calibrationFrom reason. */
    refused: {
      'no reading': 'Hold it there, then Use this.',
      clipped: 'Too bright. Try less light.',
      dark: 'Too dark. Try more light.',
      mixed: 'Fill the whole box with it.',
      unsteady: 'Hold steady, then Use this.',
      'not neutral': 'Looks coloured. Try white or grey.',
    },
  },
  /** Sure or unsure (confidence.js, shown on the page). Each figure is divided by
   *  its limit; at or above 1 the name is unsure. Untested on a real phone. */
  confidence: {
    /** Share of box pixels whose brightest channel is below measure.darkLevel. */
    darkLimit: 0.5,
    /** Share of box pixels with a channel at or above measure.clipLevel. */
    clipLimit: 0.2,
    /** Share of box pixels left out as outliers, glare or dark (mixed box). */
    rejectLimit: 0.3,
    /** Frame-to-frame std dev (linear, largest channel) relative to the brightest
     *  linear channel of the colour, itself at least `noiseBrightnessFloor`. Pixel
     *  noise averages away over the box; flicker and movement do not. */
    noiseLimit: 0.03,
    noiseBrightnessFloor: 0.05,
    /** Below this light-estimate reliability, the name must survive a warm and a
     *  cool gain shift of `lightShift` (linear gains [1±s, 1, 1∓s]). Low
     *  reliability alone is normal (one colour filling the view). */
    lightTrusted: 0.5,
    lightShift: 0.1,
    /** 'plain' (checked before the light shift, same untrusted-light condition):
     *  a light colour (OKLab L at least plainLightness) whose largest over smallest
     *  linear channel is at most plainRatio (a tint a light could cause) and whose
     *  name differs from a grey's of the same luminance. Starting values, from
     *  made-up scenes only. */
    plainLightness: 0.6,
    plainRatio: 2.2,
    /** 'dim' (after 'plain', before the light shift; calibrated or not): a neutral
     *  colour named one of dimNames, at least dimLightness (OKLab L), whose applied
     *  gains have largest over smallest at least dimGainRatio (a coloured cast was
     *  removed). Light correction removes the colour of dim light but not its
     *  dimness, so a white can read as grey. Starting values, made-up scenes only. */
    dimNames: ['Grey', 'Light grey'],
    dimLightness: 0.7,
    dimGainRatio: 1.25,
    /** OKLab distance by which the runner-up name must be farther away. */
    closeMargin: 0.02,
    /** Relative colourfulness change that must not flip grey and colour
     *  (classifyColour's cutoffMargin). */
    cutoffMargin: 0.1,
  },
});
