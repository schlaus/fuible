// The result line ("It's X") drawn as puffy, bouncy letters like the owner's logo,
// without font files: a small stroke alphabet of our own, drawn as inline SVG.
//
// Each glyph is a set of centre-line paths. A letter is painted as the same path
// stroked several times with round caps and joins, widest first: a navy outline,
// a thin cream rim, a deep blue fill, a brighter blue core nudged up and left,
// and a thin white highlight nudged further up and left. Each letter gets a small
// fixed tilt and lift from LETTERING.bounce, so the line looks the same every time
// and on every phone.
//
// The element keeps the plain sentence as its only text (in a visually hidden
// span); the SVG is aria-hidden and holds no text, so screen readers and checks
// read the sentence. A character without a glyph shows the whole line as plain
// text. Building the markup is pure (no DOM), so it runs under node.
//
// Glyph units: baseline at y = 0, capitals reach y = -12, small letters y = -8,
// descenders y = 4.5. x runs from 0 to the glyph's width w.

/** Every tunable in one place. Widths are in glyph units. */
export const LETTERING = {
  colours: {
    outline: '#0B2F7A',
    rim: '#F5DDB8',
    fill: '#0A3FB0',
    core: '#1E5FD9',
    highlight: '#ffffff',
  },
  widths: {
    fill: 3.0,
    rim: 0.2, // each side of the fill
    outline: 0.5, // each side of the rim
    core: 2.4,
    highlight: 0.35,
  },
  /** How far the core and the highlight sit up and left of the centre line. */
  offsets: {
    core: [-0.2, -0.25],
    highlight: [-0.45, -0.55],
  },
  highlightOpacity: 0.85,
  /** Centre-line gap between letters, and the extra width of a space. */
  tracking: 5,
  space: 2.5,
  /** Repeating per-letter tilt (degrees) and lift (units, negative is up). */
  bounce: {
    rotate: [-4, 3, -2, 4, -3, 2, -1],
    dy: [0, -0.6, 0.3, -0.4, 0.5, -0.2, 0.2],
  },
  /** Drawing box: from above the capitals to below the descenders. */
  top: -14.8,
  bottom: 6.8,
  /** Height of the drawing in em; the line keeps its CSS line-height of 1.2. */
  heightEm: 1.2,
};

const g = (w, d) => ({ w, d });

