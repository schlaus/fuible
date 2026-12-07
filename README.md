# Fuible

Fuible is a web page for phones. Point the camera at something and it tells you
what colour is in the middle of the picture: "It's Red", "It's Blue", and so on.

It runs entirely in the browser. There is no server, no account and no install,
and nothing is uploaded: the camera image is only read on the phone.

Live page (first milestone, not yet confirmed live): https://schlaus.github.io/fuible

## What it does

- A logo placeholder at the top (the word "Fuible" for now).
- A square view from the back camera, with a bordered box in the centre.
- The box is filled with the average colour of that part of the image.
- Below the view, "It's X" names that colour, updating live.
- Colours are named with eleven basic names: White, Black, Grey, Yellow, Red,
  Blue, Green, Brown, Pink, Orange and Purple.
- **More shades** / **Fewer shades** buttons switch to finer names (for example
  Navy, Teal, Salmon) and back.
- **Flashlight** and **Switch camera** buttons, greyed out when the phone or
  browser can't do it.
- A neo-retro 1950s look with a quirky twist. The styling never touches the
  camera image or the centre box, so the colour shown stays honest.

## Scope

In scope for now:

- One static page, published from `site/` to GitHub Pages.
- Naming the colour under the centre box, at three levels of detail.
- Working on current phone browsers (camera access needs https or localhost).

Not in scope for now (a draft inferred from what is built, not yet confirmed
by the owner):

- Saving, sharing or history of colours.
- A finished logo or brand design (the logo is a placeholder).
- Exact colour measurement: the reading depends on the light and the phone's
  camera, so the name is an everyday name, not a calibrated value.

## First milestone

The first version is live at https://schlaus.github.io/fuible with everything
listed under "What it does".

Status: all of those parts are built and GitHub Pages is turned on. Still open:
seeing the page running in a phone browser (fit on small screens, how the look
comes across, flashlight and camera switching on real phones) and confirming
that the public address serves it.

## Project layout

- `site/` – the page itself: `index.html`, `styles.css` and `js/`.
  - `js/palette.js` – the colour names and their reference colours, as plain
    data. The shade lists at levels 2 and 3 are a draft and can be edited there.
  - `js/naming.js` – picks the nearest name for a colour.
  - `js/sample.js`, `js/camera.js`, `js/app.js` – camera, sampling and the page.
  - `js/config.js` – tunable values (box size, sample interval, start level).
- `test/` – automated checks, run with Node's built-in test runner.
- `.github/workflows/pages.yml` – publishes `site/` when it changes on `main`.

## Running locally

No build step and no dependencies.

```sh
npm test                     # runs node --test
python3 -m http.server -d site 8000
```

Then open http://localhost:8000 (the camera only works on localhost or https).

## Licence

MIT, see [LICENSE](LICENSE).
