# Board

## Guidelines
<!-- Owner-only. Agents and the driver never modify this section. -->

## Tasks

### T-023 Measure frame-processing cost on a phone
- status: proposed
- approved: no
- purpose: backlog

Goal: shows whether handling every camera frame keeps the page smooth or whether frames need thinning
Notes: Proposed by the agent working on T-021 (run 51).
Why not now: needs a real device and timing

### T-034 Flashlight tint under a locked camera
- status: proposed
- approved: no
- purpose: backlog

Goal: measure or set how the flashlight's colour looks with white balance locked (for example, lock at a colour temperature near the flashlight's), so off/on results are not tinted by the flashlight itself
Notes: Proposed by the agent working on T-033 (run 79).
Why not now: needs a real phone, and choosing between the approaches is a design decision

### T-037 Make the logo file smaller
- status: proposed
- approved: no
- review: check
- purpose: backlog
- model: default

Goal: The page would load faster on a phone, with the logo looking the same.
Done when: The logo file is a fraction of its current 1.4 MB and looks the same at the size shown on the page.
Notes: site/svg/fuible-logo.svg is a traced vector file. Simplifying it or shipping a PNG or WebP at display size would both work.
Why not now: Noticed while planning your logo request; the request does not need it.

### T-053 Say not sure when a light grey could be a white in dim coloured light
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 4.2
- branch: task/T-053-say-not-sure-when-a-light-grey-could-be
- model: default
- last-run: 2026-12-08 04:01 · awaiting-review · run 169

Goal: On made-up scenes, white under dim pink light ends as 'Grey' and marked sure, both after showing more surroundings and after calibrating. Light correction removes the colour of the light but not its dimness, so keep the name and mark it unsure, with more light or the flashlight as the way forward.
Done when: The driver's checks pass with tests showing: (1) in test/accuracy.test.js, both DIM_LIMITS cases end either White or unsure for the 0.3-of-a-varied-view and the after-calibrating results, and white-pink-dim is unsure with reason 'dim' in both; (2) in test/confidence.test.js, 'dim' does not fire for a mid grey (linear about 0.2) under a strong warm or cool correction, for a light grey with gains near 1, for a White or non-neutral name, or for a held comparison reading, and does fire for a calibrated light grey with a strong correction; (3) in test/app.test.js, the flashlight offer shows for a 'dim' hint while calibrated (torch available and off) and stays hidden while calibrated for other reasons; (4) the existing hard-case, surroundings and scene assertions are unchanged and pass.
Notes: Design:
- site/js/confidence.js: add a reason 'dim', ordered after 'plain' and before 'light'. It fires when all hold: the classification is neutral; its name is in a configured list ('Grey', 'Light grey'); the OKLab lightness of reading.colour is at least a configured limit (start 0.7); the applied gains (reading.stats.gains) have largest/smallest at least a configured ratio (start 1.25), meaning a coloured cast was removed. It applies to calibrated and uncalibrated readings. Missing gains count as no cast. Update the header comment and the reason type.
- site/js/config.js: put the three values under CONFIG.confidence and add hint.texts.dim = 'Not sure. Try more light.' (reuses the existing wording).
- site/js/app.js showOffer: for the 'dim' reason only, show the flashlight offer even while calibrated (tapping it already drops the calibration, and calibrating cannot fix dimness). Keep the other conditions (torch available, off, nothing held).
- site/js/app.js heldReading: a flashlight comparison result must not get 'dim' (its stats.gains are the live estimate's, not the shown colour's). Mark it explicitly, for example stats.compared = true, and skip the check for it.
- pm/recipes/accuracy-report.mjs: keep the DIM_LIMITS limit text (the name can still be Grey); adjust its comment if needed. judged() already passes the chosen reading, including stats.gains.
- Names and the camera, correction and calibration maths do not change. All evidence is made-up scenes; the limits are starting values.
Review fixes 2026-12-08 04:00:
1. In test/confidence.test.js, in the test 'every reason judgeConfidence can return has a short hint text', correct only the expected list in the assertion on the sorted reasons: 'dim' sorts before 'glare', so it must read ['close', 'dark', 'dim', 'glare', 'light', 'mixed', 'plain', 'surface', 'unsteady']. Leave the assertion on the checking order (the unsorted list) and all code under site/ unchanged.

Report: Fuible now says "Not sure. Try more light." when a light grey could really be a white in dim coloured light, both after showing more surroundings and after calibrating, and it offers the flashlight even when calibrated. This round fixed one wrong expected list in a test. The tests have not been run here, and all evidence comes from made-up scenes.