/** Centre-line glyphs. Keep shapes plain: the name matters more than the bounce. */
export const GLYPHS = {
  ' ': g(LETTERING.space, ''),
  "'": g(0.6, 'M0.5 -12.6 L0.2 -9.4'),
  '’': g(0.6, 'M0.5 -12.6 L0.2 -9.4'),
  '…': g(8.8, 'M0 -0.6 l0.01 0 M4.4 -0.6 l0.01 0 M8.8 -0.6 l0.01 0'),
  '.': g(0, 'M0 -0.6 l0.01 0'),
  '-': g(3.6, 'M0 -4 H3.6'),

  A: g(7.2, 'M0 0 L3.6 -12 L7.2 0 M1.2 -4 H6'),
  B: g(6.8, 'M0 0 V-12 H3.6 Q6.2 -12 6.2 -9 Q6.2 -6.2 3.6 -6.2 H0 M3.6 -6.2 H4 Q6.8 -6.2 6.8 -3.1 Q6.8 0 4 0 H0'),
  C: g(7, 'M6.5 -10.2 A3.8 6 0 1 0 6.5 -1.8'),
  D: g(7, 'M0 0 V-12 H2.5 Q7 -12 7 -6 Q7 0 2.5 0 Z'),
  E: g(5.8, 'M5.8 -12 H0 V0 H5.8 M0 -6 H4.8'),
  F: g(5.8, 'M5.8 -12 H0 V0 M0 -6 H4.8'),
  G: g(7.6, 'M6.5 -10.2 A3.8 6 0 1 0 7.6 -6 H4.4'),
  H: g(6.4, 'M0 -12 V0 M6.4 -12 V0 M0 -6 H6.4'),
  I: g(3.6, 'M0 -12 H3.6 M1.8 -12 V0 M0 0 H3.6'),
  J: g(5, 'M5 -12 V-3.5 Q5 0 2.4 0 Q0 0 -0.2 -2.4'),
  K: g(6.6, 'M0 -12 V0 M6.2 -12 L0 -4.6 M2.3 -7.2 L6.6 0'),
  L: g(5.4, 'M0 -12 V0 H5.4'),
  M: g(8, 'M0 0 V-12 L4 -4 L8 -12 V0'),
  N: g(6.4, 'M0 0 V-12 L6.4 0 V-12'),
  O: g(8, 'M0 -6 a4 6 0 1 0 8 0 a4 6 0 1 0 -8 0'),
  P: g(6.6, 'M0 0 V-12 H3.6 Q6.6 -12 6.6 -8.8 Q6.6 -5.6 3.6 -5.6 H0'),
  Q: g(8, 'M0 -6 a4 6 0 1 0 8 0 a4 6 0 1 0 -8 0 M5 -2.5 L8.4 0.8'),
  R: g(6.8, 'M0 0 V-12 H3.6 Q6.6 -12 6.6 -8.8 Q6.6 -5.6 3.6 -5.6 H0 M3.2 -5.6 L6.8 0'),
  S: g(6.6, 'M6.2 -10.4 C5.4 -12.4 0.5 -12.8 0.5 -9 C0.5 -5.6 6.6 -6.6 6.6 -3 C6.6 0.8 1.2 0.6 0.2 -1.6'),
  T: g(7, 'M0 -12 H7 M3.5 -12 V0'),
  U: g(6.6, 'M0 -12 V-4 Q0 0 3.3 0 Q6.6 0 6.6 -4 V-12'),
  V: g(7, 'M0 -12 L3.5 0 L7 -12'),
  W: g(10, 'M0 -12 L2.4 0 L5 -8 L7.6 0 L10 -12'),
  X: g(6.6, 'M0 -12 L6.6 0 M6.6 -12 L0 0'),
  Y: g(6.8, 'M0 -12 L3.4 -5.8 L6.8 -12 M3.4 -5.8 V0'),
  Z: g(6.4, 'M0 -12 H6.4 L0 0 H6.4'),

  a: g(6, 'M6 -4 a3 4 0 1 0 -6 0 a3 4 0 1 0 6 0 M6 -8 V0'),
  b: g(6, 'M0 -12 V0 M0 -4 a3 4 0 1 1 6 0 a3 4 0 1 1 -6 0'),
  c: g(6, 'M5.3 -6.57 A3 4 0 1 0 5.3 -1.43'),
  d: g(6, 'M6 -4 a3 4 0 1 0 -6 0 a3 4 0 1 0 6 0 M6 -12 V0'),
  e: g(6, 'M0 -4 H6 A3 4 0 1 0 5.3 -1.43'),
  f: g(5.5, 'M5.5 -11.5 Q1.5 -13 1.5 -9 V0 M-0.2 -8 H4.5'),
  g: g(6, 'M6 -4 a3 4 0 1 0 -6 0 a3 4 0 1 0 6 0 M6 -8 V1.5 Q6 4.5 3 4.5 Q0.8 4.5 0.3 3'),
  h: g(6, 'M0 -12 V0 M0 -4.5 Q0 -8 3 -8 Q6 -8 6 -4.5 V0'),
  i: g(0.6, 'M0.3 -7.5 V0 M0.3 -11.8 l0.01 0'),
  j: g(2.4, 'M2.4 -7.5 V2 Q2.4 4.5 -0.2 4.5 M2.4 -11.8 l0.01 0'),
  k: g(5.5, 'M0 -12 V0 M5 -8 L0 -3 M1.8 -4.6 L5.5 0'),
  l: g(2.6, 'M0.3 -12 V-2.2 Q0.3 0 2.6 0'),
  m: g(10.4, 'M0 -8 V0 M0 -5 Q0 -8 2.6 -8 Q5.2 -8 5.2 -5 V0 M5.2 -5 Q5.2 -8 7.8 -8 Q10.4 -8 10.4 -5 V0'),
  n: g(6, 'M0 -8 V0 M0 -4.5 Q0 -8 3 -8 Q6 -8 6 -4.5 V0'),
  o: g(6.4, 'M0 -4 a3.2 4 0 1 0 6.4 0 a3.2 4 0 1 0 -6.4 0'),
  p: g(6, 'M0 -8 V4.5 M0 -4 a3 4 0 1 1 6 0 a3 4 0 1 1 -6 0'),
  q: g(6, 'M6 -4 a3 4 0 1 0 -6 0 a3 4 0 1 0 6 0 M6 -8 V4.5'),
  r: g(4.5, 'M0 -8 V0 M0 -4 Q0 -8 4.5 -7.8'),
  s: g(5.6, 'M5.2 -7 C4.6 -8.2 0.4 -8.6 0.4 -6 C0.4 -3.8 5.6 -4.4 5.6 -2 C5.6 0.6 1 0.4 0.2 -1'),
  t: g(4, 'M1.5 -10.5 V-2 Q1.5 0 4 0 M-0.2 -8 H4'),
  u: g(6, 'M0 -8 V-3.5 Q0 0 3 0 Q6 0 6 -3.5 M6 -8 V0'),
  v: g(6, 'M0 -8 L3 0 L6 -8'),
  w: g(8.8, 'M0 -8 L2.2 0 L4.4 -6 L6.6 0 L8.8 -8'),
  x: g(5.5, 'M0 -8 L5.5 0 M5.5 -8 L0 0'),
  y: g(6, 'M0 -8 L3.1 -0.5 M6 -8 L2.2 2.5 Q1.4 4.5 -0.2 4.5'),
  z: g(5.5, 'M0 -8 H5.5 L0 0 H5.5'),
};

