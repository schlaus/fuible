# Archive BOARD-0001

Finished tasks moved out of pm/BOARD.md, oldest first.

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
- status: done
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
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- branch: task/T-031-offer-the-flashlight-when-fuible-is-unsu
- model: default
- last-run: 2026-12-07 12:32 · awaiting-review · run 82

Goal: When Fuible is unsure and the phone has a controllable flashlight that is off, a button offers to measure with it; the measurement then starts over once the camera has had time to adjust to the light.
Done when: test/app.test.js shows the offer appears only when unsure, with a torch available and off, is hidden while waiting and after a switch to no torch, turns the torch on when tapped, and that the configured number of frames after any torch toggle are not fed to the pipeline; test/page.test.js, test/style.test.js and test/controls.test.js pass. pm/recipes/phone-check.py also measures the longest hint text and the offer button in its fit check at 360x640, and test/recipe.test.js passes.
Notes: Files: site/js/app.js, site/index.html, site/styles.css, site/js/config.js (settle frame count, button label), pm/recipes/phone-check.py, test/app.test.js, test/page.test.js, test/style.test.js, test/recipe.test.js. Auto exposure takes several frames to settle after a toggle; skip them for the existing Flashlight button too. Provisional plain label such as 'Try with flashlight'. The torch stays on until the user turns it off with the Flashlight button. Do not offer it for 'glare', where more light makes things worse. Put the offer in a row that a later Calibrate button can share, without pushing buttons off screen at 360x640. Keep the display setInterval phone-check relies on, and keep the frame loop free of page writes. Goes live on merge.

Report: When Fuible is unsure and the phone's flashlight can be controlled and is off, a "Try with flashlight" button now appears under the hint. Tapping it switches the flashlight on and starts the measurement over. After any flashlight switch, including the existing Flashlight button, the first frames are skipped while the camera adjusts. The phone check now also measures the longest hint and the offer button at each phone size; none of this has been run yet.

Changes by file:
- site/js/config.js: new `flashlight: { settleFrames: 15, offerLabel: 'Try with flashlight' }`. The 15 frames (about 0.5 s at 30 fps) and the label are provisional guesses, not tested on a real phone.
- site/js/app.js:
  - `showOffer()` hides the offer when busy, when no hint is shown, for 'glare' (`NO_FLASHLIGHT_OFFER`), with no torch, or with the torch on. It runs from `showHint` and `updateControls`, so it follows the held hint and disappears during camera operations, resets and switches.
  - `switchTorch()` toggles the torch, calls `resetMeasurement()` and sets `settling = CONFIG.flashlight.settleFrames`. The Flashlight button and `useFlashlight()` (the offer) both use it. The offer only ever turns the torch on, so it stays on until the Flashlight button.
  - `collectFrame` drops frames while `settling > 0`. Frames the video isn't ready for don't count. It still writes nothing to the page, and the single display setInterval is unchanged.
- site/index.html: a new `<div class="offers">` row between the hint and the controls, holding a hidden `#offer` button. A later Calibrate button can share this row.
- site/styles.css:
  - `.offers` keeps a min-height of 2.75rem so the buttons don't jump when the offer comes and goes. It wraps for a second button and uses mint buttons in the same style as the others.
  - The frame's height term went from 18rem to 23rem. By my estimate, 360x640 then still fits even if both the name and the longest hint wrap to two lines. The camera view at 360x640 shrinks from about 330px to about 250px; taller sizes are unchanged. This is a calculation, not a measurement.
- pm/recipes/phone-check.py: in the "longest" state it now also sets the longest `CONFIG.hint.texts` entry, shows the hint and the offer, and adds `#hint` and `#offer` to the fit check, at every size including 360x640. MEASURE now takes the list of elements to measure.
- Tests:
  - test/app.test.js: the harness now runs the real app.js functions (including `show`, `run`, `switchTorch`, `useFlashlight`, `collectFrame`) against fakes. New tests cover every case in the done criteria: offer only when unsure with a torch that's off, never for glare, hidden while waiting or busy and after a switch to no torch, tapping turns the torch on and leaves it on, and exactly settleFrames frames are dropped after the offer and after both Flashlight toggles.
  - Also new tests in test/page.test.js (offer markup and label), test/style.test.js (offer row; frame term must now be ≥21.5rem) and test/recipe.test.js (phone-check measures the hint and the offer at 360x640).

Verification needed: the node tests (app, page, style, recipe, controls) and phone-check. Known limits:
- The settle count and the label are mocks to replace after testing on a real phone.
- A hint that wraps to two lines still pushes the buttons down, because only one line is reserved.

### T-032 Offer calibration on the page
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- blocked-by: T-030, T-031
- branch: task/T-032-offer-calibration-on-the-page
- model: default
- last-run: 2026-12-07 12:37 · awaiting-review · run 84

Goal: When Fuible is unsure, the user can calibrate: put something white or grey in the box, confirm, and later names use that correction until it is cleared.
Done when: test/app.test.js shows: Calibrate is offered when unsure, with or without a torch; once started, the steps stay on screen even if the reference reads as sure; confirming applies the calibration and restarts the measurement; a rejected reference says why and changes nothing; Cancel changes nothing; while calibrated a Clear control is shown; calibration is dropped on camera switch, camera restart and torch toggle. test/page.test.js, test/style.test.js, test/controls.test.js and test/recipe.test.js pass, with the new controls in phone-check's 360x640 fit check.
Notes: Files: site/js/app.js, site/index.html, site/styles.css, site/js/config.js (provisional texts), pm/recipes/phone-check.py, test files above. Use calibrationFrom and pipeline.setCalibration from site/js/calibration.js and pipeline.js. Provisional plain wording: 'Calibrate', 'Put something white or grey in the box', 'Use this', 'Cancel', 'Calibrated', 'Clear'. Kept for the session only, nothing stored. Goes live on merge.

Report: When Fuible is unsure the page now offers Calibrate, with or without a flashlight. It shows the steps (Use this / Cancel) until one is tapped. An accepted white or grey reference corrects later names, and a refused one says why. "Calibrated" and Clear show while it is in use. The calibration is dropped when the camera starts, restarts or switches, or the flashlight is switched. None of this has been run yet: no shell was available.