Review fix (this round): in test/confidence.test.js:403 (the test 'every reason judgeConfidence can return has a short hint text'), the expected sorted list now puts 'dim' before 'glare': ['close', 'dark', 'dim', 'glare', 'light', 'mixed', 'plain', 'surface', 'unsteady']. The checking-order assertion and all code under site/ are unchanged.
Whole task as it stands (from the earlier run already on this branch):
- site/js/confidence.js has a new reason 'dim', checked after 'plain' and before 'light'. It fires only when all of these hold: the classification is neutral; the name is 'Grey' or 'Light grey'; the OKLab lightness of the colour is at least 0.7; and the largest applied gain divided by the smallest is at least 1.25. It works for calibrated and uncalibrated readings. Missing gains count as no cast, and readings marked stats.compared are skipped.
- site/js/config.js: the three limits are under CONFIG.confidence, and hint.texts.dim = 'Not sure. Try more light.'
- site/js/app.js: for 'dim' only, showOffer shows the flashlight offer even while calibrated (the torch must be available and off, and nothing held). heldReading marks flashlight comparison results with stats.compared = true.
- pm/recipes/accuracy-report.mjs: the DIM_LIMITS limit text is kept.
- Tests cover the done-when items in test/accuracy.test.js, test/confidence.test.js and test/app.test.js. The existing hard-case, surroundings and scene assertions are unchanged.
Verification still needed: the driver's checks (node --test), including the corrected sorted-reasons assertion. Limits: made-up scenes only, and dim white can still be named Grey (now marked unsure). The limits 0.7 and 1.25 are starting values.

### T-054 Add a check mode that records what Fuible says about real things
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: goal 5.1
- branch: task/T-054-add-a-check-mode-that-records-what-fuibl
- model: default
- last-run: 2026-12-08 10:08 · awaiting-review · run 176

Goal: With ?check on the page address, the owner can save what Fuible said about a thing, say what colour it really is, and copy all saved results as text. The text holds enough numbers to reproduce each name and not-sure hint in a test. Without ?check the page is unchanged.
Done when: The driver's checks pass with new tests in test/check.test.js showing: (1) a record built from a pipeline reading, formatted and parsed back, replays to the same name and hint reason, for a sure colour, a reading with an alternative light estimate, a calibrated reading and a held flashlight-comparison reading; (2) without ?check nothing is added to the page; (3) with a fake document and storage, Record keeps the reading as it was at the tap even if later readings differ, choosing the true colour saves it, saved results survive a reload, and Copy writes the report or shows it as selectable text when the clipboard fails; (4) no module in site/js makes a network request. Existing tests in test/app.test.js, test/page.test.js and test/agents.test.js pass.
Notes: Design:
- New module site/js/check.js holds everything: the record, the text format and its parser, a replay function (chooseReading, then classifyColour, then judgeConfidence), and the controls. It creates its own elements, so index.html stays as it is for normal visitors.
- site/js/app.js: only a small hook, active when the address has ?check, passing a getter for the current state (lastMeasured, level, shown hint reason, camera state). test/app.test.js runs parts of app.js's source against fakes and forbids storage use there, so keep the hook minimal and all storage in check.js.
- Flow: 'Record' (disabled while there is no reading) freezes the snapshot, then asks 'What is it really?' with the 11 base colour names, an optional short name for the thing, and Cancel. Show how many are saved, with Delete last, Clear all and Copy results. Keep saved results in localStorage, tolerating it being unavailable.
- Record the reading BEFORE chooseReading: observed, colour, noise, alternative (colour, noise, gains) and every stats field including calibrated and compared. Add level, shown name, shown hint reason, true colour, thing, torch on and available, whether the camera can be locked, and the video track's facing mode, white balance, colour temperature, exposure and ISO settings when reported. Header: format version, date, browser user agent.
- Keep at least 4 significant digits so a replay does not flip a borderline result. One compact line per record, so a dozen fit in one pasted message.
- No pictures or pixel arrays in the report, and no network requests: the About text promises camera pictures are not sent anywhere.
- Use the page's existing button style; it must be usable at 360x640 (scrolling is fine).
- pm/recipes/phone-check.py: also take a 'check-<size>' picture of the page opened with ?check and one result saved, leaving the existing pictures as they are.
- Add site/js/check.js to the layout table in AGENTS.md.
- The site is live: do not change names, correction maths or hints in this task.

Report: Opening Fuible with ?check now adds a check-mode section below the shade buttons. There the owner can record what Fuible said about a thing, pick what colour it really is (optionally naming the thing), and copy all saved results as text to paste into a message. Without ?check the page looks and behaves the same as before. The copied text has the numbers needed to replay each name and not-sure reason in a test. It contains no pictures, and nothing is sent anywhere automatically.

