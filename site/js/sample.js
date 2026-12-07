// Pure sampling helpers: where the centre box sits in the video frame, and
// the average colour of a block of RGBA pixels.

/**
 * The square of the video frame shown inside the centre box.
 * The view crops the video to a square (object-fit: cover), so the visible
 * square is the centred square with the shorter video side; the box covers
 * `fraction` of it.
 * @param {number} videoWidth  intrinsic frame width (video.videoWidth)
 * @param {number} videoHeight intrinsic frame height (video.videoHeight)
 * @param {number} fraction    box side as a fraction of the shorter side
 * @returns {{x: number, y: number, size: number} | null} whole pixels, or
 *   null when the frame has no size yet
 */
export function sampleRegion(videoWidth, videoHeight, fraction) {
  const w = Math.floor(Number(videoWidth));
  const h = Math.floor(Number(videoHeight));
  if (!(w > 0) || !(h > 0) || !(fraction > 0)) return null;
  const shorter = Math.min(w, h);
  const size = Math.min(shorter, Math.max(1, Math.round(shorter * fraction)));
  return {
    x: Math.floor((w - size) / 2),
    y: Math.floor((h - size) / 2),
    size,
  };
}

const TO_LINEAR = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(value) {
  const c = Math.min(1, Math.max(0, value));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return s * 255;
}

/**
 * Average colour of RGBA pixel data (as from getImageData), averaged in
 * linear light and converted back to sRGB. Alpha is ignored.
 * @param {ArrayLike<number>} data RGBA bytes, 4 per pixel
 * @returns {{r: number, g: number, b: number} | null} channels 0 to 255
 *   (fractional), or null when there are no pixels
 */
export function averageColour(data) {
  const pixels = Math.floor((data?.length ?? 0) / 4);
  if (pixels === 0) return null;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < pixels * 4; i += 4) {
    r += TO_LINEAR[data[i]];
    g += TO_LINEAR[data[i + 1]];
    b += TO_LINEAR[data[i + 2]];
  }
  return {
    r: linearToSrgb(r / pixels),
    g: linearToSrgb(g / pixels),
    b: linearToSrgb(b / pixels),
  };
}
