# AGENTS.md

How to build, test and lay out work in this repository. Written for agents that
work unattended on one board task at a time.

## What this is

Fuible is a static web page. It shows the phone's camera in a square view,
averages the colour in a centre box and says "It's X" in plain colour names.
It is published from `site/` to https://schlaus.github.io/fuible.

## Stack

- Plain HTML, CSS and ES modules. There is no framework, no bundler, no build
  step and no dependencies, so `npm install` is not needed.
- Tests use Node's built-in runner (`node:test`, `node:assert`) and nothing else.
- Do not add a dependency, build step or new check without saying so in your
  result, because the driver's checks would have to change too.

## Build and preview

- **Build:** there is none. `site/` is served exactly as it is.
- **Local preview:** the camera only works on `localhost` or https, not
  `file://`. Serve the folder and open http://localhost:8000:
  `python3 -m http.server -d site 8000`
- **Publish:** `.github/workflows/pages.yml` deploys `site/` to GitHub Pages on
  every push to `main` that changes `site/**`, or when someone runs it by hand.
  Nothing outside `site/` is published.

## Test

- Run `npm test`, which is the same as `node --test`. This is the check the
  driver runs.
- With no arguments, `node --test` picks up every `.js`, `.mjs` and `.cjs`
  file in `test/`. **Every file there runs as a test**, so put no helpers,
  fixtures or scratch files in `test/`.
- Tests read site files as text (`readFileSync` with `new URL('../site/…',
  import.meta.url)`) or import the pure modules directly. Fake browser APIs
  (media devices, tracks) inline in the test file; see `test/controls.test.js`.
- Agents often have no shell. If you could not run the tests, say so and name
  the test files the driver should look at. Do not claim results you have not
  seen.

## Layout

| Path | What it holds |
| --- | --- |
| `site/index.html` | The single page. Element ids are used by `app.js` and the tests, so keep them. |
| `site/styles.css` | All styling. No inline styles or `<style>` blocks. |
| `site/js/app.js` | Wires the page together: camera, frame loop into the pipeline (requestVideoFrameCallback, timer fallback), display timer at `sampleIntervalMs`, buttons, reading. The frame loop never writes to the page; `pm/recipes/phone-check.py` clears the display timer to freeze the reading. |
| `site/js/check.js` | Check mode, only with `?check` in the address (`startCheck` adds nothing otherwise): Record freezes the reading as measured (before `chooseReading`) with the shown name, hint reason, torch and camera settings; the owner picks the true colour; results are kept in localStorage and copied as text (header line, then one JSON line per result; keys documented at the top). `parseReport` and `replay` (chooseReading, classifyColour, judgeConfidence) turn a pasted report back into test cases. All storage lives here; `app.js` only passes `location.search` and a state getter. No pictures and no network. |
| `site/js/config.js` | Tunable values (box fraction, sample interval, starting shade level, measuring, `classify`, `confidence`, `calibration` and `differential` thresholds). Change them only here. |
| `site/js/camera.js` | Opening the camera, flashlight and camera switching. `lockSupported`, `lockCamera`, `torchWhileLocked`, `unlockCamera`: exposure and white-balance locking for the off/on comparison; every step reads `getSettings()` back and any doubt is a failure. Not wired into `app.js` yet. `createCameraControl().syncTorch(track, expected)` re-reads the torch after those calls, so `torchOn` stays the one truthful flashlight state. |
| `site/js/comparison.js` | `runComparison({camera, measure, signal, timers})`: runs the locked flashlight off, on, off sequence (settle frames after each switch, a time limit per reading) and reports `success` (result, same-thing check, `release`), `fallback` or `aborted`, plus `unlockFailed`. Leaves the camera unlocked except while a success is held. Every field is documented at the top of the file. Not wired into `app.js` yet. |
| `site/js/sample.js` | Which video pixels to sample, and averaging them in linear light. |
| `site/js/naming.js` | `classifyColour(rgb, level, {noise})`: neutral or chromatic first (noise floor, lightness-dependent chroma, dark-colour rule), then the nearest reference in OKLab among references of the same kind; also reports `margin` to the runner-up and `cutoffMargin` to the grey/colour cut-off. `nameColour` returns just the name. |
| `site/js/confidence.js` | `judgeConfidence(reading, classification, {level})`: sure or unsure, a 0-1 score and the main reason (`dark`, `glare`, `mixed`, `unsteady`, `surface`, `plain`, `dim`, `light`, `close`). Pure; `app.js` shows the hint. |
| `site/js/color.js` | Shared colour maths: sRGB/linear, linear to OKLab, OKLab to OKLCH. |
| `site/js/illuminant.js` | Light estimation (Shades of Gray on the whole frame, with a reliability figure) and the per-channel gains that cancel it. |
| `site/js/measure.js` | Robust per-frame (glare/outlier rejection) and rolling-window (trimmed mean) measuring. |
| `site/js/pipeline.js` | Combines illuminant and measure over a window of frames into one reading; `app.js` feeds it every frame and resets it on camera start/switch, torch toggle and return to the page. `setCalibration(gains or null)` replaces the light estimate; `reset()` keeps it. |
| `site/js/calibration.js` | `calibrationFrom(reading)`: per-channel gains from a reading of a white or grey reference (cast only, luminance kept), or a reason it is refused (`clipped`, `dark`, `mixed`, `unsteady`, `not neutral`). Pure; not wired into `app.js` yet. |
| `site/js/differential.js` | `differentialColour({off, on, offAfter})`: the object's colour from flashlight-off and -on readings taken with the camera locked (on minus off in linear light, luminance of the on reading), or a reason it is refused (`clipped`, `mixed`, `unsteady`, `weak`, `drift`). Pure; not wired into `app.js` yet. |
| `site/js/palette.js` | Colour names and reference colours, as data, per shade level. |
| `site/js/lettering.js` | The result line in logo-style lettering: a stroke alphabet (`GLYPHS`) drawn as inline SVG in layers, tunables in `LETTERING`. `writeLettering(element, text)` keeps the plain sentence as the element's only text, falls back to plain text for a character without a glyph, and skips an unchanged line. Every name in `palette.js` needs glyphs (`test/lettering.test.js`). `app.js` and `pm/recipes/phone-check.py` write `#reading` only through it. |
| `test/` | One test file per area, named `<area>.test.js` (`.mjs` only where needed). |
| `.github/workflows/pages.yml` | The Pages deploy. |
| `pm/` | Project management (board, recipes). Not part of the site. |