Nothing here has been run: I had no shell. The driver should look at test/check.test.js (new) and at test/app.test.js, test/page.test.js, test/agents.test.js, test/style.test.js and test/recipe.test.js, which read the files I changed.

What was built:
- New site/js/check.js:
  - `snapshot(state)` records the reading as measured, before chooseReading. That covers observed, colour, noise, the alternative (colour, noise, gains) and all stats including calibrated and compared. It also records level, shown name, shown hint reason, the reason judged at the tap, true colour, thing, torch on and available, whether the camera can be locked, and the track's facing mode, white balance, colour temperature, exposure mode, exposure time, exposure compensation and ISO when reported.
  - Numbers are kept to 6 significant digits.
  - `formatReport` writes a header line ("fuible-check 1 <ISO date> <user agent>") followed by one compact JSON line per result. The keys are documented at the top of the file.
  - `parseReport` reads a pasted report back and skips stray lines.
  - `toReading` and `replay` run chooseReading, then classifyColour, then judgeConfidence.
  - `startCheck` returns null and touches nothing (no elements, storage or timers) unless the address has ?check.
  - The controls: Record (disabled with no reading; refreshed every 250 ms), then "What is it really?" with the 11 base names, an optional thing name of up to 40 characters, and Cancel. Below that: a saved count, Delete last, Clear all (asks first), and Copy results.
  - Results are kept in localStorage. If storage is blocked or full, they are kept in memory for the visit only.
  - If the clipboard fails, the report appears in a read-only, pre-selected text box.
- site/js/app.js: only a static import and one `startCheck({ search: location.search, state: () => ({ measured: lastMeasured, level, hintReason, camera }) })` call before start(). No storage code is in app.js.
- site/styles.css: `.check button` uses the cream pill buttons from the offers row (same press and disabled states). The section is separated by a dashed navy line. `.check [hidden]` keeps hidden rows hidden.
- pm/recipes/phone-check.py: a separate pass at each size opens ?check, waits for Record, records "paper" as White, checks that the controls fit the width, and saves a full-page `check-<size>.png`. The existing pictures are unchanged.
- AGENTS.md: added a layout row for site/js/check.js.

Tests in test/check.test.js:
- Format, parse and replay give the same name and reason for a sure colour, a reading with an alternative light estimate, a calibrated reading, a held flashlight-comparison reading, and a sweep of pale, borderline readings at levels 1–3.
- Without ?check, no elements, storage or timers are used. The app.js hook is checked by reading its source, and index.html is checked to be unchanged.
- With a fake document, storage and clipboard: Record keeps the reading from the tap even when later readings differ; Cancel saves nothing; results survive a reload; Delete last and Clear all work; blocked storage still works for the visit; Copy writes the report, and when the clipboard fails or is missing the report is shown as selectable text.
- No module in site/js uses fetch, XHR, WebSocket, sendBeacon, EventSource, image loads, sharing or navigation.
- The recipe takes the check-<size> picture.

Possible test risk: the sure-colour test picks the first of four strong synthetic colours that is judged sure. If none is, that test fails and needs a different colour.

No pictures yet: run page-shots after the merge and look at check-360x640.png in particular. The button labels are provisional wording (`LABELS` in check.js).

### T-055 Make three 1950s style mock-ups of the page for the owner to pick from
- status: done
- approved: yes
- review: check
- deliverable: code
- purpose: bug
- branch: task/T-055-make-three-1950s-style-mock-ups-of-the-p
- model: default
- last-run: 2026-12-08 10:18 · awaiting-review · run 179

Goal: Three clearly different, internally coherent stylized-1950s versions of the main screen exist as mock pages outside site/, with a recipe that photographs them to a picture branch. The owner picks one before the live page is restyled.
Done when: The driver's checks pass a new test/mocks.test.js showing: the three mock pages exist and each has the logo, the shared camera scene, the split centre box, "It's Blue", the RGB line, the four control buttons and the footer links with the same wording as site/index.html; recipes.json has a style-mocks entry (contti, bash, effect repo-branch, branch shots/mocks, outputs shots/mock-*.png); the recipe script refuses a branch not starting with shots/. test/recipe.test.js passes. Nothing under site/ changes.
Notes: Why: the owner said (Q-8) the live look reads as an early-1990s website, not stylized 1950s, and should be clearer and more coherent. Original request (Q-1): neo-retro 50s with a quirky twist.

