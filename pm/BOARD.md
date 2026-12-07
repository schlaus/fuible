# Board

## Guidelines
<!-- Owner-only. Agents and the driver never modify this section. -->

## Tasks

### T-002 Write README from owner brief
- status: done
- approved: yes
- purpose: backlog
- branch: task/T-002-write-readme-from-owner-brief
- last-run: 2026-12-07 10:54 · awaiting-review · run 33

Goal: a README saying what fuible is, its scope and its first milestone, written from a short description the owner provides
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: needs the owner's answer to decision (1); nothing in the repo describes the project

Report: I added a README saying what Fuible is: a phone web page that names the colour in the middle of the camera view. It covers what the page does, a scope section, and the first milestone with what is built and what is still unconfirmed. I wrote it from the owner's Goal 1 description and what has already been built.

New file README.md only. Sections: intro, What it does, Scope, First milestone (with status), Project layout, Running locally, Licence (MIT, from LICENSE). The board's T-002 note says this task was waiting for an owner brief (decision 1). I found no separate brief in the repo, so I used the Goal 1 text as the brief. The README doesn't state a purpose or audience beyond that text. The "Not in scope" list (no saving or sharing, the logo is a placeholder, names are everyday names and not exact measurements) is my own guess from what is built, and the README labels it as not yet confirmed by the owner. Wherever the README says the page is live, it also says that hasn't been confirmed yet. The "Running locally" section uses `npm test` and `python3 -m http.server -d site 8000`; I haven't run either here. Verification: I checked that no test reads README.md: page.test.js only scans site/js. The driver's usual `node --test` run should be unaffected.

### T-028 Split the centre box: camera colour above, corrected colour below
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.1
- branch: task/T-028-split-the-centre-box-camera-colour-above
- model: default
- last-run: 2026-12-07 12:07 · awaiting-review · run 72

