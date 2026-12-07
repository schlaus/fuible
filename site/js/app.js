// Wiring: camera -> video -> every new frame into the measuring pipeline ->
// box fill (upper half the camera's colour, lower half the light-corrected one)
// and "It's X" (judged from the corrected colour) with a short hint below it when
// Fuible is unsure, plus flashlight, camera-switch and shade buttons. While unsure
// (not from glare) with a flashlight that is off, a button offers to switch it on.
// After any flashlight switch the next CONFIG.flashlight.settleFrames frames are
// dropped while the camera adjusts.
//
// Calibration: while unsure, Calibrate is offered (torch or not). Once tapped the
// hint line shows the step (or why a reference was refused) and Use this / Cancel
// replace the offers until one is tapped, whatever the reading says meanwhile.
// Use this takes the reading once the frame window is full; an accepted reference
// sets the pipeline's calibration and restarts the measurement. While calibrated,
// "Calibrated" and Clear are shown. Any camera start, switch or flashlight switch
// drops the calibration. Nothing is stored beyond the page.
//
// Two loops with separate jobs:
// - the frame loop (requestVideoFrameCallback, or a timer where that is missing)
//   only feeds frames to the pipeline;
// - the display timer (setInterval at CONFIG.sampleIntervalMs) only updates the
//   box and the reading. pm/recipes/phone-check.py clears that timer to freeze
//   the reading, so the frame loop must never write to the page.

import { CONFIG } from './config.js';
import { createCameraControl, isStreamLive } from './camera.js';
import { sampleRegion } from './sample.js';
import { createPipeline } from './pipeline.js';
import { nameColour, classifyColour, stepLevel, MIN_LEVEL, MAX_LEVEL } from './naming.js';
import { judgeConfidence, createHintHold } from './confidence.js';
import { calibrationFrom } from './calibration.js';

const view = document.getElementById('view');
const video = document.getElementById('video');
const box = document.getElementById('box');
const corrected = document.getElementById('corrected');
const reading = document.getElementById('reading');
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

// More light does not help these.
const NO_FLASHLIGHT_OFFER = new Set(['glare']);

const fewer = document.getElementById('fewer');
const more = document.getElementById('more');

const WAITING = "It's …";

function showName() {
  reading.textContent = lastReading
    ? `It's ${nameColour(lastReading.colour, level, { noise: lastReading.noise })}`
    : WAITING;
}

/** One short hint below the name when unsure; hidden (no text) when sure or waiting.
 *  While calibrating the line shows the calibration text instead. */
function showHint(reason) {
  heldReason = reason;
  const unsure = reason ? CONFIG.hint.texts[reason] ?? '' : '';
  const text = calibrating ? calibrationText : unsure;
  hint.textContent = text;
  hint.hidden = !text;
  hintReason = !calibrating && unsure ? reason : null;
  showOffer();
}

/** The offers row. While the hint says unsure: Calibrate, and the flashlight if the
 *  camera has one and it is off. While calibrating: Use this and Cancel only. While
 *  calibrated: "Calibrated" and Clear (the flashlight offer is left out, since a
 *  flashlight switch drops the calibration). */
function showOffer() {
  const unsure = !busy && !calibrating && hintReason !== null;
  offer.hidden = !unsure || calibrated || NO_FLASHLIGHT_OFFER.has(hintReason)
    || !camera.torchAvailable || camera.torchOn;
  calibrate.hidden = !unsure || calibrated;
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

/** Display timer: camera colour above, corrected colour (and its name) below. */
function update() {
  const result = pipeline.reading();
  if (!result) return;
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

// Runs one camera operation at a time; buttons are disabled meanwhile.
async function run(operation) {
  if (busy) return;
  busy = true;
  updateControls();
  try {
    await operation();
  } finally {
    busy = false;
    updateControls();
  }
}

const start = () => run(async () => show(await camera.start()));

/** Flip the flashlight and measure again once the camera has adjusted. */
async function switchTorch() {
  await camera.toggleTorch();
  // The light changed: frames from before do not describe the scene now.
  resetMeasurement();
  dropCalibration();
  settling = CONFIG.flashlight.settleFrames;
}

/** The offer: switch the flashlight on (it stays on until the Flashlight button). */
function useFlashlight() {
  return run(async () => {
    if (!camera.torchOn) await switchTorch();
  });
}

torch.addEventListener('click', () => run(switchTorch));
offer.addEventListener('click', useFlashlight);
calibrate.addEventListener('click', startCalibration);
useReference.addEventListener('click', useCalibration);
cancelCalibration.addEventListener('click', cancelCalibrating);
clearCalibration.addEventListener('click', dropCalibration);
flip.addEventListener('click', () => run(async () => show(await camera.switchCamera())));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (camera.stream && !isStreamLive(camera.stream)) {
    start(); // show() resets
  } else {
    // Back on the page: the scene and light may have changed meanwhile.
    resetMeasurement();
  }
});

start();
