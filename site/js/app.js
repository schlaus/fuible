// Wiring: camera -> video -> every new frame into the measuring pipeline ->
// box fill (upper half the camera's colour, lower half the light-corrected one)
// and "It's X" (judged from the corrected colour) with that colour's RGB values
// under it, and a short hint below those when Fuible is unsure, plus flashlight, camera-switch and shade buttons. While unsure
// (not from glare) with a flashlight that is off, a button offers to switch it on.
// After any flashlight switch the next CONFIG.flashlight.settleFrames frames are
// dropped while the camera adjusts.
//
// The corrected colour is the one chooseReading (pipeline.js) picks for the
// current shade level: the usual light estimate, or the one from the
// surroundings only. The lower half, the name, the RGB text and the hint all
// use that same colour; a shade change chooses again.
//
// Calibration: while unsure, Calibrate is offered (torch or not). Once tapped the
// hint line shows the step (or why a reference was refused) and Use this / Cancel
// replace the offers until one is tapped, whatever the reading says meanwhile.
// Use this takes the reading once the frame window is full; an accepted reference
// sets the pipeline's calibration and restarts the measurement. While calibrated,
// "Calibrated" and Clear are shown. Any camera start, switch or flashlight switch
// drops the calibration. Nothing is stored beyond the page.
//
// Flashlight off/on comparison (comparison.js): where the camera can be locked
// (lockSupported), "Try with flashlight" runs the comparison instead of just
// switching the flashlight on. While it runs the hint says to hold still, the
// offers are hidden, the name waits and the display timer writes nothing; leaving
// the page aborts it. A success is held: the upper half stays the live camera
// colour, the lower half and the name show the comparison colour, judged like a
// calibrated reading. Once the live reading no longer shows the same thing, or
// before the Flashlight button, a camera switch or restart, or leaving the page,
// the hold is released (camera unlocked, flashlight left on) and the plain live
// measurement resumes. A failed unlock reopens the camera. A fallback uses the
// plain flashlight. Untested on a real phone.
//
// Two loops with separate jobs:
// - the frame loop (requestVideoFrameCallback, or a timer where that is missing)
//   only feeds frames to the pipeline;
// - the display timer (setInterval at CONFIG.sampleIntervalMs) only updates the
//   box and the reading. pm/recipes/phone-check.py clears that timer to freeze
//   the reading, so the frame loop must never write to the page.

import { CONFIG } from './config.js';
import { createCameraControl, isStreamLive, lockSupported, videoTrackOf } from './camera.js';
import { runComparison } from './comparison.js';
import { sampleRegion } from './sample.js';
import { createPipeline, chooseReading } from './pipeline.js';
import { nameColour, classifyColour, stepLevel, MIN_LEVEL, MAX_LEVEL } from './naming.js';
import { judgeConfidence, createHintHold } from './confidence.js';
import { calibrationFrom } from './calibration.js';
import { writeLettering } from './lettering.js';
import { startCheck } from './check.js';

const view = document.getElementById('view');
const video = document.getElementById('video');
const box = document.getElementById('box');
const corrected = document.getElementById('corrected');
const reading = document.getElementById('reading');
const rgb = document.getElementById('rgb');
const hint = document.getElementById('hint');
const message = document.getElementById('message');

// The on-screen box and the sampled square both come from CONFIG.boxFraction.
view.style.setProperty('--box-fraction', String(CONFIG.boxFraction));

video.muted = true;
video.playsInline = true;

// Centre box at full resolution.
const regionCanvas = document.createElement('canvas');
const regionContext = regionCanvas.getContext('2d', { willReadFrequently: true });
// Whole frame, point-sampled small for the light estimate.
const frameSize = CONFIG.illuminant.sampleSize;
const frameCanvas = document.createElement('canvas');
frameCanvas.width = frameSize;
frameCanvas.height = frameSize;
const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });

const pipeline = createPipeline(CONFIG);
const hintHold = createHintHold(CONFIG.hint.hold);

const camera = createCameraControl();
const torch = document.getElementById('torch');
const flip = document.getElementById('flip');
const offer = document.getElementById('offer');
offer.textContent = CONFIG.flashlight.offerLabel;
let busy = false;
let timer = null;
let level = CONFIG.shadeLevel;
/** The last reading as measured (or held), before chooseReading. */
let lastMeasured = null;
/** What is shown: lastMeasured with the colour chosen for the current level. */
let lastReading = null;
/** Why the shown hint says unsure, or null. */
let hintReason = null;
/** Frames still to drop while the camera adjusts to a flashlight switch. */
let settling = 0;

const calibrate = document.getElementById('calibrate');
const useReference = document.getElementById('use-reference');
const cancelCalibration = document.getElementById('cancel-calibration');
const calibratedLabel = document.getElementById('calibrated');
const clearCalibration = document.getElementById('clear-calibration');
for (const [id, text] of Object.entries(CONFIG.calibrationPage.labels)) {
  document.getElementById(id).textContent = text;
}
/** What the hint hold last gave (shown again once the calibration steps end). */
let heldReason = null;
/** Between Calibrate and Use this (accepted) or Cancel. */
let calibrating = false;
/** The hint line's text while calibrating: the step, or why a reference was refused. */
let calibrationText = '';
/** The pipeline has a calibration from this session. */
let calibrated = false;
/** AbortController of the running flashlight comparison, or null. */
let comparing = null;
/** A successful comparison outcome being shown (camera still locked), or null. */
let held = null;

// More light does not help these.
const NO_FLASHLIGHT_OFFER = new Set(['glare']);

const fewer = document.getElementById('fewer');
const more = document.getElementById('more');

const WAITING = "It's …";

/** The name (drawn in logo lettering, the plain sentence kept as the element's
 *  text) and, below it, the RGB values of the colour named (blank while waiting). */
function showName() {
  writeLettering(reading, lastReading
    ? `It's ${nameColour(lastReading.colour, level, { noise: lastReading.noise })}`
    : WAITING);
  rgb.textContent = lastReading ? rgbText(lastReading.colour) : '';
}

