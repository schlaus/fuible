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
- status: running
- approved: yes
- review: check
- deliverable: code
- purpose: goal 4.2
- branch: task/T-053-say-not-sure-when-a-light-grey-could-be
- model: default
- last-run: 2026-12-08 03:43 · running on heze · run 166

Goal: On made-up scenes, white under dim pink light ends as 'Grey' and marked sure, both after showing more surroundings and after calibrating. Light correction removes the colour of the light but not its dimness, so keep the name and mark it unsure, with more light or the flashlight as the way forward.
Done when: The driver's checks pass with tests showing: (1) in test/accuracy.test.js, both DIM_LIMITS cases end either White or unsure for the 0.3-of-a-varied-view and the after-calibrating results, and white-pink-dim is unsure with reason 'dim' in both; (2) in test/confidence.test.js, 'dim' does not fire for a mid grey (linear about 0.2) under a strong warm or cool correction, for a light grey with gains near 1, for a White or non-neutral name, or for a held comparison reading, and does fire for a calibrated light grey with a strong correction; (3) in test/app.test.js, the flashlight offer shows for a 'dim' hint while calibrated (torch available and off) and stays hidden while calibrated for other reasons; (4) the existing hard-case, surroundings and scene assertions are unchanged and pass.
Notes: Design:
- site/js/confidence.js: add a reason 'dim', ordered after 'plain' and before 'light'. It fires when all hold: the classification is neutral; its name is in a configured list ('Grey', 'Light grey'); the OKLab lightness of reading.colour is at least a configured limit (start 0.7); the applied gains (reading.stats.gains) have largest/smallest at least a configured ratio (start 1.25), meaning a coloured cast was removed. It applies to calibrated and uncalibrated readings. Missing gains count as no cast. Update the header comment and the reason type.
- site/js/config.js: put the three values under CONFIG.confidence and add hint.texts.dim = 'Not sure. Try more light.' (reuses the existing wording).
- site/js/app.js showOffer: for the 'dim' reason only, show the flashlight offer even while calibrated (tapping it already drops the calibration, and calibrating cannot fix dimness). Keep the other conditions (torch available, off, nothing held).
- site/js/app.js heldReading: a flashlight comparison result must not get 'dim' (its stats.gains are the live estimate's, not the shown colour's). Mark it explicitly, for example stats.compared = true, and skip the check for it.
- pm/recipes/accuracy-report.mjs: keep the DIM_LIMITS limit text (the name can still be Grey); adjust its comment if needed. judged() already passes the chosen reading, including stats.gains.
- Names and the camera, correction and calibration maths do not change. All evidence is made-up scenes; the limits are starting values.