Goal: The centre box is divided in half by a horizontal divider. The upper half shows the colour as the camera sees it and the lower half shows the corrected colour that the name is judged from (owner's answer to Q-5).
Done when: test/app.test.js and test/page.test.js check that the upper half is filled from reading.observed and the lower half from reading.colour, that equal values give identical fill strings in both halves, and that both are cleared on reset; test/style.test.js checks that the divider is horizontal at mid-height and fully opaque, that the box keeps its size, square corners and black and white outline, and that nothing tints or filters either half; test/controls.test.js passes, and test/agents.test.js passes if AGENTS.md is edited.
Notes: Files: site/js/app.js, site/index.html, site/styles.css, test/app.test.js, test/page.test.js, test/style.test.js, AGENTS.md (only the box rule and the app.js row if they become wrong). site/js/pipeline.js already returns both colours; do not change it or the naming. Keep setting the upper (camera) colour as #box's own backgroundColor, because pm/recipes/phone-check.py waits on it, and add a child element covering the lower half for the corrected colour, with its top edge as a thin divider. The divider must stay visible on light and dark colours using solid colours only (for example a black and white double line), with no transparency. Format and round both fills the same way, so the halves match exactly when no correction applies. The lower half shows reading.colour, whatever corrections went into it (calibration may add to it later). While waiting for a first reading and after a reset, both halves are empty as the box is today; the divider may stay. No labels or extra text. The box size and the sampled region stay the same. Goes live on merge.

Report: The centre box is now split in two: the top half shows the colour as the camera sees it and the bottom half shows the corrected colour the name is based on, with a thin black-and-white line between them. I couldn't run the tests or view the page here, and it hasn't been tried on a phone.

|
  Changes:
  - `#box` keeps its own fill from `reading.observed`.
  - A new empty child, `#corrected` / `.corrected`, covers the lower half and is filled from `reading.colour`.
  - Both fills go through one `fill()` function in `site/js/app.js`, and both are cleared on reset.
  - The divider is a 1px white line just above mid-height and a 1px black line just below, both solid. It stays visible over the live view while waiting for a first reading.
  - Box size, outline, sampled region, naming and `pipeline.js` are unchanged.
  - I updated the box rule in AGENTS.md; the app.js row was still accurate.

  Tests:
  - `test/app.test.js` now runs `fill`, `update` and `resetMeasurement` from the app source against fake elements.
  - `test/page.test.js` and `test/style.test.js` cover the markup, divider and box size.
  - The `body()` helper in `app.test.js` now skips braces in a parameter list.

  Checks to run: app, page, style, controls and agents tests, then recipe phone-check after merge. No picture of the split box was made.

### T-003 Add AGENTS.md conventions
- status: done
- approved: yes
- purpose: backlog
- branch: task/T-003-add-agents-md-conventions
- last-run: 2026-12-07 10:54 · awaiting-review · run 32

Goal: one file telling unattended agents how to build, test and lay out work in this repo
Notes: Proposed by the agent working on T-001 (run 1).
Why not now: depends on the stack choice in decision (2)

Report: Added AGENTS.md, a guide for unattended agents covering how to preview, test and publish the site, what each file does, the rules the tests enforce and how task work is handed in. A small test checks that the guide stays in line with the repository. Nothing has been run yet.

Files: AGENTS.md (new) and test/agents.test.js (new).
- AGENTS.md covers:
  - the stack: plain HTML/CSS/ES modules, no build step, no dependencies, tests use only the `node:test` runner
  - local preview with `python3 -m http.server -d site 8000` (the camera needs localhost or https)
  - publishing: only `site/**` on main is published, through pages.yml
  - testing: `npm test` = `node --test`, and every file in test/ runs as a test, so no helpers go there
  - a layout table for every file in site/ and site/js
  - the rules the existing tests enforce: page.test.js treats "from"/"import" followed by a quote as an import even inside comments (the trap from T-012), the single `--box-fraction` source, style.test.js's colour-honesty limits, the shade-level structure and the deploy workflow's shape
  - task workflow: don't edit pm/BOARD.md, delete files via .pm-delete, commit no generated pictures (shots/ is output), and treat wording, logo and colour list as provisional
- test/agents.test.js checks that:
  - package.json's test script is `node --test` and AGENTS.md names `npm test` and `node --test`
  - every site/, test/ or .github/ path in a code span in AGENTS.md exists (globs excluded)
  - every site/js/*.js module is listed in the layout table
- Side effect: a future task that adds a new site/js module will fail the third check until it adds a row to the table. The failure message says exactly what to add.
- Verification: there was no shell, so I ran nothing. The driver's `node --test` run should show test/agents.test.js passing, with all existing tests unchanged.
- Not covered: the pm/recipes phone-check from T-015 is not described, because it is not on this branch. One assumption is unconfirmed: that the driver's Node version finds test/*.mjs files by default when given no arguments. pages.test.mjs already relies on the same thing.

### T-009 Publish the site folder to GitHub Pages
- status: done
- approved: yes
- review: check
- purpose: goal 1.1
- branch: task/T-009-publish-the-site-folder-to-github-pages
- model: default
- last-run: 2026-12-07 10:23 · awaiting-review · run 7

Goal: Changes under site/ on main are published to GitHub Pages by a GitHub Actions workflow.
Done when: The driver's checks pass test/pages.test.mjs, which reads the workflow file and confirms: it is triggered by pushes to main limited to site/** and by manual dispatch; it uploads site/ as the Pages artifact and deploys it; its permissions are only contents read, pages write and id-token write.
Notes: Files: .github/workflows/pages.yml, test/pages.test.mjs
Name the workflow "Publish site". Use actions/checkout@v5, actions/configure-pages@v5, actions/upload-pages-artifact@v4 and actions/deploy-pages@v4, the github-pages environment and a pages concurrency group. Do not add the workflow file itself to the path filter: site/ may not exist yet when this merges.
The test uses only Node built-ins, with the .mjs extension (there may be no package.json yet), and normalises CRLF to LF before matching. Do not create anything in site/.

Report: I added the "Publish site" workflow, which publishes site/ to GitHub Pages when site/** changes on main or when someone runs it by hand. I also added a test that checks the workflow file.

Files are .github/workflows/pages.yml and test/pages.test.mjs. I did not run the test, so the driver's `node --test` run is the first check. The workflow uses actions/checkout@v5, configure-pages@v5, upload-pages-artifact@v4 (path: site) and deploy-pages@v4. It uses the github-pages environment, the pages concurrency group and the three permissions (contents read, pages write, id-token write). The path filter holds only site/**. Nothing was created in site/. The owner still has to turn Pages on in Settings, Pages, with source GitHub Actions.

### T-010 Name a colour from the eleven basic colours
- status: done
- approved: yes
- review: check
- purpose: goal 1.1
- branch: task/T-010-name-a-colour-from-the-eleven-basic-colo
- model: default
- last-run: 2026-12-07 10:26 · awaiting-review · run 8

Goal: A pure module that, given an average RGB colour, returns the closest of the eleven names the way a person would call it.
Done when: The driver's checks pass test/naming.test.js: (255,255,255) White, (240,240,235) White, (0,0,0) Black, (20,20,22) Black, (128,128,128) Grey, (90,90,95) Grey, (255,220,0) Yellow, (220,20,30) Red, (200,40,50) Red, (139,0,0) Red, (30,70,200) Blue, (70,130,180) Blue, (0,0,128) Blue, (150,200,240) Blue, (40,160,60) Green, (100,180,90) Green, (0,90,30) Green, (120,75,40) Brown, (255,150,190) Pink, (255,140,0) Orange, (130,50,160) Purple; and only the eleven names are ever returned at level 1 across a coarse grid of RGB values.
Notes: Files: package.json, site/js/palette.js, site/js/naming.js, test/naming.test.js
package.json: private, type module, no dependencies. Interface: nameColour({r,g,b}, level = 1) returns the name string; r, g, b are 0 to 255. Match by distance in OKLab to reference colours kept as data in palette.js; give a name several reference points where one is not enough. Choose reference points from widely used colour values so that colours between the listed test cases are named sensibly too; do not just copy the test inputs into the data. Structure the data so higher shade levels can be added later without changing the interface (do not add shades now).

Report: Added the module that names a colour with one of the eleven basic names (White, Black, Grey, Yellow, Red, Blue, Green, Brown, Pink, Orange, Purple). It works by finding the closest of several well-known reference colours per name. Tests cover all 21 listed examples and a check that only the eleven names ever come back, but nobody has run them yet.

Files: package.json (private, type module, no dependencies, "test": "node --test"), site/js/palette.js, site/js/naming.js, test/naming.test.js.
- palette.js: `PALETTE` is an object keyed by shade level. `PALETTE[1]` holds the eleven names. Each name has 2–12 reference points `{r,g,b,source}` taken from CSS named colours, Material Design, the Matplotlib tab colours and the Office 2007 accent blue. None of the test inputs are copied into the data: I left out CSS navy, darkred, darkorange and steelblue on purpose and used neighbouring values instead. Later shade levels can be added as `PALETTE[2]` and so on without changing the interface.
- naming.js: `nameColour({r,g,b}, level = 1)` converts sRGB to OKLab using Ottosson's matrices and returns the name of the nearest reference point by squared Euclidean distance. Reference OKLab values are cached per level. Fractional channels are accepted and values are clamped to 0–255. A missing or non-number channel throws TypeError and an unknown level throws RangeError. It also exports `rgbToOklab`.
- test/naming.test.js covers:
  - the 21 done-when cases, with and without an explicit level
  - level 1 holds exactly the eleven names
  - only the eleven names come back on a 6×6×6 RGB grid (step 51), and at least 8 different names show up there
  - every reference point names itself
  - fractional and out-of-range input
  - the TypeError and RangeError cases
  - OKLab white is L=1, a=b=0
- Not verified: there was no shell, so no tests were run. I checked the close calls by working out OKLab values by hand:
  - (70,130,180) against Grey 128: that is why grey-blue references were added to Blue and CSS slategrey was left out of Grey.
  - (20,20,22) against dark blues: that is why #212121 was added as a second Black reference.
  - (240,240,235) against lightgrey.
  If any case fails, the fix is to adjust the reference data in palette.js; the matching code shouldn't need to change.
- Unresolved naming choices: no reference points for cyan/teal, magenta, olive, beige/tan or salmon, which people name differently from each other. Whichever reference point is nearest decides these for now.

### T-011 Camera page with the centre colour box and "It's X"
- status: done
- approved: yes
- review: check
- purpose: goal 1.1
- blocked-by: T-010
- branch: task/T-011-camera-page-with-the-centre-colour-box-a
- model: default
- consult-question: Does the sampled video region match the on-screen centre box for both landscape and portrait video inside the square view?
- last-run: 2026-12-07 10:29 · awaiting-review · run 13

Goal: Opening the page on a phone shows a logo placeholder, a square view from the back camera, a bordered centre box filled with the average colour of that part of the image, and "It's X" below, updating live.
Done when: The driver's checks pass: test/sample.test.js (with box fraction 0.2: a 1280x720 video samples a 144 square at x 568, y 288; 720x1280 samples 144 at x 288, y 568; 720x720 samples 144 at x 288, y 288; an odd-sized video gives a whole-pixel square inside the frame, centred within one pixel; a video with zero width or height is not sampled; the average of known pixels is right); test/camera.test.js (with fake media devices: the back camera is requested, no audio; refusal and a missing camera give a readable message state); test/page.test.js (every element id app.js uses exists in site/index.html; the on-screen box size comes from the same config value as the sampled fraction; the page loads only relative URLs).
Notes: Files: site/index.html, site/styles.css, site/js/app.js, site/js/camera.js, site/js/sample.js, site/js/config.js, test/sample.test.js, test/camera.test.js, test/page.test.js
Use nameColour from site/js/naming.js. Video: autoplay, muted, playsinline, facingMode ideal environment, object-fit cover in a square. Because of the cover crop, the sampled square is centred in the video with side = box fraction x the shorter video side. Use videoWidth and videoHeight (not the element's size), read them on every sample since rotation changes them, and skip while they are 0.
In config.js: box fraction 0.2, sample interval 100 ms. app.js sets the box size from that fraction (for example a CSS variable used by styles.css), so the two cannot drift. The box's filled interior is exactly the sampled area; its border is drawn outside it.
The box is drawn over the video with an opaque fill; sample from the video frame, never the screen. Average in linear light and convert back to sRGB.
Before the first reading show "It's …". If the camera is refused or unavailable, show a short plain message. Restart the camera when the page becomes visible again and the track has ended. Keep styling minimal and neutral; the 1950s look is a later task. No flashlight, switch or shade buttons yet.

Report: Built the first camera page. It has the "Fuible" word in a placeholder frame, a square view from the back camera, a bordered box in the centre filled with the average colour of that spot, and "It's X" underneath, updating about ten times a second. If the camera is refused or missing, a short plain message appears instead. None of this has been tested or opened in a browser yet.

Files: site/index.html, site/styles.css, site/js/config.js, site/js/sample.js, site/js/camera.js, site/js/app.js, test/sample.test.js, test/camera.test.js, test/page.test.js.
- config.js: CONFIG = { boxFraction 0.2, sampleIntervalMs 100, shadeLevel 1 }.
- sample.js:
  - `sampleRegion(videoWidth, videoHeight, fraction)` gives whole-pixel {x,y,size}: size = round(fraction × shorter side), kept between 1 and the shorter side, and floor-centred. It returns null when a side is 0.
  - `averageColour(rgba)` averages in linear light through a lookup table and converts back to fractional sRGB from 0 to 255.
- camera.js:
  - `openCamera(mediaDevices)` asks for { audio: false, video: { facingMode: { ideal: 'environment' } } }. It returns {state:'live', stream} or {state:'error', message}, with messages for refused, missing, busy, unsupported and other failures.
  - Also has `isStreamLive` and `stopStream`.
- app.js:
  - Sets `--box-fraction` on #view from CONFIG.boxFraction. styles.css sizes the box only from that variable, with no fallback.
  - Every 100 ms it reads videoWidth and videoHeight again, skips while they are 0, and copies only the sampled square from the video into an offscreen canvas (never from the screen).
  - Fills the box with the average and writes `It's ${nameColour(colour, 1)}`.
  - When the page becomes visible again and the track has ended, it restarts the camera.
- The box border is a box-shadow ring, so it sits outside the filled area and adds no size; the filled area is exactly the sampled area.
- The box has no fill until the first reading arrives, so you briefly see the video through it.
- The tests cover all the driver's checks plus a few extras: the linear-light average of black and white comes out near 187.5, alpha is ignored, and the js files make no network calls.
- Still to check: `npm test`, and a look on a real phone after merge (camera choice, rotation, the box lining up with the sampled area).
- No screenshot is included, because I couldn't open the page.

### T-012 Buttons for more and fewer shades
- status: done
- approved: yes
- review: check
- purpose: goal 1.2
- blocked-by: T-011
- branch: task/T-012-buttons-for-more-and-fewer-shades
- model: default
- last-run: 2026-12-07 10:35 · awaiting-review · run 18

Goal: Pressing "more shades" makes the app answer with finer colour names, and "fewer shades" goes back.
Done when: The driver's checks pass test/shades.test.js (each level contains all names of the level below; every added shade's own reference colour is named as that shade at its level; level 1 still gives only the eleven; the level cannot go below 1 or above 3), and the existing test/naming.test.js and test/page.test.js still pass.
Notes: Files: site/js/palette.js, site/js/naming.js, site/js/app.js, site/index.html, site/styles.css, test/shades.test.js
Level 2 adds: Navy, Sky blue, Teal, Turquoise, Lime, Olive, Dark green, Maroon, Crimson, Salmon, Coral, Magenta, Lavender, Violet, Beige, Tan, Gold, Light grey, Dark grey.
Level 3 adds: Ivory, Mint, Khaki, Mustard, Amber, Peach, Rust, Chocolate, Burgundy, Plum, Lilac, Indigo, Royal blue, Cyan, Emerald, Forest green, Charcoal, Silver.
Use widely used reference values, each shade's distinct from the other shades'. A basic colour may already use the same value as one of its reference points (Navy under Blue, for example): at the shade's level the shade must win. If two names cannot sensibly be told apart, drop one and say which in the report. Disable the button that cannot go further. Keep styling minimal.
Review fixes 2026-12-07 10:34:
1. The merge test fails in test/page.test.js ('the page loads only relative URLs'): it reports that site/js/palette.js imports "Light grey". The test reads any word 'from' or 'import' followed by a quoted string as an import, including inside comments and data. Find that text in site/js/palette.js and reword it so that neither word is directly followed by a quote. If it is a real import statement, it must use a relative path. Check the rest of site/js for the same pattern. Do not change test/page.test.js. The driver's checks must show test/page.test.js, test/shades.test.js and test/naming.test.js passing.

Report: The app has "more shades" and "fewer shades" buttons that switch between three levels of colour names, from the eleven basic colours up to the finest shades. The name changes as soon as a button is pressed, and a button greys out when it can't go further. This round, one comment in the colour list was reworded because the page check misread it as loading a file. Silver is still left out because a camera can't tell it apart from Light grey.

Fix for this review: line 9 of the comment in site/js/palette.js read `apart from "Light grey".`, and the page check read that as an import of "Light grey". It now reads `distinguished from Light grey.`, so neither "from" nor "import" is directly followed by a quote. I searched all of site/js using the check's own pattern, across line breaks too. The only matches left are the real import lines in app.js (lines 3–6) and naming.js (line 4), and all of them use relative './…' paths. I did not change test/page.test.js. There is no shell in this session, so I did not run the tests. The driver's checks need to confirm that test/page.test.js, test/shades.test.js and test/naming.test.js pass; the fix only touches a comment, so the naming and shades results should not change.
Whole task as it stands: the shade names and their reference colours are data in site/js/palette.js. Level 1 is the eleven basic colours, and levels 2 and 3 each keep all names below and add more. naming.js gives each colour the name of its nearest reference colour (measured in OKLab) at the current level, and limits the level to between 1 and 3. app.js and index.html add the two buttons with minimal styling; a button is disabled at the end of its range, and the name updates right away. test/shades.test.js covers the conditions in the task.
Dropped name: Silver, from level 3, because it can't be told apart from Light grey. The shade list is a provisional draft the owner can edit.

### T-013 Flashlight and camera-switch buttons
- status: done
- approved: yes
- review: check
- purpose: goal 1.3
- blocked-by: T-011
- branch: task/T-013-flashlight-and-camera-switch-buttons
- model: default
- last-run: 2026-12-07 10:40 · awaiting-review · run 20

Goal: Small buttons turn the flashlight on and off and switch between the device's cameras.
Done when: The driver's checks pass test/controls.test.js with fake media devices (torch is applied on and off when the track supports it and reported unavailable when it does not; switching cycles through all video inputs and stops the previous track; with one camera switching is unavailable; the flashlight state resets on switch), and test/camera.test.js and test/page.test.js still pass.
Notes: Files: site/js/camera.js, site/js/app.js, site/index.html, site/styles.css, test/controls.test.js
Flashlight: track.getCapabilities().torch and applyConstraints with advanced torch; getCapabilities may be missing altogether. Unavailable buttons stay visible but disabled. List cameras after permission is granted and request the next one by exact deviceId. If switching fails, keep or restore a working camera. Keep styling minimal.

Report: Added the two small buttons under the camera view: one turns the flashlight on and off, the other switches cameras. Each one stays visible but greyed out when the phone or browser can't do it. A new test file covers both buttons using pretend cameras. I had no way to run tests here, so the checks have not been run yet.

**What changed**
- `site/js/camera.js` gained these pieces:
  - `torchAvailable(track)`: checks for `getCapabilities` and `applyConstraints`, and safely handles `getCapabilities` being missing or throwing an error. It accepts `torch: true` or an array that contains `true`.
  - `applyTorch(track, on)`: calls `applyConstraints({advanced:[{torch}]})` and returns false if the browser rejects it.
  - `listCameras()`: lists video inputs from `enumerateDevices`, keeping only ones with a non-empty deviceId (the ids are only filled in after permission is granted).
  - `exactCamera(id)`: builds the request for one specific camera.
  - `createCameraControl(mediaDevices)`: exposes `start`, `switchCamera`, `toggleTorch`, `stop` and the getters `stream`, `torchOn`, `torchAvailable` and `canSwitch`.

**How the camera control behaves**
- **Start:** `start()` reopens the currently selected camera by exact deviceId. If that fails, it falls back to `openCamera` (back camera), so the existing error messages still apply.
- **Switch order:** `switchCamera()` works out the current camera from `track.getSettings().deviceId`. It stops the old track first, because many phones can't open two cameras at once, then asks for the next camera in the list by exact deviceId.
- **Failed switch:** it reopens the previous camera, or the back camera as a fallback.
- **Flashlight reset:** every new stream starts with the flashlight off.
- **Camera list:** the list is refreshed after each successful open.

**Page and styling**
- `site/js/app.js` now goes through the camera control. Camera actions run one at a time, and both buttons are disabled while one is running.
- The flashlight button is disabled when `!torchAvailable` and shows `aria-pressed` for on/off. The switch button is disabled when `!canSwitch`.
- After the page comes back into view, it reopens the selected camera rather than always the back one.
- `site/index.html` has `#torch` ("Flashlight") and `#flip` ("Switch camera"), both disabled until a camera is live.
- `site/styles.css` only got minimal shared button styling plus a pressed outline. The labels and styling are neutral placeholders for the later 1950s-look task.

**Tests**
- `test/controls.test.js` covers:
  - flashlight on and off is applied
  - flashlight reported unavailable when the camera doesn't offer it, or `getCapabilities` is missing
  - flashlight stays off when the browser rejects it
  - switching cycles back → front → wide → back, asks for each by exact deviceId, stops the previous track, and only one camera is ever open
  - switching unavailable with one camera
  - flashlight resets on switch
  - flashlight availability follows the current camera
  - a failed switch restores the working camera
  - a restart reopens the selected camera
  - the page has both buttons, disabled at first
- Not run here (no shell available in this session). The driver should run `node --test`, specifically `test/controls.test.js`, `test/camera.test.js` and `test/page.test.js`. I kept `openCamera`'s behaviour and every element id `page.test.js` checks for unchanged.

**Still unknown:** how flashlight and switching behave on real phones (camera order, flashlight on iPhones) can only be checked on the live page.

### T-014 Give the page its neo-retro 1950s look
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 1.4
- branch: task/T-014-give-the-page-its-neo-retro-1950s-look
- model: default
- consult-question: Can any of the new styling change how the camera image or the sampled colour looks, or hide a control or the reading on a small phone screen?
- last-run: 2026-12-07 10:46 · awaiting-review · run 24

Goal: The whole page looks neo-retro 1950s with a quirky twist, and still reads clearly and works the same on a phone.
Done when: The driver's checks pass test/page.test.js, test/controls.test.js, test/shades.test.js and a new test/style.test.js. The new test confirms: no filter, backdrop-filter, blend mode, opacity, mask or clip-path in any rule for body, main, the view, the video or the centre box; no ::before or ::after on the view, video or box; no border, padding or transform on the view; and no external fonts or files loaded.
Notes: Files: site/styles.css, site/index.html, test/style.test.js
Follow the project style guide; the owner's words are 'neo-retro 50's with a quirky twist' (Q-1). Use CSS and inline SVG only, with system font stacks: no downloaded fonts or images. Keep the wording on the page, and add no slogans, mascot or logo design: the logo stays a plain placeholder with the word Fuible, framed to suit the style.
The colour must stay honest. Do not tint, filter, distort or cover the camera view or the centre box (no scanlines, vignette or inset shadow). Do not set a background on the centre box (app.js fills it), keep it square-cornered, and keep its outline black and white. Put any frame around the view on a new wrapper element, so the view stays an untilted square and the box still matches the sampled area. Keep the quirk on the header, buttons and background, with calm, low-saturation surroundings next to the view.
Keep every element id, clearly visible disabled and pressed states, touch targets at least 2.75rem, and a readable camera message. The view, reading and all four buttons should fit portrait screens of 360x740 and 360x640 without scrolling, including with the longest shade name: use dvh with a vh fallback, shrink the view on short screens, and do not hide overflow to achieve it. test/page.test.js requires the .box rule to take its width from --box-fraction, with no value or fallback for that variable in styles.css.

Report: The page now has a 1950s look, with a tilted sign for the Fuible placeholder, a confetti background, askew buttons and a plain TV-style frame around the camera. The camera colour is left untouched. It has not been seen in a browser yet, so there are no pictures.

|
  Files: site/styles.css, site/index.html (new .frame wrapper around #view, two decorative inline SVG sparkles in the header, ids and wording unchanged), and a new test/style.test.js.
  Verification: I ran nothing, as I only had file tools. The driver needs to run test/page.test.js, test/controls.test.js, test/shades.test.js and test/style.test.js.
  The new test also checks a few extras. The wrapper, html and * rules have no filters or opacity. The box has no background or border and keeps its exact black and white outline. index.html has no inline styles and loads only styles.css and js/app.js.
  Fit, estimated by arithmetic only: at 360x640 and 360x740 the view is about 314px square and the content about 560px tall. It shrinks with dvh (vh fallback) on shorter screens. Below a minimum view of about 186px, as in landscape, the page scrolls. "It's Forest green" should fit on one line.
  Still to check in a real browser: the fit, the button wrapping, and how the fonts look. Fonts are system stacks, so Android and iPhone will differ.
  Style guide: I found none in the checkout (the board's Guidelines section is empty), so I followed the task notes and the owner's words from Q-1. The colours and shapes are a first take and easy to change in styles.css.

### T-015 Screenshot the page with a fake camera
- status: done
- approved: yes
- deliverable: code
- purpose: goal 1.4
- branch: task/T-015-screenshot-the-page-with-a-fake-camera
- last-run: 2026-12-07 10:52 · awaiting-review · run 30

Goal: A repository recipe, phone-check, that runs the page in Chromium with a fake camera, saves screenshots at phone sizes, checks that it runs and fits, and checks that the public page is live.
Done when: pm/recipes/recipes.json, pm/recipes/phone-check.sh and pm/recipes/phone-check.py exist as described in the notes, and the driver's checks pass including a new test/recipe.test.js. That test covers: the manifest parses, its only top-level keys are version and recipes, the phone-check entry has the listed fields, and its script path and the Python file exist. The Producer runs the recipe itself on the branch afterwards; you cannot run it.
Notes: Manifest: {"version":1,"recipes":[{"name":"phone-check","description":"Screenshots of site/ at phone sizes with a fake camera, and a live-page check","machine":"contti","shell":"bash","script":"pm/recipes/phone-check.sh","timeout":"10m","effect":"none","outputs":["shots/*.png"]}]}. No other top-level keys.
phone-check.sh (LF endings): #!/usr/bin/env bash; set -euo pipefail; print the Playwright version with python3 -c 'import importlib.metadata as m; print("playwright", m.version("playwright"))'; then PYTHONDONTWRITEBYTECODE=1 python3 pm/recipes/phone-check.py.
Tooling on contti: plain python3 and 'from playwright.sync_api import sync_playwright' (already installed). Do not change HOME, set PLAYWRIGHT_BROWSERS_PATH, use a venv, or use npx or the npm playwright package. Install nothing.
phone-check.py: serve site/ (path built from the file's own location) with ThreadingHTTPServer on 127.0.0.1 port 0 in a thread; the camera needs localhost or https, not file://. Launch pw.chromium with --use-fake-device-for-media-stream, --use-fake-ui-for-media-stream, --disable-gpu. Write pictures to shots/ in the checkout root; commit no pictures.
Sizes: 360x640, 360x740, 390x844, each a new context with device_scale_factor=2, is_mobile=True, has_touch=True, permissions=['camera']. The camera starts by itself, no tap needed.
Per size: wait for video.videoWidth > 0, for #reading to be something other than the starting "It's …", and for #box to have an inline background colour; check #message is hidden; save home-WxH.png. Then click #more twice, check #more is disabled and #fewer enabled, and save shades-WxH.png.
Longest name: the page rewrites #reading every 100 ms, so add an init script that records setInterval ids, clear them, then set #reading to "It's " plus the longest name in site/js/palette.js level 3 (read it in the page with import('./js/palette.js'), do not hard-code it). Save longest-WxH.png.
Fit check, in both the home and longest states: document scrollWidth and scrollHeight are no larger than the requested width and height, and #reading, #torch, #flip, #fewer, #more each lie fully inside that viewport. On failure report the measured numbers.
Errors: collect page errors and any response of status 400 or higher except favicon.ico. Do not fail on console messages.
Live check, last: open https://schlaus.github.io/fuible/ in a 390x844 context with the same camera settings, require status 200 and title Fuible, wait for the video as above, and save live-390x844.png.
Do not stop at the first problem: wrap each size and the live check so every picture that can be taken is taken (screenshot on failure too), print one short line per problem and per passed size, and exit non-zero at the end if there was any problem. Keep waits at 15 s.
Do not change anything under site/: a layout problem the check finds is a separate fix. Every .js file in test/ is run as a test, so put no helpers there; create no scratch files.
Why not now: needs a browser recipe or check that this task's files and tools do not include

Report: Added a "phone-check" recipe that opens the page with a pretend camera at three phone sizes, saves pictures, checks that everything fits, and checks that the public page is live. It has not been run yet, so there are no pictures or findings about the page.

|
  Files: pm/recipes/recipes.json, pm/recipes/phone-check.sh, pm/recipes/phone-check.py and test/recipe.test.js.
  One addition not in the notes: a root .gitattributes (`*.sh text eol=lf`), so a checkout with autocrlf cannot turn the script into CRLF.
  Verification: I ran nothing. The driver's `node --test` should include test/recipe.test.js, which does not execute the Python or shell script. The Producer's run of phone-check on this branch is their first execution.
  Script behaviour beyond the notes:
  - The fit check allows 0.5 px for fractional layout and also reports a listed element that has no size.
  - The page is scrolled to the top before the fit checks and before the shades picture.
  - Page errors and HTTP responses of 400 or higher are also collected during the live check.
  - Pictures show only the visible screen, not the full page.
  - Old files in shots/ are not cleared, so in a reused checkout a missing picture could be hidden by an earlier one.
  The live check tests whatever is currently published at the public address, not this branch.

### T-016 Lay out the modules for the new measuring pipeline
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- branch: task/T-016-lay-out-the-modules-for-the-new-measurin
- model: default
- last-run: 2026-12-07 11:20 · awaiting-review · run 45

Goal: Create the shared colour maths and the empty modules for light estimation, robust measuring and their combination, so that later tasks can be built side by side. The live page behaves exactly as before.
Done when: New test/color.test.js passes (round trips, linearisation, OKLab and OKLCH of known colours); the existing test/sample.test.js, test/naming.test.js, test/page.test.js and test/agents.test.js pass unchanged.
Notes: Files: site/js/color.js, site/js/sample.js, site/js/naming.js, site/js/illuminant.js, site/js/measure.js, site/js/pipeline.js, site/js/config.js, AGENTS.md, test/color.test.js.
color.js: sRGB to linear (0-255 in, 0-1 out), linear to sRGB, linear RGB to OKLab, OKLab to OKLCH. sample.js and naming.js use it; naming.js still exports rgbToOklab.
Stubs with doc comments, harmless bodies, nothing wired into app.js. Linear colours are [r,g,b] in 0-1.
illuminant.js: estimateIlluminant(rgbaData, options) -> {illuminant, reliability 0-1, usedFraction}; correctionGains(estimate, options) -> [gr,gg,gb]; applyGains(linear, gains).
measure.js: sampleFrame(rgbaData, options) -> {linear or null, spread, rejectedFraction, clippedFraction, darkFraction}; createFrameWindow(options) -> {push, reset, ready, result()}, result = {linear, noise (per-channel standard deviation of the per-frame means), spread, rejectedFraction, clippedFraction, darkFraction, frames}.
pipeline.js: createPipeline(config) -> {addFrame(regionData, fullFrameData), reset(), reading()}; reading() is null until ready, else {observed {r,g,b 0-255}, colour {r,g,b 0-255, light-corrected}, noise, stats {frames, rejectedFraction, clippedFraction, darkFraction, illuminantReliability, gains}}.
Add starting values to config.js in separate blocks: frames {window 20, min 15}; illuminant {p 6, sampleSize 64, minGain 0.6, maxGain 1.7, dominance thresholds, clip and dark limits}; measure {clip level, dark level, outlier distance, minimum fraction kept}. Later tasks may tune their own block. Keep existing CONFIG values. List the new modules in the AGENTS.md layout table.
Review fixes 2026-12-07 11:19:
1. The merge test failed on one assertion: 'linearToSrgb clamps' in test/color.test.js (around line 24) compares with strictEqual, but linearToSrgb of a value clamped to 1 gives 254.99999999999997, not 255. This is floating-point rounding. In that test, compare with a small tolerance (for example Math.abs(actual - expected) < 1e-9). Check the file's other exact comparisons of computed floating-point values and treat them the same way. Do not loosen other assertions or change the colour maths. The driver's node --test run covers it.

Report: The shared colour maths module and the empty modules for light estimation, frame measuring and combining them are in place, with starting settings and their place in the project layout documented; the live page behaves as before. This round fixed the one test that failed on a tiny rounding difference by letting it accept that difference; no other checks were loosened and the colour maths is unchanged.

Whole task: site/js/color.js holds the shared conversions (sRGB↔linear with 0-255 in and 0-1 out, linear RGB↔OKLab, OKLab→OKLCH). sample.js and naming.js use it, and naming.js still exports rgbToOklab. site/js/illuminant.js, measure.js and pipeline.js are documented stubs with harmless bodies that match the interfaces in the task notes. None are wired into app.js. config.js has separate new blocks for frames, illuminant and measure, and the existing CONFIG values are kept. AGENTS.md lists the new modules in its layout table. Review fix: in test/color.test.js, 'linearToSrgb clamps' now uses the file's existing close() helper with eps 1e-9 instead of assert.equal, for both the 255 and the 0 case. All other comparisons of calculated numbers in the file already used close(). I did not run anything in this session, so verification relies on the driver's node --test run (test/color.test.js, plus the unchanged sample, naming, page and agents tests).

### T-017 Estimate the room's light from the whole frame and correct for it
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- blocked-by: T-016
- branch: task/T-017-estimate-the-room-s-light-from-the-whole
- model: default
- consult-question: Can a view mostly filled by one saturated or pale colour, with a few other colours in it, have that colour corrected away so it is named differently?
- last-run: 2026-12-07 11:17 · awaiting-review · run 41

Goal: Implement Shades of Gray on the whole camera frame and per-channel correction factors, switched off when the view cannot support a trustworthy estimate.
Done when: New test/illuminant.test.js shows: a neutral mixed scene gets gains near 1; a varied scene under a warm cast brings a grey patch clearly closer to neutral; a sweep of the eleven basic colours plus pale and muted ones (such as cream, pale yellow, pale pink, light blue), each filling 60% to 100% of a frame under neutral light, gets gains near 1 and keeps the name it has uncorrected; reliability alone is tested to be about 0 when one chromaticity dominates and high for a varied scene; clipped and near-black pixels are ignored; gains stay within the configured limits.
Notes: Files: site/js/illuminant.js, test/illuminant.test.js. Starting values are in CONFIG.illuminant (site/js/config.js); tune or add keys in that block only if needed.
Work in linear RGB via site/js/color.js. Minkowski norm p from config. Normalise gains so a neutral patch keeps its brightness. Reliability comes from the share of usable pixels and from how much of the frame shares one chromaticity: it must reach about 0 when one chromaticity covers 60% or more. Overall spread of chromaticity is not enough, since a mostly blue view with a few other colours has a large spread. Shrink gains toward 1 by reliability, then clamp. Empty or fully rejected input gives gains of 1 and reliability 0.
Phone cameras already apply their own white balance, so expect modest residual casts. A plain white surface filling the view under warm light is deliberately left uncorrected; say so in a comment.

Report: The app can now estimate the colour of the room's light from the whole camera view and work out per-channel corrections. The correction turns itself off when most of the view is one colour, mostly glare or mostly dark. Tests on made-up scenes cover the cases in the task; the code has not been run on a real phone.

Files: site/js/illuminant.js (implemented), site/js/config.js (illuminant block only: dominanceLow 0.5→0.35, dominanceHigh 0.8→0.55 so 60% coverage gives reliability 0; added chromaBin 0.02, usedLow 0.2, usedHigh 0.5), test/illuminant.test.js (new). The estimate point-samples about sampleSize² pixels of the RGBA frame by index stride, linearises through color.js byteToLinear, rejects pixels with any channel >= clipLimit or max channel < darkLimit, and runs a Minkowski p-norm. The illuminant is scaled to luminance 1, and gains are Y(e)/e_c so neutral luminance is kept. Dominance is the largest share of all sampled pixels in a 3x3 window of rg-chromaticity bins, or the clipped share, or the near-black share, whichever is largest. Reliability is a linear ramp on dominance (low to high) times a ramp on the usable share (usedLow to usedHigh). correctionGains computes full^reliability and then clamps to [minGain, maxGain]. estimateIlluminant also returns a `dominance` field, which is additive and doesn't change the stub signature. illuminant.js imports CONFIG for defaults; options override them. Verification: none run by me because I had no shell. Thresholds were checked by hand (for example, the gentle-cast grey patch has an OKLab chroma of about 0.012). The relevant check is `node --test` (test/illuminant.test.js); existing tests don't read the illuminant config.

### T-018 Average the centre box robustly over many frames
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- blocked-by: T-016
- branch: task/T-018-average-the-centre-box-robustly-over-man
- model: default
- last-run: 2026-12-07 11:24 · awaiting-review · run 47

Goal: Measure the target region in linear light over a window of frames, rejecting glare and extreme outliers.
Done when: New test/measure.test.js shows: a glare spot on a coloured patch does not shift the result; stray outlier pixels and one bad frame are rejected; a patch that is entirely clipped or entirely black still gives a colour and reports it; the window is ready only after the minimum frames, keeps at most the configured number, and reset empties it; identical frames give zero noise.
Notes: Files: site/js/measure.js, test/measure.test.js. Starting values are in CONFIG.measure and CONFIG.frames (site/js/config.js); tune or add keys in the measure block only if needed.
Never reject everything: below the minimum kept fraction fall back to all pixels. A white object must not be treated as glare. Combine frames with a median or trimmed mean per channel.

Report: The app can now measure the centre box over a window of frames. It leaves out glare spots, stray odd pixels and one-off bad frames, but treats a white object as white rather than as glare. A box that is entirely blown out or entirely black still gets a colour, and the result says how much of it was clipped or dark. I couldn't run the tests here, and the code hasn't been tried on a real phone.

Files: `site/js/measure.js`, `test/measure.test.js` (new), `site/js/config.js` (measure block only), `AGENTS.md` (the layout-table line for measure.js, since it said "stub until T-018").

How one frame is measured (`sampleFrame`):
- Pixels are converted to linear light. A pixel counts as clipped if any channel is at or above `clipLevel`, and as dark if its brightest channel is below `darkLevel`.
- Only pixels that are neither clipped nor dark are used. If fewer than `minKeptFraction` of all pixels qualify, every pixel is used instead. This is what stops a blown-out white object, a fully black patch or a very bright saturated colour from being thrown away.
- For each colour channel it takes the median and a robust spread measure (MAD). A pixel more than `outlierDistance` spreads from the median in any channel is rejected. A new `spreadFloor` setting keeps a perfectly flat patch from rejecting normal noise.
- It never rejects everything: if fewer than `minKeptFraction` of all pixels are kept, it falls back to the earlier pixel set.
- It returns the colour (mean of kept pixels), `spread` (average per-channel standard deviation of kept pixels), `rejectedFraction`, `clippedFraction` and `darkFraction`.

How frames are combined (`createFrameWindow`):
- Window size and minimum frame count come from `CONFIG.frames`. Frames with no colour are ignored.
- Each channel uses a trimmed mean with `frameTrim` = 0.2 cut from each end, so one bad frame drops out.
- `noise` is the per-channel standard deviation of the frame values left after trimming. Identical frames give exactly 0.
- The other figures are averages over the window.

New config keys, measure block only: `spreadFloor` 0.01 and `frameTrim` 0.2.

Tests, on made-up regions with ±1 byte of noise: a clipped glare spot and an unclipped highlight on a red patch (each test first shows that a plain average would be pulled off); 5% random stray pixels; a white object, including blown-out paper, not treated as glare; entirely clipped white and bright red; black and near-black; a scene with four very different colours that keeps at least the minimum share; an empty region; the window being ready only after the minimum, keeping at most the configured number and dropping the oldest; reset; frames with no colour ignored; identical frames giving zero noise; one bad frame rejected. I checked the expected numbers by working them through, not by running the code. The relevant check is `npm test` (`node --test`, which picks up `test/measure.test.js`).

Limits:
- Real-phone noise, and how big glare spots really are, are unknown. `spreadFloor` and `outlierDistance` may need tuning after the phone check.
- If more than about half of a coloured box is unclipped highlight, the median moves toward the highlight and the highlight is no longer rejected.
- When less than 30% of a box is clipped, the clipped pixels are dropped as glare, so a partly blown-out white object reads a little darker than it really is.

### T-019 Name colours with neutral, dark-colour and noise rules
- status: done
- approved: yes
- review: check
- purpose: goal 2.2
- blocked-by: T-016
- branch: task/T-019-name-colours-with-neutral-dark-colour-an
- model: default
- consult-question: Which ordinary pale, dark or muted colours would the neutral threshold now call Grey or Black, or pull from Grey into a hue?
- last-run: 2026-12-07 11:48 · awaiting-review · run 63

Goal: Classify in OKLCH with a lightness-dependent neutral threshold, judge dark colours by relative channel differences, and never read sensor noise as colour.
Done when: New test/classify.test.js shows: slightly tinted greys are Grey or Black or White; very dark navy is Blue and very dark green is Green; a near-black with channel differences inside the noise floor is Black, and a mid grey likewise stays Grey; pale but clear colours such as pale pink and light blue keep a colour name at every shade level. test/naming.test.js and test/shades.test.js pass unchanged.
Notes: Files: site/js/naming.js, site/js/config.js, AGENTS.md, test/classify.test.js. palette.js only if a test requires it.
Keep nameColour(rgb, level, options) where options.noise is an optional per-channel linear standard deviation. That figure is the frame-to-frame variation of an average over many pixels, so it is often tiny: an absolute noise floor in CONFIG.classify must do its job when noise reads zero or is absent. Export classifyColour returning {name, runnerUp, margin, neutral}. Decide neutral or chromatic first, then pick the nearest reference only among references that pass the same gate without noise, so every reference keeps its own name. Use site/js/color.js. Update the AGENTS.md rule that says naming problems are fixed only in palette data. This change goes live on merge, possibly before the new measurement is wired in, so it must behave well on today's single-frame average.
Review fixes 2026-12-07 11:41:
1. The branch no longer merges cleanly: main has moved on (the measuring modules, the pipeline and the page wiring have merged). Resolve the conflicts, most likely in AGENTS.md or site/js/config.js. Keep main's side of every block and add this task's own changes beside it: the CONFIG.classify block, the naming.js layout-table row and the naming rule in AGENTS.md. Search the repository for leftover conflict markers. While in the AGENTS.md layout table, drop the outdated 'stub until T-017' wording from the illuminant.js row. If test/accuracy.test.js is present, check by reading that its expected names still hold with the new naming; where one does not, correct the scene or the expectation only if the new name is truly right, and say so in the report. The driver's node --test run covers classify, naming, shades, illuminant and agents tests.
Review fixes 2026-12-07 11:44:
1. Pale greens and pale purples that pass the neutral gate are pulled to the wrong hue, because the chromatic references have no pale green or pale purple. By hand calculation from main's palette (not run), sRGB (210,240,210) and (225,215,245) both come out as Blue at level 1. Fix it in site/js/palette.js, which this fix allows you to edit: add a few sourced pale references to the basic names (for example Material green 100 (200,230,201) for Green and Material deep purple 100 (209,196,233) for Purple). Check by calculation that each new reference passes the chromatic gate without noise and is the nearest one for the example colours. In test/classify.test.js, assert that (210,240,210) is Green at level 1 and (225,215,245) is Purple at level 1. At levels 2 and 3, assert a name from the same hue family (not Blue, Beige, White or Grey). Also assert that pale pink, light blue and a pale yellow such as (255,249,196) keep their own hue. Leave the neutral thresholds as they are: very faint tints such as (220,240,220) may stay White. test/naming.test.js and test/shades.test.js must pass unchanged. The driver's node --test run covers these.

Report: Colour naming now first decides whether a colour is neutral (white, grey, black) or a real colour. The neutral cut-off depends on how light the colour is, very dark colours are judged by how much their channels differ, and small differences that could be sensor noise count as neutral. In this round I added a pale green, a pale purple and a pale yellow reference, so pale tints keep their own colour instead of turning Blue. I couldn't run the tests here; only hand calculations back the new cases.

Whole task as it stands:
- `site/js/naming.js`: `classifyColour(rgb, level, {noise})` returns `{name, runnerUp, margin, neutral}`. `nameColour` still returns just the name.
- The neutral test runs in this order:
  1. All linear channel differences ≤ `noiseFloor` + 3σ of the reported noise → neutral. The floor works even when noise is zero or missing.
  2. OKLCH chroma above a threshold that depends on lightness → a colour.
  3. Dark colours (L < 0.4) whose (max−min)/max ≥ 0.6 → a colour.
  4. Otherwise neutral.
- The nearest reference is chosen only among references that pass the same test without noise. Dark colours are brightened (same channel ratios) before matching.
- Values are in `CONFIG.classify` in `site/js/config.js`. The `AGENTS.md` naming rule and layout row were updated earlier and are unchanged this round.

This round, in `site/js/palette.js`, three level-1 references:
- Material yellow 100 (255,249,196) for Yellow
- Material green 100 (200,230,201) for Green
- Material deep purple 100 (209,196,233) for Purple

The neutral thresholds are unchanged.

Hand checks against `color.js` maths (not run), as OKLab L and chroma C, with the chroma cut-off for that lightness in brackets:
- All three new references count as colours without noise: green 100 is L 0.895, C 0.050 (cut-off 0.035); deep purple 100 is L 0.843, C 0.053 (0.033); yellow 100 is L 0.974, C 0.068 (0.037).
- (210,240,210) counts as a colour (C 0.051 > 0.036). Its nearest reference is green 100 at distance 0.030; CSS lightblue is 0.089 away.
- (225,215,245) counts as a colour (C 0.042 > 0.035). Its nearest reference is deep purple 100 at 0.055; lightblue is 0.072 and CSS pink 0.074. That margin of about 0.017 is the tightest one here; it was Blue before.
- No level-2 or level-3 shade sits closer for either colour. Mint, Lavender and Lilac are all more than 0.1 away.
- Earlier cases still hold:
  - Pale pink (250,215,220) is nearer CSS pink (0.054) than deep purple 100 (0.085) or Peach (0.074).
  - Lemonchiffon (255,250,205) is 0.011 from yellow 100, against 0.092 for green 100 and 0.052 for Peach.
  - Without the yellow reference, (255,249,196) would have become Green (0.092 to green 100 against about 0.116 to Material yellow 500). That is why yellow 100 was added.
- In `test/illuminant.test.js`, which checks that a near-neutral light correction leaves names unchanged, the extra 'mint' colour is now clearly Green (0.029 from green 100).
- Each new reference has its own value, so the "every reference keeps its own name" checks still hold.

New test in `test/classify.test.js`, "pale tints keep their own hue":
- At level 1: (210,240,210) is Green, (225,215,245) is Purple, (255,249,196) and (255,250,205) are Yellow, pale pink is Pink, and lightblue and (180,215,235) are Blue.
- At levels 2 and 3, each must get a name from the same hue family. The family lists exclude Blue, Beige, White and Grey for the pale green and pale purple.
- Faint tints like (220,240,220) are not asserted and may stay White.

`test/naming.test.js` and `test/shades.test.js` are unchanged. There is no `test/accuracy.test.js` in this checkout. Needed check: the driver's `node --test` run (classify, naming, shades, illuminant, agents).

### T-020 Combine the frame measurements and light correction into one reading
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- blocked-by: T-017, T-018
- branch: task/T-020-combine-the-frame-measurements-and-light
- model: default
- last-run: 2026-12-07 11:26 · awaiting-review · run 48

Goal: One pure piece takes frame after frame and returns the colour the camera sees, the light-corrected colour, the noise and the figures a confidence judgement will need.
Done when: New test/pipeline.test.js shows: no reading before the minimum frames; the observed colour is uncorrected and the other colour corrected; noise is scaled by the same gains; light estimates are combined across the window so one odd frame does not change the result; reset clears both colour and light estimates.
Notes: Files: site/js/pipeline.js, test/pipeline.test.js. Follow the shape documented in the stub; uses site/js/illuminant.js and site/js/measure.js. Not wired into app.js here.

Report: The app now has one piece that takes camera frames one after another and returns the colour the camera sees, the colour corrected for the room's light, how much it flickers, and the figures a confidence judgement will need. It is not on the live page yet, and I could not run the tests here.

|
  - `site/js/pipeline.js` implements `createPipeline` in the shape the stub documented. The light is combined as the per-channel median of the illuminant and the median reliability, over the same rolling window as the colour.
  - A frame with an empty region is skipped for both colour and light.
  - `observed` and `colour` are fractional sRGB 0-255, like `averageColour`. `noise` is in linear light, scaled by the gains, and is not clamped.
  - New `test/pipeline.test.js` uses synthetic frames only. It covers the minimum frame count, observed against corrected colour, noise scaling, one odd light frame, old estimates leaving the window, and reset. It has not been run; the driver's test check needs to confirm it. Nothing has been tried on a real phone.
  - I updated the `pipeline.js` row in `AGENTS.md`. The `illuminant.js` row there still says "stub until T-017", which is out of date; I left it unchanged.

### T-021 Use the new measurement on the live page
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- blocked-by: T-020
- branch: task/T-021-use-the-new-measurement-on-the-live-page
- model: default
- last-run: 2026-12-07 11:28 · awaiting-review · run 51

Goal: The page collects consecutive camera frames and names the light-corrected colour; the centre box keeps showing the colour the camera sees.
Done when: test/page.test.js, test/sample.test.js, test/pipeline.test.js and test/controls.test.js pass; the page code starts at most one frame loop and resets the pipeline on camera switch, flashlight toggle, restart and return to the page.
Notes: Files: site/js/app.js. Do not edit site/js/config.js or site/js/naming.js.
Collect each new video frame with requestVideoFrameCallback, with a timer fallback, and feed site/js/pipeline.js. For the light estimate draw the whole frame into a small canvas (CONFIG.illuminant.sampleSize) with image smoothing off. Keep a setInterval at CONFIG.sampleIntervalMs for updating the box and reading: pm/recipes/phone-check.py relies on it. Show "It's …" until ready; a stale frame callback must not start a second loop. Pass noise to nameColour(colour, level, {noise}). Changing shade level updates at once. Goes live on merge.

Report: The live page now collects camera frames one after another and feeds them to the new measuring pipeline. It names the light-corrected colour and keeps the box showing the colour the camera sees, with "It's …" shown until enough frames are in. The measurement starts over when the camera is started, switched or restarted, when the flashlight is toggled, and when the user comes back to the page. I couldn't run the tests here, and the page hasn't been tried on a real phone.

site/js/app.js, rewritten:
- **Frame loop:** `collectFrame()` uses `video.requestVideoFrameCallback`, or `setTimeout(CONFIG.sampleIntervalMs)` where that isn't available. It crops the centre box at full resolution and draws the whole frame into a `CONFIG.illuminant.sampleSize` square canvas with `imageSmoothingEnabled = false`, set before every draw because resizing a canvas resets it. Then it calls `pipeline.addFrame(regionData, frameData)`. It never writes to the page.
- **One loop at a time:** each `startFrameLoop()` takes a new number (`loopToken`). A callback holding an older number returns without scheduling another, so at most one loop is ever active. A new loop starts after each new stream because a callback still waiting on the old stream might never fire. A failed camera start bumps the number, which stops collecting.
- **Display timer:** a single `setInterval(update, CONFIG.sampleIntervalMs)`, as before, which `phone-check.py` relies on. It fills the box from `reading.observed` and names `reading.colour` via `nameColour(colour, level, { noise })`. `naming.js` currently ignores the third argument, so passing noise changes nothing yet. Shade buttons rename at once from the last reading.
- **Resets:** `resetMeasurement()` resets the pipeline, sets "It's …" and clears the box fill, so the camera shows through until the next reading. It runs in `show()` (start, restart, switch), after `toggleTorch()`, and whenever the page becomes visible again.
- **Unused import:** `averageColour` is no longer imported in app.js; `sample.js` itself is unchanged.
- **Other files:** added test/app.test.js, source-text checks covering the frame loop, the single display timer, the stale-callback guard and the reset points. Updated the app.js and pipeline.js rows in AGENTS.md.
- **Not run:** I had no shell, so `node --test` and the phone-check recipe were not run. The driver should run test/page.test.js, test/sample.test.js, test/pipeline.test.js, test/controls.test.js and test/app.test.js. After merge, run the phone-check recipe.
- **Open points:**
  - (a) Frames are processed at the full camera rate (often 30 per second); the cost on a phone is unmeasured.
  - (b) After a flashlight toggle the camera's exposure settles over several frames that land in the window. A short delay after the reset may be needed.
  - (c) The comments in config.js and pipeline.js still say "not wired in". I left them because I wasn't allowed to edit those files.

### T-022 Compare old and new naming on made-up scenes
- status: done
- approved: yes
- review: check
- purpose: goal 2.1
- blocked-by: T-020, T-019
- branch: task/T-022-compare-old-and-new-naming-on-made-up-sc
- model: default
- last-run: 2026-12-07 11:55 · awaiting-review · run 66

Goal: A repeatable before-and-after table showing what each method calls the same synthetic scenes: warm and cool light, glare, noisy dark, dark colours, a view mostly filled by one colour, and the cases the new method is known not to solve.
Done when: New test/accuracy.test.js passes, asserting the new method's names for the solvable scenes and marking the known-limit scenes as such; a recipe named accuracy-report with effect none prints one short line per scene (scene, expected, old, new) under a heading saying the scenes are synthetic; test/recipe.test.js passes.
Notes: Files: pm/recipes/accuracy-report.mjs, pm/recipes/accuracy-report.sh, pm/recipes/recipes.json, test/accuracy.test.js.
Recipe on contti, bash, following the phone-check entry. Old method = one frame averaged by sample.js averageColour, then plain nearest reference in OKLab over PALETTE (reimplement in the script). New method = site/js/pipeline.js plus nameColour with noise. Use seeded noise so runs repeat. Known limits to include: a plain white wall filling the view under warm light, and a pale one-colour view that cannot be told from tinted light. Do not tune them away. Do not change site/.
Review fixes 2026-12-07 11:51:
1. T-019 has now merged to main. First check that this branch has it: site/js/naming.js exports classifyColour, and CONFIG.classify and test/classify.test.js exist. Do not recreate that code by hand; if it is still missing, say so in the report. Then check by reading that every expected name in test/accuracy.test.js still holds with the new rules and palette. Do not change site/. Correct a scene or expectation only if the new name is truly right. If the new method really gets a scene wrong, keep the true expected name, mark it as a known limit and say so in the report.
2. Keep the pale pink row and add its twin: a white surface filling the view under a pink tint, producing the same pixels as the pale pink row, with expected White. Mark the pair as a known limit, since identical pixels cannot satisfy both. Do not tune it away.
3. Add very dark navy and very dark green scenes (about sRGB (10,15,50) and (10,45,20), converted to linear for the target), expected Blue and Green, so the table shows how dark colours are handled. Update the scene list in test/accuracy.test.js to match. The driver's node --test run covers test/accuracy.test.js and test/recipe.test.js.

Report: The before-and-after table on made-up scenes now also has very dark navy and very dark green, and a "white wall under pink light" row whose pixels are exactly the same as the "pale pink wall" row. The pair is marked as a known limit because one of the two names has to be wrong. By hand calculation the new naming rules (now on this branch) still give the expected name for every solvable scene, but nothing could be run here.

- T-019 check: it is on this branch. site/js/naming.js exports classifyColour, CONFIG.classify is in site/js/config.js and test/classify.test.js exists. Nothing was recreated and site/ is unchanged.
- Expected names re-checked by hand against CONFIG.classify and the level-1 palette:
  - The grey cards after correction come out near linear 0.205 with channel differences inside the 0.006 floor, so they read as neutral and Grey.
  - noisy-dark is neutral at L about 0.16, so Black.
  - dark-green under warm light is at L about 0.41, so it is not lifted, with C about 0.115, giving Green.
  - The red and green scenes are clear.
  - No expectation changed and no new limit was found.
- Changes to pm/recipes/accuracy-report.mjs:
  - New scenes `very-dark-navy` and `very-dark-green`, with targets set by `srgbToLinear` from (10,15,50) and (10,45,20), under neutral light with 10% fill.
  - New scene `white-under-pink-light`: target [1,1,1] under light [0.7,0.45,0.5], with `sameNoiseAs: 'pale-pink-view'`. The products are identical in floating point and the seed is shared, so the frames are byte-identical.
  - The pair shares a known-limit note.
  - The seed is now 1000 + the index of the scene (or of its `sameNoiseAs` scene). Inserting the dark scenes moved mostly-red and the two old limit scenes to new seeds. That is harmless: mostly-red is uncorrected and red, and the limit scenes are not asserted.
  - Each result now also carries `observed`. The printed table is unchanged in format.
- Expected results, all by hand:
  - very-dark-navy: old Black (distance about 0.09 to (33,33,33)). New Blue: the colour is lifted towards L 0.4 and lands nearest midnightblue (about 0.064).
  - very-dark-green: old Black (about 0.063). New Green: nearest darkgreen at about 0.096, against dark brown at about 0.115.
  - The pale pink pair: both rows say Pink from the new method, but only narrowly (lightpink about 0.060, Material deep purple 100 about 0.065).
  - white-wall-warm: probably Yellow from the new method (C about 0.042, above the 0.036 neutral limit). It is a known limit and not asserted.
- test/accuracy.test.js now:
  - asserts the exact scene list (10 solvable, then 3 known limits);
  - asserts expected equals new for each solvable scene, and expects Blue and Green for the two dark scenes;
  - checks that the twin pair has the same observed colour and the same old and new names, with expected Pink and White.
- I had no shell, so none of this was run. Checks needed: `node --test test/accuracy.test.js test/recipe.test.js`, then the accuracy-report recipe. If very-dark-navy or very-dark-green fails, the classifier really gets it wrong. In that case keep the expected name and mark the scene as a known limit; do not change site/.
- All of this is synthetic and says nothing about real phones.

### T-023 Measure frame-processing cost on a phone
- status: proposed
- approved: no
- purpose: backlog

Goal: shows whether handling every camera frame keeps the page smooth or whether frames need thinning
Notes: Proposed by the agent working on T-021 (run 51).
Why not now: needs a real device and timing

### T-025 Real-phone check of the neutral thresholds
- status: proposed
- approved: no
- purpose: backlog

Goal: photograph greys, blacks under dim light, navy and dark green clothes and pale colours, then adjust CONFIG.classify
Notes: Proposed by the agent working on T-019 (run 52).
Why not now: needs a real device and photos; no real-light data exists yet

### T-026 Judge how sure Fuible is about a colour name
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.3
- blocked-by: T-019
- branch: task/T-026-judge-how-sure-fuible-is-about-a-colour
- model: default
- last-run: 2026-12-07 12:03 · awaiting-review · run 69

Goal: A pure piece takes a pipeline reading and the classification and says whether the name is solid or unsure, with the main reason.
Done when: New test/confidence.test.js shows: a steady, well-exposed, clear-cut colour is sure; high frame-to-frame noise, heavy clipping, a very dark box, many rejected pixels, a near-tie between two names and a colour right at the grey/colour cut-off are each unsure and give the matching reason; a strong one-colour view with an untrusted light estimate stays sure; a borderline colour whose name flips under the configured warm or cool shift is unsure when the light estimate is untrusted. At least the clean, noisy, clipped and dark cases are built by feeding synthetic frames through site/js/pipeline.js, not by hand-written readings. test/classify.test.js, test/naming.test.js and test/shades.test.js pass.
Notes: Files: site/js/confidence.js (new), site/js/naming.js, site/js/config.js (new CONFIG.confidence block), AGENTS.md, test/confidence.test.js. Not wired into app.js here. Suggested shape: judgeConfidence(reading, classification, options) -> {sure, score 0-1, reason: null | 'dark' | 'glare' | 'unsteady' | 'light' | 'close'}. Inputs are reading.noise and reading.stats from site/js/pipeline.js. Add to classifyColour's result, without changing existing fields, a figure for how close the colour is to the grey/colour cut-off, since margin only compares names within the same group. A low light-estimate reliability alone must not mean unsure: it is 0 whenever one colour fills the view, which is normal use. Count it only when a small warm or cool gain shift (its size in CONFIG.confidence) would change the name. reading.noise is the frame-to-frame variation of a many-pixel average and is often tiny, so choose the noise threshold from what the pipeline actually produces on noisy and flickering synthetic frames, and say in the report what range that was. All thresholds go in CONFIG.confidence.

Report: Added a pure piece that judges whether a colour name is solid or unsure and gives the main reason: too dark, glare, a mixed box, unsteady frames, untrusted light that would change the name, or a close call. Colour classification now also reports how close a colour is to the grey/colour cut-off. Tests are written but could not be run in this session, which had no shell.

Files: site/js/confidence.js (new), site/js/naming.js (classifyColour now also returns cutoffMargin, found by bisection along the line through the grey of the same luminance; existing fields unchanged), site/js/config.js (new CONFIG.confidence block), test/confidence.test.js (new), test/classify.test.js (expected key list now includes cutoffMargin), AGENTS.md. Not wired into app.js. Reasons: 'dark' | 'glare' | 'mixed' | 'unsteady' | 'light' | 'close'. 'mixed' (rejected pixels) is added to the suggested set so a box over two colours is not reported as glare. Order is dark, glare, mixed, unsteady, light, close; the first failing check is the reason. Each check gives figure/limit and fails at or above 1; score = min(1 - ratio/2), so sure exactly when score > 0.5. The light check runs only when illuminantReliability < 0.5 and is unsure only when a ±10% warm or cool linear gain shift changes the name. Noise figure = largest per-channel frame-to-frame sd / max(brightest linear channel, 0.05), limit 0.03. Expected ranges, worked out by hand and not observed: clean sigma-1 frames about 5e-4, sigma-5 pixel noise about 3e-3 to 5e-3, alternating ±10% flicker about 0.1. The tests print the real values with t.diagnostic; read them from the run output. Not verified: I had no shell, so no test was run. The driver should run npm test and look at test/confidence.test.js, test/classify.test.js, test/naming.test.js, test/shades.test.js, test/accuracy.test.js and test/agents.test.js. Most likely failure points: the clean red's margin may be under closeMargin 0.02 (estimated about 0.05), and the light-shift search between reference pairs may find no colour. If it finds none, closeMargin and lightShift need adjusting against each other. All thresholds are provisional and untested on a real phone.

### T-027 Show a not-sure hint on the page
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.3
- blocked-by: T-026, T-028
- branch: task/T-027-show-a-not-sure-hint-on-the-page
- model: default
- last-run: 2026-12-07 12:10 · awaiting-review · run 73

Goal: When Fuible is unsure it still says "It's X" and adds one short hint on how to measure better; when sure, no hint.
Done when: test/app.test.js, test/page.test.js, test/style.test.js, test/controls.test.js and test/confidence.test.js pass, with checks that the page wires the judgement in, hides the hint while waiting and after a reset, and does not tint or cover the camera view; a test of the hint-holding logic shows that the hint does not change on a single differing update and does change once the new state persists; every reason judgeConfidence can return has a hint text; test/confidence.test.js shows, with frames fed through site/js/pipeline.js, that a steady clear colour with ordinary pixel noise (sigma about 5 in 8-bit values) is sure and one with alternating 10% brightness flicker is unsure as 'unsteady'.
Notes: Files: site/js/app.js, site/js/confidence.js (the small hint-holding helper), site/index.html, site/styles.css, site/js/config.js (hint texts and hold count), test/app.test.js, test/confidence.test.js. Call judgeConfidence(reading, classifyColour(reading.colour, level, {noise: reading.noise}), {level}); it returns {sure, score, reason, ratios}. reason is null or one of dark, glare, mixed, unsteady, light, close; 'mixed' means the box covers more than one colour and needs its own hint. Provisional plain wording per reason, for example 'Not sure. Try more light.', 'Not sure. Avoid the glare.', 'Not sure. Hold steady.'. The owner accepted keeping "It's X" and adding the hint (Q-6). If the noise test cases fail, adjust noiseLimit in CONFIG.confidence, not the test's noise levels. No torch-assisted or calibration controls yet. The hint must fit at 360x640 without pushing the buttons off screen. Keep the display setInterval that pm/recipes/phone-check.py relies on. Goes live on merge.

Report: When Fuible is unsure, the page still says "It's X" and now shows one short hint below the name, such as "Not sure. Hold steady." There is no hint when it is sure or still waiting. The hint changes only once the new state has lasted about half a second, and it sits outside the camera view. The hint texts are placeholders until the owner settles the wording.

Changed files: site/js/confidence.js gets createHintHold(hold), which changes the shown reason only after `hold` updates in a row and has a reset(). site/js/config.js gets CONFIG.hint {hold: 5, texts per reason: dark, glare, mixed, unsteady, light, close}; the texts are provisional. site/js/app.js: judgeReading(result) calls judgeConfidence(result, classifyColour(result.colour, level, {noise: result.noise}), {level}).reason. update() calls showHint(hintHold.update(...)), resetMeasurement() resets the hold and hides the hint, and the frame loop is untouched. The single display setInterval is kept. site/index.html: <p id="hint" class="hint" aria-live="polite" hidden> after #reading, outside .frame. site/styles.css: .hint is in normal page flow with no positioning or background. Its line is kept while hidden (.hint[hidden] {visibility: hidden}, min-height 1.3em). The .frame height term went from 16rem to 18rem. Fit at 360x640 was estimated by hand at about 590px and has not been seen in a browser. Tests: app.test.js now also passes hint, hintHold, judgeReading and CONFIG into its source-run harness, and adds wiring, persistence and waiting/reset tests. confidence.test.js adds hold-logic tests and checks every reason has a text of 40 characters or fewer. The sigma-5 sure case and the flicker 'unsteady' case already existed from T-026. page.test.js checks the hint is hidden, placed after the reading and outside the view. style.test.js checks the hint has no position, background, filter or opacity, keeps its line while hidden, and the frame term is at least 18rem. None of these tests could be run here because the session has no shell, so the driver's run of test/app, page, style, controls and confidence is the first. If the noise cases fail, tune CONFIG.confidence.noiseLimit. pm/recipes/phone-check.py does not measure #hint, so the 360x640 fit check there covers only the name and buttons.

### T-030 Calibrate colours against a white or grey reference (logic)
- status: awaiting-review
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- branch: task/T-030-calibrate-colours-against-a-white-or-gre
- model: default
- last-run: 2026-12-07 12:18 · awaiting-review · run 77

Goal: A pure piece turns a reading of a white or neutral grey object into per-channel corrections, and the pipeline can use them in place of its own light estimate.
Done when: New test/calibration.test.js, with frames fed through site/js/pipeline.js, shows that a grey reference under a warm and under a cool tint gives corrections that make that reference neutral and bring a tinted coloured patch close to its untinted colour; clipped, very dark, unsteady, mixed and strongly coloured references are each rejected with a reason; clearing the calibration restores the earlier behaviour; a calibrated reading is not judged unsure for 'light'. test/pipeline.test.js, test/confidence.test.js and test/agents.test.js pass.
Notes: Files: site/js/calibration.js (new), site/js/pipeline.js, site/js/confidence.js, site/js/config.js (CONFIG.calibration limits), AGENTS.md, test/calibration.test.js. Not wired into app.js here. Work from the uncorrected colour (reading.observed) in linear light. The user does not say whether the reference is white or grey, so correct the colour cast only and keep luminance unchanged. Suggested shape: calibrationFrom(reading) -> {ok, gains, reason}; pipeline.setCalibration(gains or null); reading.stats.calibrated. pipeline.reset() clears frames but keeps the calibration; the page decides when to drop it. Reject gains outside configured bounds as 'not neutral'.

Report: Fuible can now take a reading of a white or grey object and turn it into a colour-cast correction, which the measuring step uses instead of its own guess about the light. References that are blown out, too dark, shaky, on more than one surface or clearly coloured are refused with a reason. Clearing the calibration brings back the earlier behaviour, and a calibrated reading is never marked unsure because of the light. Nothing is on the page yet, and I could not run the tests myself.

New `site/js/calibration.js`: `calibrationFrom(reading, options)` returns `{ok, gains, reason}`.
- **How the gains are worked out:** from `reading.observed` in linear light, each channel's gain is the luminance Y divided by that channel, so the reference becomes grey at the same brightness.
- **Refusal checks, in this order:** `no reading`, `clipped` (clippedFraction > 0.05 or brightest channel ≥ 0.95), `dark` (darkFraction > 0.1 or brightest channel < 0.05), `mixed` (rejectedFraction > 0.15), `unsteady` (frame-to-frame noise divided by the brightest channel > 0.02; the noise is first divided by stats.gains, because it is stored at corrected scale), `not neutral` (any gain outside 0.6–1.7, the same bounds as the automatic light correction).
- **Settings:** all limits are in the new `CONFIG.calibration` block. They are provisional guesses and have not been checked on a real phone.
- **`site/js/pipeline.js`:** adds `setCalibration(gains | null)`, which throws a TypeError unless given three positive finite numbers. While calibrated, the stored gains replace `correctionGains`, `stats.calibrated` is true and `stats.gains` holds the calibration gains. `illuminantReliability` still reports the automatic estimate. `reset()` keeps the calibration.
- **`site/js/confidence.js`:** the `light` check is skipped when `stats.calibrated === true`.
- **`AGENTS.md`:** layout table updated (the agents test needs the new module listed).

Tests: I had no shell, so nothing has been run. The driver should run `npm test`, mainly `test/calibration.test.js`, `test/pipeline.test.js`, `test/confidence.test.js`, `test/agents.test.js` and `test/page.test.js`. In the new tests, synthetic frames go through the pipeline with one surface filling the view, so the automatic correction does nothing. Each refusal reason has its own case. The warm and cool tests print the patch's OKLab distance from its untinted colour with and without calibration. By my hand calculation, uncalibrated is about 0.027 and calibrated should be under 0.01; the test asserts > 0.02 and < 0.012. If the calibrated limit fails, the printed numbers will show whether 8-bit rounding is the cause.

Known limit: a pale tinted object (cream, pale pink) cannot be told apart from grey under tinted light, so it is accepted.

### T-031 Offer the flashlight when Fuible is unsure
- status: queued
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- model: default

Goal: When Fuible is unsure and the phone has a controllable flashlight that is off, a button offers to measure with it; the measurement then starts over once the camera has had time to adjust to the light.
Done when: test/app.test.js shows the offer appears only when unsure, with a torch available and off, is hidden while waiting and after a switch to no torch, turns the torch on when tapped, and that the configured number of frames after any torch toggle are not fed to the pipeline; test/page.test.js, test/style.test.js and test/controls.test.js pass. pm/recipes/phone-check.py also measures the longest hint text and the offer button in its fit check at 360x640, and test/recipe.test.js passes.
Notes: Files: site/js/app.js, site/index.html, site/styles.css, site/js/config.js (settle frame count, button label), pm/recipes/phone-check.py, test/app.test.js, test/page.test.js, test/style.test.js, test/recipe.test.js. Auto exposure takes several frames to settle after a toggle; skip them for the existing Flashlight button too. Provisional plain label such as 'Try with flashlight'. The torch stays on until the user turns it off with the Flashlight button. Do not offer it for 'glare', where more light makes things worse. Put the offer in a row that a later Calibrate button can share, without pushing buttons off screen at 360x640. Keep the display setInterval phone-check relies on, and keep the frame loop free of page writes. Goes live on merge.

### T-032 Offer calibration on the page
- status: queued
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- blocked-by: T-030, T-031
- model: default

Goal: When Fuible is unsure, the user can calibrate: put something white or grey in the box, confirm, and later names use that correction until it is cleared.
Done when: test/app.test.js shows: Calibrate is offered when unsure, with or without a torch; once started, the steps stay on screen even if the reference reads as sure; confirming applies the calibration and restarts the measurement; a rejected reference says why and changes nothing; Cancel changes nothing; while calibrated a Clear control is shown; calibration is dropped on camera switch, camera restart and torch toggle. test/page.test.js, test/style.test.js, test/controls.test.js and test/recipe.test.js pass, with the new controls in phone-check's 360x640 fit check.
Notes: Files: site/js/app.js, site/index.html, site/styles.css, site/js/config.js (provisional texts), pm/recipes/phone-check.py, test files above. Use calibrationFrom and pipeline.setCalibration from site/js/calibration.js and pipeline.js. Provisional plain wording: 'Calibrate', 'Put something white or grey in the box', 'Use this', 'Cancel', 'Calibrated', 'Clear'. Kept for the session only, nothing stored. Goes live on merge.

### T-033 Compare flashlight off and on (logic and camera locking)
- status: awaiting-review
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- blocked-by: T-030
- branch: task/T-033-compare-flashlight-off-and-on-logic-and
- model: default
- last-run: 2026-12-07 12:25 · awaiting-review · run 79

Goal: Where the camera lets exposure and white balance be locked, Fuible can work out the colour from the difference between flashlight-off and flashlight-on measurements, which takes the room's light out, and it refuses the result whenever the lock cannot be trusted.
Done when: New test/differential.test.js shows that synthetic off and on measurements under a tinted room light give the object's untinted colour, and that too little flashlight effect, clipping in the on measurement, unsteady input, and an off measurement that shifts when the camera is locked are each reported unusable. test/camera.test.js covers, with fake tracks: detecting lock support; locking and unlocking; a rejected lock; a lock that is accepted but not reflected in getSettings(); and exposure or white-balance settings that change across a torch toggle, each of the last three reported as failed. test/agents.test.js passes.
Notes: Files: site/js/differential.js (new), site/js/camera.js, site/js/config.js (limits), AGENTS.md, test/differential.test.js, test/camera.test.js. Not wired into the page here. Subtract in linear light. The difference's brightness depends on distance, so take only its colour from it and keep the luminance of the flashlight-on measurement, so black, grey and white naming still works. Locking needs exposureMode and whiteBalanceMode 'manual' in getCapabilities; without both, report unsupported. Do not trust applyConstraints resolving: read getSettings() back after locking and again after the torch toggle. Many phones will not support this, and no real phone is available to try, so every doubt must end in 'unusable'. Always unlock afterwards.

Report: Added the logic that works out an object's colour by comparing flashlight-off and flashlight-on measurements, and the camera locking it needs. Any doubt about the lock or the measurements makes the result unusable. It is not on the page yet, and the tests have not been run in this session.

New site/js/differential.js: differentialColour({off, on, offAfter}) takes pipeline readings (reading.observed, uncorrected) taken with the camera locked: off, on, then off again. It subtracts the average of the two off readings from the on reading in linear light, divides by CONFIG.differential.flashTint, and scales the result to the on reading's luminance. It returns {ok, reason, linear, colour (sRGB), noise (for classifyColour), gains (on reading -> result, for pipeline.setCalibration; null if any channel is 0)}. Refusal reasons are checked in this order: no reading, clipped (on reading), mixed (rejectedFraction of any reading), unsteady (noise of any reading relative to the on reading's top channel), weak (difference below minDifference or below minFlashShare of the on reading's luminance), drift (the off readings before and after disagree, or a channel is darker with the flashlight on beyond noise). camera.js adds lockSupported, lockCamera, torchWhileLocked and unlockCamera. lockCamera pins exposureTime, iso, colorTemperature and exposureCompensation where they are reported and offered, reads getSettings back, and on failure ('rejected' or 'not applied') restores the modes. torchWhileLocked re-sends the lock constraints together with the torch and reads back both the torch and the locked values, within settingTolerance; it can return 'lock lost', 'torch not applied', 'rejected' or 'no torch'. unlockCamera restores the earlier automatic modes and does not touch the torch. config.js has a new `differential` block. AGENTS.md is updated. No shell was available, so I did not run the tests: the driver should look at test/differential.test.js, test/camera.test.js and test/agents.test.js, and at test/page.test.js because camera.js now imports config.js. Interpretation: "an off measurement that shifts when the camera is locked" is implemented as the off readings before and after the flashlight disagreeing while locked. flashTint [1,1,1] is a labelled stand-in: with white balance locked to the room's light, a real LED probably looks bluish. Replace it once it is measured on a real phone, or lock white balance at a colour temperature near the flashlight's when colorTemperature is offered.

### T-034 Flashlight tint under a locked camera
- status: proposed
- approved: no
- purpose: backlog

Goal: measure or set how the flashlight's colour looks with white balance locked (for example, lock at a colour temperature near the flashlight's), so off/on results are not tinted by the flashlight itself
Notes: Proposed by the agent working on T-033 (run 79).
Why not now: needs a real phone, and choosing between the approaches is a design decision