## Rules the tests enforce

Read the matching test before changing these areas.

- **Only relative URLs, no network calls** (`test/page.test.js`). The page loads
  only files from `site/`, and the JS never uses `fetch`, XHR, WebSocket or
  beacons. The check treats `from` or `import` directly followed by a quote as an
  import *anywhere* in `site/js`, comments and data included. So write
  `distinguished from Light grey`, not `from "Light grey"`.
- **One box size** (`test/page.test.js`). The `.box` width comes only from the
  `--box-fraction` CSS variable, which `app.js` sets from `CONFIG.boxFraction`.
  Do not define or give a fallback for that variable in CSS, and do not
  hard-code the fraction in `app.js`.
- **Honest colour** (`test/style.test.js`). Do not filter, tint, blend, mask, clip
  or cover the camera view or centre box. Do not add pseudo-elements to them,
  and do not add a border, padding or transform to the view. The box keeps its
  own fill (set by `app.js`: the camera's colour), square corners and a black
  and white outline. Its one child, `.corrected`, fills the lower half with the
  corrected colour, under a solid black and white divider.
  Put decoration on the header, buttons, background or the `.frame` wrapper.
  Do not use nested CSS rules or external fonts and files.
- **Shade levels** (`test/shades.test.js`, `test/naming.test.js`). Level 1 is
  exactly the eleven basic names, and each higher level keeps every name below it.
- **Naming rules** (`test/classify.test.js`). A colour is judged neutral or
  chromatic before it is matched, and every reference must still be named as
  itself. Fix a wrong name for one region of colours in the `palette.js` data;
  fix greys, very dark colours or noise in the `classify` values in
  `config.js`; change the code in `naming.js` only when neither can do it.
- **Deploy workflow** (`test/pages.test.mjs`). Keep the trigger, the artifact path
  and the three permissions as they are.

## Working on a task

- Work only on your task's branch and its files. The driver commits and pushes.
- Do not edit `pm/BOARD.md`.
- To delete or move a file, list the old path, one per line, in `.pm-delete`
  at the top of the checkout. The driver removes the listed files and the list itself.
- Do not commit screenshots or other generated pictures with code. Pictures for
  a report go to an inspection branch or are attached by whoever runs the
  recipe; `shots/` is output, not source.
- Wording, labels, the logo and the colour list are provisional until the owner
  accepts them. Do not add slogans, mascots or finished-looking content that
  nobody asked for.
- Keep changes small and in the style of the code around them: plain functions,
  short comments that say why, and data kept apart from logic.