const round = (n) => Math.round(n * 100) / 100;

/** True when every character of text has a glyph. */
export function canLetter(text) {
  return [...text].every((char) => Object.hasOwn(GLYPHS, char));
}

/**
 * Where each letter goes: { letters: [{ char, d, x, w, rotate, dy }], width }, or
 * null when a character has no glyph. Spaces take room but are not listed.
 */
export function layoutText(text) {
  if (!canLetter(text)) return null;
  const { tracking, bounce } = LETTERING;
  const letters = [];
  let x = 0;
  let index = 0;
  for (const char of text) {
    const { w, d } = GLYPHS[char];
    if (d) {
      letters.push({
        char, d, x, w,
        rotate: bounce.rotate[index % bounce.rotate.length],
        dy: bounce.dy[index % bounce.dy.length],
      });
      index += 1;
    }
    x += w + tracking;
  }
  return { letters, width: Math.max(0, x - tracking) };
}

/** One letter: the same centre line stroked in layers, widest first. */
function letterSvg({ d, x, w, rotate, dy }) {
  const { colours, widths, offsets, highlightOpacity } = LETTERING;
  const rim = widths.fill + 2 * widths.rim;
  const outline = rim + 2 * widths.outline;
  const layer = (colour, width, offset, extra = '') => {
    const shift = offset ? ` transform="translate(${offset[0]} ${offset[1]})"` : '';
    return `<path d="${d}" stroke="${colour}" stroke-width="${round(width)}"${shift}${extra}/>`;
  };
  const transform = `translate(${round(x)} ${round(dy)}) rotate(${rotate} ${round(w / 2)} -6)`;
  return `<g transform="${transform}">`
    + layer(colours.outline, outline)
    + layer(colours.rim, rim)
    + layer(colours.fill, widths.fill)
    + layer(colours.core, widths.core, offsets.core)
    + layer(colours.highlight, widths.highlight, offsets.highlight, ` stroke-opacity="${highlightOpacity}"`)
    + '</g>';
}

/** The SVG drawing of text (no text nodes, aria-hidden), or null if a glyph is missing. */
export function letteringSvg(text) {
  const layout = layoutText(text);
  if (!layout) return null;
  const { top, bottom, heightEm, widths } = LETTERING;
  const pad = widths.fill / 2 + widths.rim + widths.outline + 0.5;
  const left = -pad;
  const width = layout.width + 2 * pad;
  const height = bottom - top;
  const widthEm = round((width / height) * heightEm);
  // Parsed as HTML (innerHTML), so the SVG namespace needs no xmlns.
  return `<svg class="lettering" aria-hidden="true" focusable="false"`
    + ` viewBox="${round(left)} ${top} ${round(width)} ${round(height)}" width="${widthEm}em" height="${heightEm}em"`
    + ` fill="none" stroke-linecap="round" stroke-linejoin="round">`
    + layout.letters.map(letterSvg).join('')
    + '</svg>';
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** innerHTML for the line: the plain sentence (visually hidden) and its drawing,
 *  or null when the text cannot be drawn. */
export function letteringMarkup(text) {
  const svg = letteringSvg(text);
  if (svg === null) return null;
  return `<span class="visually-hidden">${escapeHtml(text)}</span>${svg}`;
}

/** What each element last showed, so the same text is not drawn again. */
const shown = new WeakMap();

/**
 * Show text in element as lettering, or as plain text when a character has no
 * glyph. Does nothing when the element already shows this text (it is aria-live).
 * Returns true when the element was rewritten.
 */
export function writeLettering(element, text) {
  if (shown.get(element) === text) return false;
  const markup = letteringMarkup(text);
  if (markup === null) element.textContent = text;
  else element.innerHTML = markup;
  shown.set(element, text);
  return true;
}