/** Rounded like the box fill, so the text and the lower half agree. */
function rgbText({ r, g, b }) {
  return `RGB ${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
}

/** One short hint below the name when unsure; hidden (no text) when sure or waiting.
 *  While calibrating the line shows the calibration text instead. */
function showHint(reason) {
  heldReason = reason;
  const unsure = reason ? CONFIG.hint.texts[reason] ?? '' : '';
  const text = comparing ? CONFIG.flashlight.measuringText : calibrating ? calibrationText : unsure;
  hint.textContent = text;
  hint.hidden = !text;
  hintReason = !comparing && !calibrating && unsure ? reason : null;
  showOffer();
}

/** The offers row. While the hint says unsure: Calibrate, and the flashlight if the
 *  camera has one and it is off. While calibrating: Use this and Cancel only. While
 *  calibrated: "Calibrated" and Clear (the flashlight offer is left out, since a
 *  flashlight switch drops the calibration), except for the 'dim' hint: calibrating
 *  cannot fix dimness, so the flashlight is offered (tapping it drops the
 *  calibration). While a comparison result is held, neither (it already replaces
 *  the light correction). */
function showOffer() {
  const unsure = !busy && !calibrating && hintReason !== null;
  offer.hidden = !unsure || (calibrated && hintReason !== 'dim') || held !== null
    || NO_FLASHLIGHT_OFFER.has(hintReason) || !camera.torchAvailable || camera.torchOn;
  calibrate.hidden = !unsure || calibrated || held !== null;
  useReference.hidden = !calibrating;
  cancelCalibration.hidden = !calibrating;
  calibratedLabel.hidden = !calibrated || calibrating;
  clearCalibration.hidden = !calibrated || calibrating;
}

/** Calibrate: show the step and Use this / Cancel until one is tapped. */
function startCalibration() {
  calibrating = true;
  calibrationText = CONFIG.calibrationPage.step;
  showHint(heldReason);
}

/** Use this: calibrate from the box if the reference is good, else say why. */
function useCalibration() {
  if (!calibrating) return;
  const result = pipeline.reading();
  // Only a full window of frames, so the reference has been held there a while.
  const steady = result?.stats?.frames >= CONFIG.frames.window ? result : null;
  const outcome = calibrationFrom(steady);
  if (!outcome.ok) {
    // Nothing changes; the steps stay up so the user can retry or cancel.
    calibrationText = CONFIG.calibrationPage.refused[outcome.reason] ?? CONFIG.calibrationPage.step;
    showHint(heldReason);
    return;
  }
  pipeline.setCalibration(outcome.gains);
  calibrated = true;
  calibrating = false;
  // Earlier readings used the old correction.
  resetMeasurement();
}

/** Cancel: back to how it was, calibration and measurement untouched. */
function cancelCalibrating() {
  calibrating = false;
  showHint(heldReason);
}

/** Back to the automatic light correction (Clear, or the camera or light changed). */
function dropCalibration() {
  pipeline.setCalibration(null);
  calibrated = false;
  showOffer();
}

/** Why the current name is unsure, or null when sure. */
function judgeReading(result) {
  return judgeConfidence(result, classifyColour(result.colour, level, { noise: result.noise }), { level }).reason;
}

function changeLevel(step) {
  level = stepLevel(level, step);
  fewer.disabled = level === MIN_LEVEL;
  more.disabled = level === MAX_LEVEL;
  // Which light estimate is shown can depend on the level (pipeline.js chooseReading).
  if (lastMeasured) {
    lastReading = chooseReading(lastMeasured, level);
    corrected.style.backgroundColor = fill(lastReading.colour);
  }
  showName();
}

fewer.addEventListener('click', () => changeLevel(-1));
more.addEventListener('click', () => changeLevel(1));
changeLevel(0);

function showMessage(text) {
  message.textContent = text;
  message.hidden = !text;
}

/** Forget all frames: the light or the camera changed. */
function resetMeasurement() {
  pipeline.reset();
  lastMeasured = null;
  lastReading = null;
  box.style.backgroundColor = '';
  corrected.style.backgroundColor = '';
  hintHold.reset();
  showHint(null);
  showName();
}

/** Feed the current video frame to the pipeline. Writes nothing to the page. */
function collectFrame() {
  if (video.readyState < 2) return;
  // Just after a flashlight switch the exposure is still moving.
  if (settling > 0) {
    settling -= 1;
    return;
  }
  // Read every time: rotation swaps the frame dimensions.
  const width = video.videoWidth;
  const height = video.videoHeight;
  const region = sampleRegion(width, height, CONFIG.boxFraction);
  if (!region) return;
  const { x, y, size } = region;
  if (regionCanvas.width !== size) regionCanvas.width = size;
  if (regionCanvas.height !== size) regionCanvas.height = size;
  regionContext.drawImage(video, x, y, size, size, 0, 0, size, size);
  const regionData = regionContext.getImageData(0, 0, size, size).data;

  // Nearest-neighbour so pixel values are not blended in sRGB. Set every time:
  // the property is reset whenever a canvas is resized.
  frameContext.imageSmoothingEnabled = false;
  frameContext.drawImage(video, 0, 0, width, height, 0, 0, frameSize, frameSize);
  const frameData = frameContext.getImageData(0, 0, frameSize, frameSize).data;

  pipeline.addFrame(regionData, frameData);
}

// Each start gets a new token; a callback holding an older token ends its loop
// without scheduling again, so at most one frame loop is ever active.
let loopToken = 0;

function startFrameLoop() {
  loopToken += 1;
  const token = loopToken;
  const schedule = () => {
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(step);
    } else {
      setTimeout(step, CONFIG.sampleIntervalMs);
    }
  };
  const step = () => {
    if (token !== loopToken) return;
    try {
      collectFrame();
    } finally {
      schedule();
    }
  };
  schedule();
}

/** CSS fill for a colour; both halves use it, so equal colours match exactly. */
function fill({ r, g, b }) {
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

/** A live reading shown with the held comparison colour and noise, judged like a
 *  calibrated reading (no light-estimate check). Marked compared: its stats.gains
 *  are the live estimate's, not the shown colour's, so no 'dim' check. */
function heldReading(measured) {
  return {
    ...measured,
    colour: held.result.colour,
    noise: held.result.noise,
    stats: { ...measured.stats, calibrated: true, compared: true },
    // The comparison replaces the light correction, so there is nothing to choose.
    alternative: null,
  };
}

/** Display timer: camera colour above, corrected colour (and its name) below.
 *  Writes nothing while a comparison runs. */
function update() {
  if (comparing) return;
  const measured = pipeline.reading();
  if (!measured) return;
  if (held && !held.sameThing(measured)) {
    // Something else is in the box: back to the plain live measurement.
    run(endHold);
    return;
  }
  lastMeasured = held ? heldReading(measured) : measured;
  // Name, both fills, RGB text and hint all use this one chosen colour.
  const result = chooseReading(lastMeasured, level);
  lastReading = result;
  box.style.backgroundColor = fill(result.observed);
  corrected.style.backgroundColor = fill(result.colour);
  showName();
  // The hint changes only once a new sure/unsure state has lasted a while.
  showHint(hintHold.update(judgeReading(result)));
}

function updateControls() {
  torch.disabled = busy || !camera.torchAvailable;
  torch.setAttribute('aria-pressed', String(camera.torchOn));
  flip.disabled = busy || !camera.canSwitch;
  showOffer();
}

async function show(result) {
  // New camera or restart: earlier frames, and the calibration, belong to another stream.
  dropCalibration();
  resetMeasurement();
  if (result.state !== 'live') {
    loopToken += 1; // stop collecting
    video.srcObject = null;
    showMessage(result.message);
    return;
  }
  showMessage('');
  video.srcObject = result.stream;
  try {
    await video.play();
  } catch {
    // Autoplay of a muted inline video normally succeeds; if not, the
    // autoplay attribute starts it once the browser allows.
  }
  // A pending callback from the old stream may never fire; a fresh loop
  // replaces it and the old one stops if it does fire.
  startFrameLoop();
  if (timer === null) timer = setInterval(update, CONFIG.sampleIntervalMs);
}

/** The operation in progress (or the last one), settled when it ends. */
let idle = Promise.resolve();

// Runs one camera operation at a time; buttons are disabled meanwhile. While busy,
// returns the running operation without starting another.
function run(operation) {
  if (busy) return idle;
  busy = true;
  updateControls();
  idle = (async () => {
    try {
      await operation();
    } finally {
      busy = false;
      updateControls();
    }
  })();
  return idle;
}

/** The light or the camera's exposure changed: measure afresh once it settles. */
function afterLightChange() {
  resetMeasurement();
  dropCalibration();
  settling = CONFIG.flashlight.settleFrames;
}

/** Drop a held comparison result: unlock the camera (the flashlight stays on) and
 *  measure live again. A failed unlock reopens the camera. Resolves false when the
 *  camera was reopened, true otherwise (also when nothing was held). */
async function endHold() {
  const outcome = held;
  if (!outcome) return true;
  held = null;
  if (!(await outcome.release())) {
    // Exposure or white balance may still be manual.
    await show(await camera.start());
    return false;
  }
  afterLightChange();
  return true;
}

/** Start or restart the camera, releasing a held comparison first. */
async function restartCamera() {
  if (await endHold()) await show(await camera.start());
}

/** Switch to the next camera, releasing a held comparison first. */
async function switchCameraNow() {
  await endHold();
  await show(await camera.switchCamera());
}

const start = () => run(restartCamera);

/** Flip the flashlight and measure again once the camera has adjusted. */
async function switchTorch() {
  // A failed unlock has reopened the camera, with the flashlight off.
  if (!(await endHold())) return;
  await camera.toggleTorch();
  // The light changed: frames from before do not describe the scene now.
  resetMeasurement();
  dropCalibration();
  settling = CONFIG.flashlight.settleFrames;
}

/** For runComparison: skip `settleFrames` frames, then resolve with the reading of
 *  a full window (no calibration is set while comparing), or null on abort. The
 *  frame loop keeps feeding the pipeline; this only resets and polls it. */
function measureWindow({ settleFrames, signal }) {
  pipeline.reset();
  settling = settleFrames;
  return new Promise((resolve) => {
    const check = () => {
      if (signal?.aborted) {
        resolve(null);
        return;
      }
      const result = pipeline.reading();
      if (result?.stats?.frames >= CONFIG.frames.window) resolve(result);
      else setTimeout(check, CONFIG.sampleIntervalMs);
    };
    check();
  });
}

/** Flashlight off/on comparison; hold a success, else fall back to the plain flashlight. */
async function compareWithFlashlight() {
  // The comparison reads uncalibrated colours.
  dropCalibration();
  const controller = new AbortController();
  comparing = controller;
  resetMeasurement(); // waiting name, "hold still" hint, no offers
  let outcome;
  try {
    outcome = await runComparison({ camera, measure: measureWindow, signal: controller.signal });
  } finally {
    comparing = null;
    controller.abort(); // stops a reading still polling after a timeout
  }
  if (outcome.outcome === 'success') {
    held = outcome;
    hintHold.reset();
    showHint(null);
    update();
    return;
  }
  if (outcome.unlockFailed) {
    // Exposure or white balance may still be manual: reopen the camera.
    await show(await camera.start());
    return;
  }
  // After a fallback the comparison may have left the flashlight on already.
  if (outcome.outcome === 'fallback' && !camera.torchOn) {
    await switchTorch();
    return;
  }
  afterLightChange();
}

/** The offer: switch the flashlight on (it stays on until the Flashlight button),
 *  through the off/on comparison where the camera can be locked. */
function useFlashlight() {
  return run(async () => {
    if (camera.torchOn) return;
    if (lockSupported(videoTrackOf(camera.stream))) await compareWithFlashlight();
    else await switchTorch();
  });
}

/** Leaving the page: stop a running comparison, release a held one. */
function leavePage() {
  comparing?.abort();
  if (held) run(endHold);
}

/** Back on the page, once an aborted comparison or a release has finished. */
async function backOnPage() {
  await idle.catch(() => {});
  if (camera.stream && !isStreamLive(camera.stream)) {
    await start(); // show() resets
    return;
  }
  await run(async () => {
    await endHold();
    // Back on the page: the scene and light may have changed meanwhile.
    resetMeasurement();
  });
}

torch.addEventListener('click', () => run(switchTorch));
offer.addEventListener('click', useFlashlight);
calibrate.addEventListener('click', startCalibration);
useReference.addEventListener('click', useCalibration);
cancelCalibration.addEventListener('click', cancelCalibrating);
clearCalibration.addEventListener('click', dropCalibration);
flip.addEventListener('click', () => run(switchCameraNow));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') backOnPage();
  else leavePage();
});
window.addEventListener('pagehide', leavePage);

// Only with ?check in the address: the owner's check mode (check.js) reads this
// state at a Record tap. Without it, nothing is added to the page.
startCheck({
  search: location.search,
  state: () => ({ measured: lastMeasured, level, hintReason, camera }),
});

start();