Files: pm/mocks/fifties/diner.html, advert.html, gadget.html, a shared scene.svg; pm/recipes/style-mocks.sh and style-mocks.py; an entry in pm/recipes/recipes.json; test/mocks.test.js. Do not edit site/, AGENTS.md or phone-check.py.

The three directions, each committing fully to one visual language (palette, lettering, shapes, borders, texture, button style):
1. diner: a roadside diner or motel sign. Neon-tube or painted-sign script, boomerang and starburst shapes, chrome-trim bands, teal, cherry red and cream.
2. advert: a mid-century printed magazine advert. Flat limited inks, slightly off-register shapes, halftone or paper grain on the background only, bold condensed headline with a script accent.
3. gadget: a 1950s hand-held appliance or tester. Enamel body, speaker-grille lines, chunky keys, a dial-style result plate, restrained pastel and chrome.
Avoid what was rejected: glossy gradient pills, bevels and double outlines everywhere. The art director guide in the brief is in doubt, so don't follow its gloss or double-outline rules.

Same content and order in all three, so only the style differs: the owner's logo unchanged (site/svg/fuible-logo.svg, by relative path, slightly overlapping the top of the camera view), the square camera view with the same drawn scene of a blue everyday object, the split centre box (camera colour above, corrected below), "It's Blue", the RGB values of Blue as in site/js/palette.js, Flashlight, Switch camera, Fewer shades, More shades, About, GitHub. No new slogans, mascots or features. No tint, filter or overlay on the camera view or box.

Lettering matters most. The mock pages may load openly licensed fonts from Google Fonts (mocks only, never site/). The recipe must wait for them and fail if any declared family has no face with status 'loaded' in document.fonts, so that fallback-font pictures are never shown. Name the fonts used in your report.

Recipe: Playwright as in pm/recipes/logo-render.py, viewport 390x844 at device scale 2, one picture per mock (shots/mock-diner.png, mock-advert.png, mock-gadget.png), failing if a page scrolls at that size. Push only those pictures to PM_RECIPE_BRANCH the way pm/recipes/page-shots.sh does.

Report: Made three 1950s-style mock-ups of the main screen (diner sign, magazine advert, hand-held tester) for the owner to pick from, plus a recipe that photographs them. The live page is unchanged; the tests and the pictures have not been run or looked at yet.

|
  Files:
  - pm/mocks/fifties/{diner,advert,gadget}.html and scene.svg
  - pm/recipes/style-mocks.sh and style-mocks.py
  - style-mocks entry in pm/recipes/recipes.json
  - test/mocks.test.js
  Nothing under site/ changed.

  Fonts (Google Fonts, mocks only):
  - diner: Yellowtail (Apache 2.0), Josefin Sans (OFL)
  - advert: League Gothic, Damion, Libre Franklin (OFL)
  - gadget: Grand Hotel, Michroma (OFL)

  Verification: I had file tools only. Checks to run are test/mocks.test.js and test/recipe.test.js, then the style-mocks recipe on contti, which needs internet access for the fonts. Layout at 390x844 was estimated by hand. The recipe fails, and pushes nothing, on a missing font, a broken image or a scrolling page. The pictures should be looked at before the owner sees them, especially the logo overlap, the label fit on the buttons and the decoration around the logo.

  Mock limits:
  - The camera view is a drawn blue mug, not a camera frame.
  - The box colours are fixed: camera rgb(38,52,206) above, palette Blue rgb(0,0,255) below. "RGB 0, 0, 255" is the palette's first Blue reference.
  - Only the normal state is drawn. The not-sure hint, flashlight and calibration offers, disabled and pressed buttons and the About popover are not designed. They would be needed when the chosen style goes to site/.

  Open choice for the owner: which of the three to take to the live page. The live page uses no downloaded fonts, so restyling it also needs a decision on whether to bundle the chosen fonts or redraw the lettering.

### T-056 Restyle the live page to the 1950s look the owner picked
- status: hold
- approved: yes
- review: check
- deliverable: code
- purpose: bug
- model: default

Goal: Give the live page the look the owner picks from the mock-ups in pm/mocks/fifties (Q-10), with the logo handled as the owner answers the glossy-versus-flat question.
Done when: site/ uses the picked look on the main page, the About popover, the not-sure hints and check mode; the camera view and centre colour box stay untinted; the page loads nothing from outside the site; node --test passes, including the existing page tests.
Notes: Do not start until the owner has both picked a look (Q-10) and answered the logo question. The Producer rewrites these notes from the two answers before releasing it, and settles how any font files get into site/, since agents cannot download them. Keep relative URLs and the current behaviour.

