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

