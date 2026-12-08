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

### T-025 Real-phone check of the neutral thresholds
- status: proposed
- approved: no
- purpose: backlog

Goal: photograph greys, blacks under dim light, navy and dark green clothes and pale colours, then adjust CONFIG.classify
Notes: Proposed by the agent working on T-019 (run 52).
Why not now: needs a real device and photos; no real-light data exists yet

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

### T-034 Flashlight tint under a locked camera
- status: proposed
- approved: no
- purpose: backlog

Goal: measure or set how the flashlight's colour looks with white balance locked (for example, lock at a colour temperature near the flashlight's), so off/on results are not tinted by the flashlight itself
Notes: Proposed by the agent working on T-033 (run 79).
Why not now: needs a real phone, and choosing between the approaches is a design decision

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
- status: awaiting-review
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