Files: site/js/app.js (startCalibration, useCalibration, cancelCalibrating, dropCalibration; showHint shows calibrationText while calibrating, and showOffer now controls the whole offers row), site/index.html (#calibrate, #use-reference, #cancel-calibration, span#calibrated.status, #clear-calibration, all hidden, in .offers), site/styles.css (.offers .status), site/js/config.js (calibrationPage: labels/step/refused, provisional), pm/recipes/phone-check.py (#calibrate added to LONGEST_SELECTORS; new "calibrating" and "calibrated" fit states with screenshots), tests in test/app.test.js, page.test.js, style.test.js, recipe.test.js. Use this passes the reading to calibrationFrom only when stats.frames >= CONFIG.frames.window, otherwise as 'no reading'. Choices: (1) the flashlight offer is hidden while calibrated, because a flashlight switch drops the calibration; this slightly changes T-031's offer rule and also keeps the row to one line. (2) Calibrate is offered for every unsure reason, glare included. (3) Calibrating mode survives a torch toggle or camera switch; only the applied calibration is dropped. Not verified: node tests and phone-check were not run in this session (no shell). Fit risk: at 360px, "Try with flashlight" plus "Calibrate" should fit with about 13px to spare in DejaVu Sans Bold. If it wraps, the 360x640 longest check may fail. Run phone-check after merge.

### T-033 Compare flashlight off and on (logic and camera locking)
- status: done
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

### T-035 Run the flashlight off/on comparison sequence, with safe interruption
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- branch: task/T-035-run-the-flashlight-off-on-comparison-seq
- model: default
- last-run: 2026-12-07 12:45 · awaiting-review · run 87

Goal: A tested piece, site/js/comparison.js, that runs the flashlight off, on, off measurement with the camera locked. It reports one of: success (with the result, a same-thing check and a release), fall back (use the plain flashlight) or aborted, and says if unlocking failed. It always leaves the flashlight state truthful, and unlocked except while a success is held. Nothing changes on the page yet.
Done when: New tests in test/comparison.test.js, with fake camera tracks and readings, pass in the driver's checks and cover: success; lock unsupported or failed; a torch step failing or the lock being lost; an unusable differentialColour result; frames never arriving (time limit); abort during each measuring step; abort while the lock call and a torch call are still pending, with no relock or torch-on afterwards; unlockCamera resolving false; release unlocking once, and a second release doing nothing. Each non-success test asserts the fake track's final lock and torch state. test/camera.test.js and test/agents.test.js pass.
Notes: Your files: site/js/comparison.js (new), site/js/camera.js, site/js/config.js (time limit, and the same-thing tolerance under CONFIG.differential), test/comparison.test.js, test/camera.test.js, AGENTS.md (list the new module). Do not edit app.js.
Use lockCamera, torchWhileLocked and unlockCamera (camera.js) and differentialColour (differential.js). Inject everything (camera, a function that waits for settle frames plus a full window and returns the pipeline reading, timers) so it runs without a DOM.
Document the exports and every returned field at the top of comparison.js; the page task builds on them.
Sequence: lock with the flashlight off, measure off, on, off again, compute. Skip CONFIG.flashlight.settleFrames after each switch. Take all readings with no calibration set.
On success: leave the flashlight on and the camera still locked, and return the result plus the observed colour of a fresh reading taken after the final switch on. The same-thing check compares a later live reading's observed colour with it, within the config tolerance.
On any failure: unlock and report fall back. On abort: unlock and do not switch the flashlight on.
torchWhileLocked bypasses createCameraControl, so add a small method there that keeps its torchOn truthful; camera.torchOn stays the only place the flashlight state is read.

Report: Added the piece that runs the flashlight off, on, off comparison with the camera locked. It reports success, fall back to the plain flashlight, or aborted, and says if unlocking failed. Tests with fake cameras cover every case on the list, but I could not run them in this session. Nothing on the page has changed.

New site/js/comparison.js exports runComparison({camera, measure, signal, timers, options}) and sameThingAs(reference, reading, tolerance). The exports, every returned field and the camera state each outcome leaves behind are documented at the top of the file.
- Sequence: lock, flashlight off, read off, on, read on, off, read off again, run differentialColour, then switch on again and take a fresh reading. Its observed colour is the `reference` for the same-thing check.
- Settle frames: every reading asks the injected measure for CONFIG.flashlight.settleFrames to be skipped first.
- Time limit: each reading races the time limit (CONFIG.differential.readingTimeoutMs = 6000) and the abort signal.
- Checks after every wait: after each await the code checks for an abort, or for the camera's track having changed, which counts as aborted with reason 'camera changed'. So nothing is locked again and the flashlight is never switched on after an abort.
- Pending calls: a lock or torch call already in progress is waited for, then the camera is unlocked.
- Outcomes: on any failure the camera is unlocked and the result is 'fallback', with `reason` and `step`. On success the camera stays locked with the flashlight on. release() unlocks only on the first call; later calls return the same promise. `unlockFailed` reports an unlock that did not take. After a failed lock it checks that the modes are no longer manual.
- camera.js: createCameraControl gains syncTorch(track, expected). It re-reads the torch the track reports, else uses `expected`, else keeps the current value, and ignores tracks that are no longer the current one. The comparison calls it after every lock, torch and unlock call, so camera.torchOn stays truthful. app.js is untouched.
- config.js: CONFIG.differential gains readingTimeoutMs and sameThingTolerance (OKLab distance 0.04, including lightness). Both are starting values.
- Readings must be taken with no calibration set. That is a requirement documented on the injected measure function; the comparison cannot enforce it.
- AGENTS.md lists the new module and syncTorch.

Verification: not run (no shell). The driver should run `node --test`, mainly test/comparison.test.js (new), test/camera.test.js (one new syncTorch test) and test/agents.test.js. Every non-success test checks the fake track's final lock and torch state against camera.torchOn.

Known limits:
- If a camera call never settles after an abort, the run waits on it.
- When the comparison falls back, the flashlight is left wherever the last step put it. camera.torchOn reports it truthfully.
- Nothing is tested on a real phone.

### T-036 Use the off/on comparison in the flashlight offer
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 2.4
- blocked-by: T-035
- branch: task/T-036-use-the-off-on-comparison-in-the-flashli
- model: default
- last-run: 2026-12-07 12:50 · awaiting-review · run 89

Goal: Tapping 'Try with flashlight' uses the off/on comparison where the phone can lock the camera, and otherwise behaves as it does today. No new buttons.
Done when: test/app.test.js covers: unsupported phone behaves as before; success shows the comparison name and corrected colour; fallback on failure; release when the same-thing check from comparison.js says the box changed; and abort or release on Flashlight, camera switch, camera restart and leaving the page. test/controls.test.js and test/page.test.js pass. pm/recipes/phone-check.py also sets up and measures the fit of the measuring state (the Producer runs the recipe after merge).
Notes: Your files: site/js/app.js, site/js/config.js (provisional wording), test/app.test.js, pm/recipes/phone-check.py, and site/styles.css or index.html only if needed. Use the exports and result fields documented at the top of site/js/comparison.js.
While measuring: the hint line says to hold still (provisional text), the offer and calibration buttons are hidden, and the name shows the waiting text. The camera-switch and Flashlight buttons may stay disabled while it runs, but leaving the page must abort it. The sequence must still receive frames from the frame loop, which never writes to the page.
On success: hold the result. Upper half of the box stays the live camera colour; lower half and 'It's X' show the comparison colour; the shade buttons rename it. Judge the hint from the comparison colour and noise, treated like a calibrated reading. When the live reading no longer shows the same thing, release (unlock) and return to the plain live measurement with the flashlight on.
Flashlight button, camera switch, restart or leaving the page: abort or release first. If unlocking is reported failed, reopen the camera. Camera locks only where lockSupported is true; otherwise the current useFlashlight path is unchanged. This goes live on merge.

Report: On phones that can lock the camera, "Try with flashlight" now runs the light-off/light-on comparison. While it measures, the hint line says to hold still. When it works, Fuible keeps showing the comparison colour and name until something else is in the box. Phones that can't lock the camera, and any comparison that fails, get the plain flashlight as before; there are no new buttons. The tests and phone-check have not been run yet.

Files changed: site/js/app.js, site/js/config.js, test/app.test.js, pm/recipes/phone-check.py. index.html and styles.css are unchanged.

How it works (app.js):
- `useFlashlight` checks `lockSupported(videoTrackOf(camera.stream))`. If true it calls `compareWithFlashlight`, otherwise the unchanged `switchTorch` path.
- `compareWithFlashlight` drops any calibration, sets `comparing` (an AbortController) and calls `runComparison({camera, measure: measureWindow, signal})`. The controller is aborted afterwards so a reading still polling after a timeout stops.
- `measureWindow` resets the pipeline, sets `settling = settleFrames`, then polls `pipeline.reading()` every `sampleIntervalMs` with setTimeout until there is a full window. It returns null on abort. The frame loop still only feeds frames.
- While comparing:
  - the hint shows `CONFIG.flashlight.measuringText` (provisional: "Hold still. Measuring…")
  - offers are hidden and the Flashlight and camera-switch buttons are disabled (the run is busy)
  - `update()` returns early, so the name stays "It's …"
- On success the result is held:
  - `update()` fills the upper half from the live reading and the lower half and name from `result.colour`.
  - The hint is judged on `{...live, colour, noise: result.noise, stats.calibrated: true}`.
  - Offer and Calibrate stay hidden while a result is held.
  - When `held.sameThing(live)` is false, `run(endHold)` runs: release, then a fresh measurement with the flashlight still on and settle frames skipped.
- If a release reports the camera still locked, the camera is reopened.
- On fallback the plain flashlight is used. If the comparison already left it on (`camera.torchOn`), it is not toggled again; the measurement just restarts.
- An `unlockFailed` fallback or abort reopens the camera. An abort never switches the flashlight on.
- Flashlight, camera switch (`switchCameraNow`) and restart (`restartCamera`) call `endHold()` first.
- Leaving the page (`visibilitychange` hidden, or `pagehide`) runs `leavePage`: abort a running comparison, or release a held one. `backOnPage` waits for that to finish before restarting or resetting.
- `run()` now stores the running operation as `idle` and returns it.

Tests (test/app.test.js):
- The test harness now also loads the real `showName`/`changeLevel`, a fake `runComparison`, `lockSupported`/`videoTrackOf`, and a camera with start, switch and event logging.
- New tests cover:
  - a phone that can't lock (no comparison, plain flashlight)
  - the measuring state, and leaving the page aborting it
  - `measureWindow` settle frames, full window and abort
  - success: live upper half, comparison lower half and name, judged as calibrated, shade buttons rename it
  - release when the real `sameThingAs` says the box changed
  - a failed unlock reopening the camera
  - release-first ordering for Flashlight, switch, restart and leaving the page
  - fallback with the flashlight off, already on, and with unlock failed
- I updated the static return-to-page test to point at `backOnPage`.

Phone-check: adds a measuring state (waiting name, measuring text, no offers, disabled buttons), checks it fits on screen and saves measuring-WxH.png, then puts the longest name back for the calibration states.

Choice for the owner: Calibrate is not offered while a comparison result is held, and the only way out of an unsure held result is moving the box or pressing Flashlight.

Nothing here has been tested on a real phone.

### T-038 Halve the area of the sampling box
- status: done
- approved: yes
- review: check
- purpose: goal 3.1
- branch: task/T-038-halve-the-area-of-the-sampling-box
- model: default
- last-run: 2026-12-07 13:54 · awaiting-review · run 97

Goal: The centre box, both as drawn and as sampled, has half the area it has now.
Done when: CONFIG.boxFraction is 0.2 divided by the square root of 2 (about 0.1414), the on-screen box and the sampled square still both come from that one value, and test/sample.test.js and test/page.test.js pass with the new value.
Notes: Edit site/js/config.js and test/sample.test.js. The owner asked for 50% of the current AREA, so the side shrinks by 1/sqrt(2), not by half. In the tests, change only what pins the configured value: many 0.2 literals passed to sampleRegion are arbitrary inputs and can stay. Check that no other code assumes 0.2. The split of the box into camera colour above and corrected colour below stays as it is.
Owner request: D-3

Report: The centre sampling box now has half its old area. The side is 0.2 divided by √2, about 0.1414 of the view. The on-screen box and the sampled square still both take their size from that one value.

I changed `CONFIG.boxFraction` in site/js/config.js to `0.2 / Math.SQRT2`. In test/sample.test.js I changed only the test that pins the configured value. The other 0.2 literals passed to `sampleRegion` are arbitrary inputs, so I left them. A search found no other code that assumes 0.2. `app.js` sets the CSS `--box-fraction` variable and calls `sampleRegion` from `CONFIG.boxFraction`. `styles.css` reads that variable with no fallback value. I did not run the tests. The driver should run test/sample.test.js and test/page.test.js. The page test only checks that `app.js` uses `CONFIG.boxFraction`, so I expect it to pass unchanged. I made no visual change beyond the smaller box, so I have no pictures.

### T-039 Show the owner's logo at the top of the page
- status: done
- approved: yes
- review: check
- purpose: goal 3.1
- branch: task/T-039-show-the-owner-s-logo-at-the-top-of-the
- model: default
- last-run: 2026-12-07 13:58 · awaiting-review · run 101

Goal: The owner's logo replaces the placeholder sign at the top of the page and is readable on a phone, with the page still fitting without scrolling.
Done when: site/index.html shows svg/fuible-logo.svg by a relative URL with alt text, and the placeholder sign, its sparkles and their styles are gone. The logo is at least 4rem tall at 360x640 and keeps its proportions. Tests in test/page.test.js and test/style.test.js allow exactly the image svg/fuible-logo.svg besides the script and stylesheet, and no other. pm/recipes/phone-check.py fails when the logo does not load (natural width 0) on the local page and checks that it fits at all three sizes; test/recipe.test.js covers that check.
Notes: Files: site/index.html, site/styles.css, test/page.test.js, test/style.test.js, pm/recipes/phone-check.py, test/recipe.test.js. Do not edit the SVG itself (it is large; do not read it whole, its viewBox is 77 75 1344 855). The height term in the .frame rule must grow to make room for the taller header; the camera view may shrink to no less than 12rem. test/style.test.js has a minimum for that term which still applies. Add the svg content type to the recipe's local server. Do not add the new logo check to the live-page check, which sees main and not this branch. Restyling the rest of the page is a later task.
Owner request: D-3

Report: The owner's logo now replaces the placeholder sign at the top of the page, 4rem tall with its proportions kept, and the camera view shrinks a little on short screens to make room. The tests and the phone-check now allow and check exactly this one image; nothing has been run yet.

Changes:
- site/index.html: `<header class="site-header"><img id="logo" class="logo" src="svg/fuible-logo.svg" alt="Fuible" width="1344" height="855"></header>`. Placeholder and sparkle SVGs removed.
- site/styles.css: `.logo-placeholder`, `.sparkle` and `.sparkle-small` removed. New `.site-header` (flex, centred) and `.logo` (height 4rem, width auto, max-width 100%, object-fit contain). The `.frame` height term goes from 23rem to 24.5rem, since the old header was about 43px and the logo is 64px. By my arithmetic the frame is 248px at 360x640, so the view is about 226px ≈ 14.1rem, which is ≥ 12rem. The `max(13rem, …)` floor is unchanged. The test minimum of 21.5rem still holds.
- test/page.test.js: new tests for exactly one header img (`svg/fuible-logo.svg`, alt, width/height 1344/855), no placeholder or sparkle in the HTML or CSS, and `.logo` height ≥ 4rem with width auto.
- test/style.test.js: the only loaded files may be `js/app.js`, `styles.css` and `svg/fuible-logo.svg`. Exactly one img with that src. image/use/iframe/object/embed/picture/source are still forbidden.
- pm/recipes/phone-check.py: the local server serves `.svg` as `image/svg+xml`. `#logo` is added to FIT_SELECTORS, so it is fit-checked in every state at all three sizes. New `check_logo` runs in check_size only: it waits for `img.complete` and fails if naturalWidth is 0, if the rendered height is under 4rem, or if the proportions differ from 1344/855 by more than 0.02. check_live is unchanged.
- test/recipe.test.js: a new test covers the svg content type, the naturalWidth==0 failure, the 4rem and ratio constants, the logo check in check_size, `#logo` in FIT_SELECTORS, and that check_live has no logo check.
Verification: I could not run node --test or phone-check in this session; both are needed before merging. Risk: the SVG has a viewBox but no width/height. A spec-following browser reports naturalWidth 0 for such an image even when it loads, and I am not certain which way Chromium goes. If phone-check reports "logo did not load (natural width 0)" while shots/home-*.png show the logo, replace the naturalWidth test with an `img.decode()` rejection check. The SVG itself does not need editing.
Unresolved: whether the logo could be bigger than 4rem on taller screens. I kept it fixed to keep the fit at 360x640 safe; the phone-check shots will show the spare room.

### T-040 Show RGB values under the colour name
- status: done
- approved: yes
- review: check
- purpose: goal 3.1
- blocked-by: T-039
- branch: task/T-040-show-rgb-values-under-the-colour-name
- model: default
- last-run: 2026-12-07 13:59 · awaiting-review · run 103

Goal: Below "It's X" the page shows the RGB values of the colour that was named.
Done when: A line such as "RGB 12, 34, 56" directly under the name shows the rounded values of the corrected colour (the lower half of the box, including a held flashlight comparison result). It is blank while the name is waiting and keeps its height, so nothing jumps. Tests in test/app.test.js cover the shown values, the waiting state and the held comparison; test/page.test.js covers its place in the page. pm/recipes/phone-check.py includes the line in its fit checks with the widest value (255, 255, 255).
Notes: Files: site/index.html, site/js/app.js, site/styles.css, test/app.test.js, test/page.test.js, pm/recipes/phone-check.py, test/recipe.test.js. The values come from the same reading as the name; the frame loop must still never write to the page. An existing test expects the hint directly after the name and needs updating. The hint stays outside the camera view. Make room by adjusting the .frame height term or gaps; the camera view may shrink to no less than 12rem. Waits for the logo task because both change the same layout, stylesheet and fit checks.
Owner request: D-3

Report: The page now shows a line such as "RGB 12, 34, 56" directly under the colour name, giving the values of the colour that was named. It stays blank while the name is waiting and keeps its space, and the camera view is a little smaller on short screens to make room.

|
  Changes:
  - `showName()` in site/js/app.js writes the line from the same `lastReading.colour` as the name, rounded the same way as the box's lower half. That covers a held comparison result and every reset. The frame loop still writes nothing to the page.
  - The new `<p id="rgb">` sits between the name and the hint, pulled close to the name, with a fixed minimum height. It is not announced by screen readers (no aria-live), to avoid reading out numbers on every update.
  - The .frame height term went from 24.5rem to 26rem. By calculation, not measurement, the camera view at 360x640 is about 12.6rem (was about 14.1rem), above the 12rem minimum.
  - Tests were added or updated in test/app.test.js, test/page.test.js (including the old "hint directly after the name" check) and test/recipe.test.js.
  - pm/recipes/phone-check.py now measures #rgb in every fit state, with "RGB 255, 255, 255" in the filled states and blank while measuring.

  Verification needed: the driver's test run, then phone-check on this branch before merging, to confirm the fit at 360x640, 360x740 and 390x844. I have no pictures of the result; phone-check's screenshots will provide them.

  Existing limit, left unchanged: on screens shorter than about 39rem, the 13rem frame minimum gives a view of about 11.6rem. None of the three target sizes is that short.

### T-041 Add a footer with About and a GitHub link
- status: done
- approved: yes
- review: check
- purpose: goal 3.1
- blocked-by: T-040
- branch: task/T-041-add-a-footer-with-about-and-a-github-lin
- model: default
- last-run: 2026-12-07 14:07 · awaiting-review · run 108

Goal: A footer offers an About link that opens a popover describing the project, and a link to the project's GitHub repository.
Done when: The page has a footer with an About control that opens a popover (native HTML popover, closable by a close button, tapping outside or Escape) and a link to https://github.com/schlaus/fuible. Tests allow exactly that one outside address and still refuse every other. pm/recipes/phone-check.py checks that both footer controls fit without scrolling at all three sizes, that the popover is not visible while closed, and that once opened it is within the screen, and saves a picture of it open; tests cover the footer markup.
Notes: Files: site/index.html, site/styles.css, test/page.test.js, test/style.test.js, pm/recipes/phone-check.py, test/recipe.test.js. Popover text, from the owner's own description, keep it as written: 'Fuible, short for "F U, It's BLuE", is a simple web app aimed at resolving disagreements, arguments, marital crises and armed conflicts over what color something is.' Then one more line: 'Everything runs on your device. Camera pictures are not sent anywhere.' Add nothing else. The GitHub link is an ordinary link; the page still loads no outside files. The closed popover must stay hidden, so do not give it a display value outside its open state. The camera view may shrink to no less than 12rem to make room. Waits for the RGB task because both change the same layout, stylesheet and fit checks.
Owner request: D-3
Review fixes 2026-12-07 14:06:
1. One test fails: test/page.test.js, 'the footer, after main, has the About control and the GitHub link' (about line 128). Its pattern /target=|onclick|download|javascript:/i also matches the required popovertarget="about" on the About button. Change only the test so that it refuses a standalone target attribute (for example /\starget=|onclick|download|javascript:/i) and still allows popovertarget. Keep the page markup and all other assertions as they are, then end normally.

Report: The page has a footer with an About button and a link to the project's GitHub page. The About button opens a small panel with the owner's description of Fuible and a line saying nothing leaves the device. In this round I changed only the one test that failed: it wrongly rejected the About button's normal setup, and now it accepts that while still rejecting links that open a new window, run a script or start a download.

Change this round: test/page.test.js line 128. The check `/target=|onclick|download|javascript:/i` became `/\starget=|onclick|download|javascript:/i`. Because of the leading `\s`, the pattern only matches a separate `target=` attribute. It no longer matches the end of the required `popovertarget="about"`. I didn't change the page markup or any other assertion. A search of site/index.html with the new pattern finds nothing, so the footer should now pass this check. I couldn't run node tests or phone-check in this session, so the driver's verification run needs to confirm it, mainly `node --test` for test/page.test.js. The rest of the task is from the earlier run on this branch and unchanged: footer markup in site/index.html (`<footer class="site-footer">` straight after `</main>`, About button with popovertarget="about", ordinary GitHub link), the native popover with the owner's text, styles in site/styles.css, style.test.js allowing only the GitHub address as an outside address, and phone-check footer and popover checks with a picture of the popover open. Run phone-check before merging, as the goal notes require.

### T-042 Recipe that renders the logo to a picture on a branch
- status: done
- approved: yes
- review: check
- purpose: goal 3.2
- branch: task/T-042-recipe-that-renders-the-logo-to-a-pictur
- model: default
- last-run: 2026-12-07 13:56 · awaiting-review · run 98

Goal: A recipe turns the logo into a PNG on a separate branch, so the restyle can be directed from what the logo actually looks like.
Done when: pm/recipes/recipes.json has a recipe logo-render (machine contti, shell bash, effect repo-branch, branch shots/logo, timeout 5m, output shots/logo.png). Its script renders site/svg/fuible-logo.svg on a white background, about 1000 pixels wide, to shots/logo.png, commits it and pushes it to the branch named in PM_RECIPE_BRANCH. The shell script exits non-zero before doing anything else when that variable is empty or does not start with shots/. test/recipe.test.js covers the manifest entry, that the script files exist, and runs the shell script to show both refusals.
Notes: Files: pm/recipes/recipes.json, pm/recipes/logo-render.sh, pm/recipes/logo-render.py, test/recipe.test.js. Use system python3 with playwright.sync_api as pm/recipes/phone-check.py does; install nothing. The script runs from the root of a fresh checkout. Commit with a neutral identity passed on the command line (name 'fuible recipe', email recipe@example.invalid). Force-push is acceptable only to the PM_RECIPE_BRANCH picture branch. Never push to main. The refusal test must not need Playwright or reach git.
Owner request: D-3

Report: Added a recipe that draws the logo as a 1000-pixel-wide picture on white and puts it alone on the shots/logo branch, and refuses to run unless it is given a shots/ branch. Tests cover the recipe entry and both refusals, but they have not been run yet.

Files: pm/recipes/recipes.json (logo-render entry: machine contti, shell bash, script pm/recipes/logo-render.sh, timeout 5m, effect repo-branch, branch shots/logo, outputs ["shots/logo.png"]), pm/recipes/logo-render.sh, pm/recipes/logo-render.py, test/recipe.test.js. The sh script checks PM_RECIPE_BRANCH first and exits 2 if it is empty or does not match shots/?* (so a bare shots/ is also refused). It then runs python3 pm/recipes/logo-render.py, which uses Playwright Chromium to draw the SVG from a data URL in an img sized 1000x(1000*855/1344≈636) from the viewBox on #fff and screenshots that element. It exits non-zero if the image does not load. The push builds a single-file orphan commit with hash-object/mktree/commit-tree (identity set with -c user.name/user.email), so the checkout's HEAD, index and working tree are untouched, then runs git push --force origin "$commit:refs/heads/$branch". Tests: manifest fields; both files exist; static checks of identity, push line, no "main" in the script, WIDTH = 1000, white background; spawnSync('bash', ...) with PM_RECIPE_BRANCH '', 'main' and 'shots/', expecting a non-zero exit, a refusal message on stderr and empty stdout (which shows python3 and git were never reached). Not run: I had no shell, so I have no evidence the tests pass. Needs: npm test / node --test test/recipe.test.js with bash on PATH. The new "branch" field in the manifest is assumed to be what the runner expects for effect repo-branch; nothing in the repo checks it. The first real run on contti will confirm the picture and that pushing to origin works.

### T-043 Restyle the page to match the logo
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 3.2
- branch: task/T-043-restyle-the-page-to-match-the-logo
- model: default
- last-run: 2026-12-07 14:27 · awaiting-review · run 117

Goal: The whole page, including buttons, lettering, background, camera surround, footer and About popover, looks like it belongs with the owner's logo.
Done when: site/styles.css uses the project style guide's look in place of the old teal, peach and yellow, across the page background, camera surround, name, RGB and hint text, all buttons in their normal, pressed, disabled and focused states, the footer and the About popover. test/style.test.js passes with its existing rules and a new test that the main text and button label colours have a contrast of at least 4.5:1 against their backgrounds, including the switched-on button. test/page.test.js passes.
Notes: Follow the project style guide in your context. If none is there, work from the logo's SVG fills: navy about #00194c to #002c75, bright blues about #0062e4 to #0f97fc, light blues about #6cc4fc to #a8dafc, creams about #f9dcb8 and #d3af94, near-white #fdfdfd. Change colours, backgrounds, border colours and styles, shadows, corner shapes and font choices only. Do not change any height, spacing, font size, border width or frame calculation: the page fits 360x640 with very little spare room. If a different system font stack would set wider text than the current one, keep the current stack. The page background and the camera surround stay pale and muted (not saturated blue), so they do not sway how the colour looks. Do not touch the view, video, box or divider rules, the logo file, the page text, or pm/recipes. No new images, fonts or outside files. Keep the slightly askew buttons unless the style guide says otherwise. Disabled buttons must still look unavailable and the switched-on flashlight clearly on.

Report: The whole page now uses the logo's navy, bright blue, light blue and cream on a pale, muted background and camera surround, including buttons in every state, the footer and the About popover. I added a test that main text and button labels reach at least 4.5:1 contrast. I haven't run any tests.

Changed site/styles.css (colours, borders, shadows only) and added a contrast test to test/style.test.js. No style guide was in context, so I used the SVG fills as the task's fallback. The new test and test/page.test.js have not been run (no shell in this session); the driver's checks should run test/style.test.js and test/page.test.js. The visual result is unreviewed: the page-shots recipe run after merge covers that.

### T-044 Recipe that puts page pictures on a branch
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 3.2
- branch: task/T-044-recipe-that-puts-page-pictures-on-a-bran
- model: default
- last-run: 2026-12-07 14:13 · awaiting-review · run 115

Goal: The phone-size pictures of the page can be published to a picture branch, so the restyle can be reviewed and shown to the owner.
Done when: pm/recipes/recipes.json has a page-shots recipe on contti with effect repo-branch and branch shots/page. Its script runs the existing phone check, commits only the resulting shots/*.png to the branch named in PM_RECIPE_BRANCH, and refuses to run for a branch not starting with shots/. If the phone check fails, any pictures it made are still pushed and the script exits with the failure. test/recipe.test.js covers the manifest entry and the refusals, and passes.
Notes: Model it on pm/recipes/logo-render.sh, which builds a commit without touching the checkout's branch or index, and reuse pm/recipes/phone-check.sh rather than copying it. Leave the phone-check and logo-render recipes unchanged. Files: pm/recipes/page-shots.sh, pm/recipes/recipes.json, test/recipe.test.js.

Report: Added a "page-shots" recipe that runs the phone check and puts its page pictures on the shots/page branch, including when the check fails. I have not run the recipe or its tests.

|
  Changes are in `pm/recipes/page-shots.sh` (new), `pm/recipes/recipes.json` and `test/recipe.test.js`. The phone-check and logo-render recipes are unchanged.

  Behaviour beyond the task text:
  - The script deletes any `shots/*.png` left in the checkout before the phone check, so old pictures such as `logo.png` are not published as current ones.
  - If the check makes no pictures, nothing is pushed and the script exits non-zero. The branch then still holds the previous run's pictures, so check the run's result before reviewing them.
  - The push replaces the branch (force-push), as logo-render does.

  Verification needed: `test/recipe.test.js`. It covers the manifest entry and the three refusals. It also runs the script in a temporary repository with a local origin and a stand-in phone check, covering success, failure with pictures and no pictures. The real phone check and a real push to shots/page happen only when the recipe runs on contti.

### T-045 Keep noise from turning a strongly coloured reading into Grey
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: bug
- branch: task/T-045-keep-noise-from-turning-a-strongly-colou
- model: default
- last-run: 2026-12-07 14:34 · awaiting-review · run 124

Goal: A clearly saturated colour is never named White, Grey or Black just because the frames are unsteady. This breaks naming that should work: the page showed "It's Grey" for RGB 35, 176, 7 with a moving test camera.
Done when: A test in test/classify.test.js shows that RGB 35, 176, 7 is named Green (and is not neutral) even with large reported noise, such as 0.2 per channel, and that a strongly red and a strongly blue colour behave the same way. The existing tests in test/classify.test.js, test/confidence.test.js, test/pipeline.test.js, test/accuracy.test.js and test/app.test.js still pass in the driver's checks.
Notes: Cause, from reading the code: in site/js/naming.js, rule 1 of isNeutral adds noiseSigmas * hypot(noise) to noiseFloor with no upper bound, so large frame-to-frame noise makes any colour neutral. Fix: cap the noise-derived part (not noiseFloor) at a share of the brightest linear channel of the colour being tested. Put the share in CONFIG.classify in site/js/config.js as noiseCapShare, starting at 0.5. By hand calculation, 0.5 keeps the two existing 'reported noise widens the floor' cases neutral. Update the header comment in naming.js. Leave confidence.js and the hint texts alone: an unsteady reading should still show its not-sure hint.

Report: Unsteady frames can no longer turn a strongly coloured reading into White, Grey or Black, so the bright green test patch should now read as Green. Weakly coloured readings can still be called neutral when unsteady, and I haven't run the tests or tried it on a phone.

|
  - `site/js/naming.js`: in rule 1 of `isNeutral`, the noise-derived allowance is now capped at `CONFIG.classify.noiseCapShare` times the brightest linear channel. `noiseFloor` is not capped. The header comment is updated.
  - `site/js/config.js`: added `noiseCapShare: 0.5`, a starting value not tried on a real phone.
  - `test/classify.test.js`: new test showing that (35,176,7) is Green, (200,20,30) is Red and (20,40,200) is Blue, none neutral, at reported noise 0.2 and 1 per channel.
  - `confidence.js` and the hint texts are unchanged.
  - Before and after: by the task's report, (35,176,7) showed "It's Grey" with a moving camera. By hand calculation its green-to-blue difference (about 0.43) now exceeds the largest allowance (about 0.22), so it stays chromatic.
  - By hand calculation, the two existing "reported noise widens the floor" cases stay neutral at 0.5.
  - Checks to run: `test/classify.test.js`, `test/confidence.test.js`, `test/pipeline.test.js`, `test/accuracy.test.js` and `test/app.test.js`.

### T-046 Make the logo slightly larger and let it overlap the camera view a little
- status: done
- approved: yes
- review: check
- purpose: bug
- branch: task/T-046-make-the-logo-slightly-larger-and-let-it
- model: default
- last-run: 2026-12-07 23:11 · awaiting-review · run 135

Goal: The header logo is about a quarter larger than now and its lower edge sits slightly over the top of the camera view, well clear of the centre colour box.
Done when: The driver's node --test run passes with tests in test/page.test.js and test/style.test.js showing: the logo is 5rem tall with its proportions kept; the header is stacked above the camera frame and pulled down over it; the header takes no pointer events; the view, video and box rules are otherwise unchanged. pm/recipes/phone-check.py requires a logo at least 5rem tall and fails if the logo's bottom does not reach below the view's top, reaches more than 1.5rem below it, or touches the centre box; test/recipe.test.js covers those lines.
Notes: Owner (Q-7): "the logo should be slightly larger and is allowed to overlap the camera preview slightly." This permission is for the logo only; nothing else may cover or tint the view.
Edit site/styles.css, test/page.test.js, test/style.test.js, pm/recipes/phone-check.py and test/recipe.test.js.
In site/styles.css: .logo height 4rem to 5rem. Give .site-header position: relative, z-index: 1, pointer-events: none and a negative margin-bottom so the logo ends about 0.75rem inside the view. Between header and view there are the body gap (0.25rem), the frame border (3px) and the frame padding (8px), so about -1.7rem. Keep the values easy to change (custom properties are fine). The header then takes less height than before, so the .frame height term can stay; update its comment and the stylesheet's top comment, which says nothing covers the view.
Do not edit or open in full site/svg/fuible-logo.svg: it is very large. Do not create scratch files. Merges go live.
Review fixes 2026-12-07 23:09:
1. In test/recipe.test.js, make the new overlap assertion match the code that check_logo in pm/recipes/phone-check.py actually has: the script compares state["bottom"] - state["viewTop"] against the local variable max_overlap, not against LOGO_MAX_OVERLAP_REM directly. Also assert the line that derives max_overlap from LOGO_MAX_OVERLAP_REM and the root font size, so the 1.5rem limit stays covered. Keep phone-check.py's behaviour unchanged.
2. Compare every other assertion this task added to test/recipe.test.js, test/page.test.js and test/style.test.js character by character with the code it reads, and correct any other mismatch. No checks have run on this branch yet; the driver runs node --test after your edit.

Report: The logo is now about a quarter larger (5rem tall). Its lower edge reaches about 0.75rem into the top of the camera view and stays well clear of the centre colour box. The phone check script fails if the logo is too small, doesn't reach the view, reaches more than 1.5rem into it, or touches the box. This round, I fixed one test check so it matches what that script actually does, and corrected a stale test comment.

Whole task as it stands:
- site/styles.css: `.logo` height is 5rem, with `width: auto` so its proportions are kept. `.site-header` has a custom property `--logo-pull: -1.7rem`, plus `position: relative`, `z-index: 1`, `pointer-events: none` and `margin-bottom: var(--logo-pull)`. The 1.7rem is the 0.75rem overlap plus the 0.25rem body gap, 3px frame border and 8px frame padding. The top-of-file comment and the `.frame` comment now say the logo may overlap the view. The `.frame` height term (26.625rem) is unchanged. The `.view`, video and `.box` rules are unchanged.
- pm/recipes/phone-check.py: `check_logo` requires a logo at least 5rem tall (`LOGO_MIN_HEIGHT_REM = 5`) with its proportions kept. It sets `max_overlap = LOGO_MAX_OVERLAP_REM * state["rootFontSize"]` (`LOGO_MAX_OVERLAP_REM = 1.5`). It fails if `state["bottom"] <= state["viewTop"]`, if `state["bottom"] - state["viewTop"] > max_overlap`, or if `state["bottom"] >= state["boxTop"]`. Its behaviour did not change this round.
- Review fix 1 (test/recipe.test.js): the overlap assertion now matches `state["bottom"] - state["viewTop"] > max_overlap`. A new assertion covers `max_overlap = LOGO_MAX_OVERLAP_REM * state["rootFontSize"]`, so the 1.5rem limit is still covered.
- Review fix 2: I compared the other new assertions with the code they read:
  - test/page.test.js: the `.logo` 5rem height and `width: auto`, and the header img's src, alt, width and height.
  - test/style.test.js: the `.site-header` position, z-index, pointer-events, margin-bottom and `--logo-pull` range (1.5–1.9rem); no z-index on the view, video or box; no z-index or position on `.frame`; the frame height term.
  - test/recipe.test.js: the constants, the bottom/viewTop and boxTop comparisons, `check_logo(page, size)` inside `check_size`, the `SIZES` loop, and no logo checks in `check_live`.
  
  They all match. The only other mismatch was a comment in test/recipe.test.js that said "At least 4rem tall"; it now says 5rem.
- Verification: none run on this branch yet. The relevant checks are test/page.test.js, test/style.test.js and test/recipe.test.js under the driver's `node --test`. pm/recipes/phone-check.py has not been run either, so there are no screenshots of the overlap yet.

### T-047 Restyle buttons, panels and background as glossy puffy shapes like the logo
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: bug
- blocked-by: T-046
- branch: task/T-047-restyle-buttons-panels-and-background-as
- model: default
- last-run: 2026-12-07 23:10 · awaiting-review · run 133

Goal: Buttons, the About popover, the camera surround, the footer links and the page background look like the owner's logo: soft swollen glossy shapes with thick navy outlines on a light plain page, while the camera view and centre box stay untinted.
Done when: The driver's node --test run passes, with test/style.test.js showing: the body has no background image or dot pattern; the page's buttons (controls, shades, offers, About close) have fully rounded pill corners, a thick navy border with a thin offset rim and a gloss gradient over a solid background colour; disabled and pressed states stay visibly different from enabled ones; the existing tests for the untouched view and box, label contrast of at least 4.5:1 (checked against both ends of each gradient), no external files and the closed popover still pass.
Notes: Owner (Q-7): the T-043 restyle, mostly colours, is not the style wanted; the logo is the reference. Follow the project visual style. Broken now: flat cards with hard offset shadows, lopsided corners and a dotted grey-blue page.
Edit site/styles.css and test/style.test.js (and test/page.test.js only if it asserts the old look).
Look: navy outlines about #0B2F7A, at least 3px, with a thinner offset rim (box-shadow rings add no size); glossy royal blue #1E5FD9 to #0A3FB0 and cream #F5DDB8; a white highlight streak top-left and a soft inner shadow along the lower edge, never behind label text; no grain or patterns. Page background: a very pale plain cream-white. Body text and RGB values: a rounded readable system stack (ui-rounded, 'Arial Rounded MT Bold' for labels, system-ui fallback). A slight tilt on buttons may stay. The About popover is a puffy rounded panel with the same outline. The camera surround gets the navy outline and rim but a calm neutral fill.
Limits: nothing tints, filters, overlays or clips .view, video, .box or .corrected. Keep the logo and header rules from T-046. Keep the page's height budget: do not make buttons, gaps or footer taller (it must still fit 360x640; the .frame height term depends on it). Do not change the result line's lettering; a following task does that. Do not open site/svg/fuible-logo.svg. No scratch files. Merges go live.

Report: Buttons, About popover, camera surround, footer links and page background now look like the logo: glossy pill shapes with thick navy outlines on a plain cream-white page. The camera view and centre box are untouched. I couldn't run the tests in this session.

Edited site/styles.css and test/style.test.js. I added tests for the plain body, pill buttons with a thick navy border, rim and gloss over a solid colour, contrast at both gradient ends, and pressed and disabled states that look different. Please run `node --test`: Bash was disabled here, so I only checked the existing tests by reading them against the new CSS. No rendered picture was made, so gloss at small sizes and the highlight streak against label text are still unchecked.

### T-048 Draw "It's X" in chunky rounded lettering like the logo
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: bug
- blocked-by: T-047
- branch: task/T-048-draw-it-s-x-in-chunky-rounded-lettering
- model: default
- last-run: 2026-12-08 02:05 · awaiting-review · run 140

Goal: The result line reads in puffy, bouncy letters with a navy outline, a thin rim, glossy blue fill and a white highlight, looking the same on every phone.
Done when: The driver's node --test run passes, with a new test/lettering.test.js showing: every character used by "It's …" and by every name at every shade level in site/js/palette.js has a glyph; the element's text content stays exactly the plain sentence (so screen readers and checks read it); an unknown character falls back to plain text; showing the same text again does not rebuild the drawing. test/recipe.test.js covers that pm/recipes/phone-check.py writes the result line through the same function.
Notes: Owner (Q-7): the logo is the style reference; the project visual style asks for puffy lettering on the result line. No font files can be added, so draw the letters as inline SVG from a small stroke alphabet of our own: a new site/js/lettering.js with glyphs as simple centre-line paths, drawn with thick round caps and joins in layers (navy outline, thin cream rim, blue fill, thin white highlight offset up and left), each letter tilted or shifted a little by a fixed, repeatable amount. Keep letter shapes plain and very readable; the colour name matters more than the bounce. Tunables (weights, colours, bounce) in one place.
site/js/app.js writes #reading with textContent; route it through the new function. Keep the real sentence in a visually hidden span and mark the SVG aria-hidden with no text nodes. #reading is aria-live, so do not rewrite it when unchanged. The line must not grow taller than now, and the longest name must fit 360px width (scale down or wrap between words). pm/recipes/phone-check.py also sets #reading textContent in several places: use the new function there. Tests run under node without a DOM library: keep glyph and path building pure and testable. test/style.test.js limits which files the page loads and bans inline style attributes in the HTML; no change to either should be needed. No scratch files. Merges go live.

Report: The "It's X" line is now drawn in puffy, bouncy letters like the logo: navy outline, cream rim, glossy blue fill and a white highlight, with a small fixed tilt on each letter. Screen readers still get the plain sentence, and the phone check writes the line the same way the page does. Not yet run or seen on a screen.

New site/js/lettering.js holds GLYPHS (centre-line paths: A–Z, a–z, ' ’ … . -), LETTERING (all tunables), layoutText, letteringSvg, letteringMarkup and writeLettering(element, text). The markup is a visually hidden span with the escaped sentence plus an aria-hidden SVG with no text nodes. A character with no glyph sets textContent instead. A WeakMap skips rewriting unchanged text. app.js showName goes through writeLettering. styles.css: .reading gets position: relative and align-self: stretch; new rules for .reading .lettering (block, max-width 100%, so long names scale down) and .visually-hidden. The SVG height attribute is 1.2em, equal to the line-height, so the line keeps its height. phone-check.py: SET_LONGEST_TEXTS, SET_MEASURING and END_MEASURING import ./js/lettering.js and call writeLettering. The wait for a name still reads textContent. Tests: new test/lettering.test.js; a new case in test/recipe.test.js; test/app.test.js passes the real writeLettering with a stand-in element whose innerHTML setter updates textContent. AGENTS.md layout table lists the new module (required by agents.test.js). I had no shell, so `node --test` has not been run here; the driver's run is the first check. Look needs checking at phone size in phone-check/page-shots pictures (home-*, longest-*, measuring-*): small bowls in e/a/g rely on navy gaps between blue strokes, and capitals are about 18px versus about 21px for the old bold text because the line height is fixed.

### T-049 Say "Not sure" and how to measure better when one pale surface fills the view
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 4.1
- branch: task/T-049-say-not-sure-and-how-to-measure-better-w
- model: default
- last-run: 2026-12-08 02:14 · awaiting-review · run 142

Goal: When one light, weakly tinted surface fills the view and the tint could be the light's, the page still says "It's X", says it is not sure, and tells how to get a better answer.
Done when: The driver's node --test run passes, with test/confidence.test.js showing, on pipeline readings of views filled by one surface: reason 'plain' for white under warm light, white under pink light and a pale pink surface under neutral light; white under cool or greenish light is either named White or judged 'plain'; no 'plain' for white or grey under neutral light, a strong red or blue, a dark navy, a pale object in a varied view, or a calibrated reading. The 'plain' reason has a hint text within the existing length limit.
Notes: Owner (Q-6): when unsure, still say "It's X" and add a short not-sure hint with ways to measure better.
Edit site/js/confidence.js, site/js/config.js and tests. site/js/app.js should need no change (it shows CONFIG.hint.texts[reason]).
Add reason 'plain', checked before 'light'. It fails only when all hold: not calibrated; illuminantReliability below confidence.lightTrusted; OKLab lightness of reading.colour at least a new tunable (start 0.6); largest over smallest linear channel at most a new tunable (start 2.2); and the name differs from the name of a grey with the same luminance at the same shade level. Put the tunables in CONFIG.confidence and update the check-order comment.
Hint text: 'Not sure. Show more colours around it.' Also change CONFIG.calibrationPage.step to 'Box a different white or grey thing', so people do not calibrate on the thing they are asking about. Wording is provisional.
Test scenes: linear surface 0.8 for white; warm cast [1.2,1,0.75], cool [0.75,1,1.2], greenish [0.75,0.95,0.7]; white under pink light and pale pink are linear [0.7,0.45,0.5] (as in pm/recipes/accuracy-report.mjs).
Existing tests to keep meaningful: test/confidence.test.js lists the ratio keys; it and test/calibration.test.js search for a colour whose reason must be 'light', which the new earlier check could take over, so narrow those searches rather than weaken the assertions. Do not edit pm/recipes/accuracy-report.mjs (a following task does). No scratch files. Merges go live.

Report: When one pale, weakly tinted surface fills the view, the page still names it but now says it is not sure and suggests showing more colours around it. The calibrate prompt now asks for a different white or grey thing. Not run locally: the driver's test run is the first check.

site/js/confidence.js: new exported looksLikeTintedWhite() and reason 'plain' (ratio 0/1) checked after 'unsteady' and before 'light'. It needs: not calibrated; illuminantReliability < lightTrusted; OKLab L >= plainLightness (0.6); max/min linear channel <= plainRatio (2.2); and a name different from that of a grey with the same Rec.709 luminance, using the same level and noise. The check-order comment is updated. site/js/config.js: confidence.plainLightness and confidence.plainRatio; hint.texts.plain 'Not sure. Show more colours around it.' (38 characters); calibrationPage.step 'Box a different white or grey thing'. test/confidence.test.js: three new pipeline-scene tests (plain cases; cool and greenish named White or plain; seven no-plain cases including calibrated and varied view); the ratio keys and CONFIG keys lists are updated. The light-flip searches in confidence.test.js and calibration.test.js now skip colours that looksLikeTintedWhite accepts, and their assertions are unchanged. No shell was available, so no tests were run here; the driver's node --test is the only verification. Most likely failure: white under warm light (linear [0.96,0.8,0.6], OKLCH C about 0.042, close to the neutral limit of about 0.036) could be named White, which would fail the first plain test. pm/recipes/accuracy-report.mjs and app.js are unchanged.

### T-050 Check that following the advice names pale and white surfaces correctly
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 4.2
- blocked-by: T-049
- branch: task/T-050-check-that-following-the-advice-names-pa
- model: default
- last-run: 2026-12-08 02:39 · awaiting-review · run 158

Goal: The made-up scene report covers pale and white surfaces under coloured light and shows what Fuible says at first and after following the advice, with the right name after it.
Done when: The driver's node --test run passes, with test/accuracy.test.js showing, for white under warm, cool, pink and greenish light and for pale pink and light blue surfaces under neutral light, each filling the view: the first result is the expected name or is judged unsure as 'plain'; with the surface covering about 0.3 of a varied view under the same light, the expected name; after calibrating against a different white or grey surface under the same light, the expected name on the full view.
Notes: Edit pm/recipes/accuracy-report.mjs and test/accuracy.test.js; the report prints the first result and both after-advice names for these cases. Use the real pipeline, calibrationFrom and judgeConfidence. Make the calibration reference about linear 0.5, so a warm cast does not clip it. Pale pink and white under pink light stay one identical-pixel pair at first sight.
Do not loosen an assertion to make it pass. If a remedy does not give the expected name, fix it through tunables in site/js/config.js while keeping the other tests passing; if it cannot be fixed that way, say which case and why in your report. No scratch files. Merges that change site/ go live.
Review fixes 2026-12-08 02:21:
1. Keep the six HARD_CASES and their assertions unchanged, including white-pink under the brighter PINKISH light as the normal-brightness case. This replaces the evaluator's suggestion to change that case to PINK_LIGHT.
2. In pm/recipes/accuracy-report.mjs add a separate exported list of dim-light known limits, run the same three ways as HARD_CASES: 'white-pink-dim' (target [1,1,1], cast PINK_LIGHT, the identical-pixel partner of pale pink) and 'white-greenish-dim' (target [0.85,0.85,0.85], cast [0.75,0.95,0.7]). Each has expected 'White' and a limit text saying that calibrating and light correction remove the colour of the light but not its dimness, so a white in dim light can read as Grey. The report prints their three results marked KNOWN LIMIT.
3. In test/accuracy.test.js add tests for the dim list: its ids are those two, each has a non-empty limit text, each of the three results has a name, and the first result is White or is unsure with reason 'plain'. Do not assert that the after-advice names are White. If the greenish dim case's first result is neither, report the actual result in its limit text and assert only that a name came back for that case.
4. No site/ changes are needed for these two additions. No scratch files.
Review fixes 2026-12-08 02:38:
1. In pm/recipes/accuracy-report.mjs, give only the 'pale-pink-neutral' and 'light-blue-neutral' entries of HARD_CASES two extra fields: partialNow ('Purple' for pale pink, 'Grey' for light blue) and a non-empty partialLimit text saying that with about 0.3 of a varied view the light correction changes this pale surface's own tint, so following the advice names it wrongly (open problem, to be fixed later). Keep their expected names, targets, casts, order and seeds unchanged. Pass both fields through to the results, and have the report print 'KNOWN LIMIT: <text>' on those two rows.
2. In test/accuracy.test.js, for a case with partialNow assert that the 0.3 result equals partialNow; for every other case keep asserting that it equals expected. Add a test that exactly 'pale-pink-neutral' and 'light-blue-neutral' carry partialNow, each with a non-empty partialLimit. Keep the first-result and after-calibrating assertions unchanged for all six cases, and name the test titles so they do not claim the two limited cases get the right name from more surroundings.
3. Do not change anything under site/. The after-calibrating assertion for these two cases has not been reached by any run yet, because the earlier assertion failed first; leave it as it is. No scratch files.

Report: Pale pink and light blue are now marked in the report as known limits: when the surface covers about 0.3 of a varied view, Fuible names them Purple and Grey, and the report prints "KNOWN LIMIT" with the reason on those rows. The tests now check that those two cases give today's wrong names, and every other case still must give the right name. I couldn't run the tests, so whether the after-calibrating names for these two are right will only show in the driver's run.

Edited pm/recipes/accuracy-report.mjs and test/accuracy.test.js only. Nothing under site/ was changed and no scratch files were made.

Where the whole task stands:
- HARD_CASES still has the same six cases (white under warm, cool, PINKISH and greenish light; pale pink and light blue under neutral light), in the same order with the same seeds, targets, casts and expected names. Each is read three ways through the real pipeline: filling the view (judged with classifyColour and judgeConfidence), covering 0.3 of a varied view, and after calibrating with calibrationFrom on a grey reference at linear 0.5 under the same light.
- DIM_LIMITS ('white-pink-dim', 'white-greenish-dim') are reported as KNOWN LIMIT. The tests require only that each of the three results gives a name and that the first result is White or unsure as 'plain'. 'white-pink-dim' has the same pixels and the same first result as pale pink.

This round's changes:
- 'pale-pink-neutral' now carries partialNow 'Purple' and 'light-blue-neutral' carries partialNow 'Grey'. Each also has a partialLimit text: with about 0.3 of a varied view, the light correction changes this pale surface's own tint, so following the advice names it wrongly (open problem, to be fixed later). Both fields are passed through to runHardCases() results, and the report prints `| KNOWN LIMIT: <text>` on those two rows.
- Tests: the 0.3-view assertion is now `partial.name === (partialNow ?? expected)`. A new test checks that exactly those two ids carry partialNow, that each has a non-empty partialLimit, and that both fields come through to the results. Test titles for the two limited cases now read "more surroundings give Purple/Grey (known limit, expected Pink/Blue)". The first-result and after-calibrating assertions are unchanged for all six cases.

Verification: not run. This session had no shell, so the `node --test` result comes from the driver's run. The after-calibrating assertion for 'pale-pink-neutral' and 'light-blue-neutral' (expected Pink and Blue) is reached for the first time in that run. If it fails, the failure message gives the actual name, and it needs an owner decision under the "do not loosen" rule. One explicit mention: the partialLimit text is built by a small helper, partialLimitText, in the same file; it's a hoisted function declaration, so the const can use it.

### T-051 Make the "It's X" letters solid and swollen like the logo
- status: done
- approved: yes
- review: check
- purpose: bug
- branch: task/T-051-make-the-it-s-x-letters-solid-and-swolle
- model: default
- last-run: 2026-12-08 02:25 · awaiting-review · run 155

Goal: The result line reads as solid, glossy royal-blue letters with a navy outline and a top-left highlight, not as hollow outlines with a pale middle.
Done when: The driver's node --test run passes, with test/lettering.test.js showing that the blue fill covers most of each letter's total stroke width (at least two thirds), that the cream rim and white highlight are thin beside it, and that the highlight sits up and left.
Notes: Art director review (Dec 8) against the owner's logo (Q-7): the line looks lighter and hollow compared with the logo's solid letters.
Tune LETTERING in site/js/lettering.js. Suggested start: widths.fill 3.0, rim 0.2, outline 0.55, core 2.4, highlight 0.35; adjust offsets so the highlight stays inside the blue. If the cream rim still reads as a pale middle or halo, make it thinner. Keep the inner holes of a, e, o and B open and neighbouring letters from merging (raise tracking if needed). Long names must still fit on one line, and the line height stays 1.2em. Layers stay widest first. No font files, no scratch files. Merges go live.

Report: I made the "It's X" letters thicker and solid: a wide royal-blue fill, a thin cream rim and a thin white highlight toward the top-left. I couldn't run the tests here, so none of this is checked yet.

In `site/js/lettering.js` I set the fill to 3.0, rim 0.2, outline 0.5, core 2.4 and highlight 0.35. I used outline 0.5 instead of the suggested 0.55 so the fill is 0.68 of the total stroke width. At 0.55 it would be exactly two thirds, which is too close to the limit. Tracking goes from 4 to 5, because the wider strokes would otherwise overlap neighbouring letters. The highlight offsets are unchanged and still sit inside the blue. I added a test in `test/lettering.test.js` for the fill share, the thin rim and highlight, the highlight position, and tracking against stroke width. The driver's `node --test` run needs to confirm everything passes. The main risk is the "longest name fits 360px" test, since tracking 5 widens the drawing. If it fails, lower tracking to about 4.6 (it must stay above 4.4). I did not check by eye that the holes in a, e, o and B stay open. A picture would settle that.

### T-052 Stop a pale surface's own tint from renaming it once more colours are in view
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 4.2
- blocked-by: T-050
- branch: task/T-052-stop-a-pale-surface-s-own-tint-from-rena
- model: default
- last-run: 2026-12-08 02:51 · awaiting-review · run 161

Goal: Following 'Show more colours around it' no longer turns pale pink into Purple or light blue into Grey, and when the pale surface itself could be skewing the light estimate the page says so and suggests calibrating.
Done when: The driver's node --test run passes, with: test/accuracy.test.js asserting that pale pink and light blue covering 0.3 of a varied view are named Pink and Blue (any T-050 partialNow/partialLimit exceptions removed), that the four normal-brightness white cases still give White, and that a white surface under neutral light amid warm-leaning surroundings is still White; test/pipeline.test.js or test/illuminant.test.js covering the surroundings-only estimate, including none when the surroundings are not varied; test/confidence.test.js covering the 'surface' reason, including never when calibrated; test/app.test.js showing the page's name, corrected colour box, RGB text and hint all follow the same chosen colour.
Notes: Cause (hand calculation, not run): the Shades of Gray estimate in site/js/illuminant.js includes the measured surface, so a pale bright surface covering 0.3 of the view pulls the estimate towards its own tint and is partly corrected away. Changing p alone does not fix both cases.
Design:
1. Keep today's estimate, reliability and gains as they are (call the result A).
2. Also estimate the light from the surroundings only: leave out frame pixels whose chromaticity is close to the box's measured linear colour. Do this only for a weakly tinted box colour (largest over smallest linear channel at most a tunable, start 2.2) that is neither near-black nor clipped. Offer this second colour (B) only when A's reliability is above 0 and the remaining pixels are enough and varied (reuse usedLow and dominanceHigh on the remainder). Apply it with A's reliability. Combine over the frame window like the first estimate. Start the chromaticity distance at 0.03, in config.js.
3. One small pure function picks what is shown: A, except when B names differently from A AND B's name equals the name of the observed (uncorrected) colour, then B. The name depends on the shade level, so pick per level. app.js (name, RGB text, corrected box, hint) and pm/recipes/accuracy-report.mjs both use this function.
4. Whenever A and B name differently, judgeConfidence returns unsure with a new reason 'surface', checked after 'unsteady' and before 'plain'. Never when calibrated. Hint text (provisional, in config.hint.texts): 'Not sure. Calibrate on white or grey.' The Calibrate button must show with it.
Readings without B (existing tests, flashlight results) behave exactly as before. Do not loosen existing assertions; updating lists of reason or config keys is fine. If an expected name cannot be reached with this design and its tunables, say which case and why in your report. Merges that change site/ go live. No scratch files.

Report: Following "Show more colours around it" should now name pale pink as Pink and light blue as Blue. When light estimated with and without the pale surface gives different names, the page now says "Not sure. Calibrate on white or grey." and offers Calibrate. Tests were written but not run (no shell), and all evidence is made-up scenes; a white in dim light can still read Grey after calibrating.

Code: site/js/illuminant.js adds estimateSurroundings, sharing a scan helper with estimateIlluminant, whose numbers are unchanged. site/js/pipeline.js gives reading.alternative ({colour, noise, gains}) and chooseReading(reading, level). site/js/confidence.js adds reason 'surface' after 'unsteady' and before 'plain', never when calibrated. site/js/config.js adds illuminant.surroundingsRatio (2.2), illuminant.surroundingsDistance (0.03) and hint text 'surface'. site/js/app.js keeps lastMeasured and chooses per level for the name, lower half, RGB text and hint; held comparison results get no alternative. pm/recipes/accuracy-report.mjs drops partialNow/partialLimit, uses chooseReading, and adds SURROUNDINGS_CASES / runSurroundingsCases (white, neutral light, warm-leaning surroundings, 0.3 of the view).
Tests: test/pipeline.test.js, test/confidence.test.js, test/app.test.js (harness gets chooseReading and lastMeasured; the import regex now expects chooseReading) and test/accuracy.test.js; T-050 exceptions removed.
Not run: driver must run `node --test`. Hand calculation for the 0.3 view: the usual estimate is pinkish (gains about [0.92, 1.03, 1.02]) and gives Purple; the surroundings-only estimate is neutral within about 0.1%, so the colour stays the camera's Pink. Pink beats Purple by only about 0.006 in OKLab, the tightest margin. The new assertion that pale pink and light blue at 0.3 come out unsure with reason 'surface' follows from the design (the shown and other names differ).
The surface hint can also appear for white cases at 0.3 of a view whenever the two estimates disagree; only names are asserted there.

