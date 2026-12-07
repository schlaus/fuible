// Wiring: camera -> video -> sampled centre square -> box fill and "It's X",
// plus flashlight and camera-switch buttons.

import { CONFIG } from './config.js';
import { createCameraControl, isStreamLive } from './camera.js';
import { sampleRegion, averageColour } from './sample.js';
import { nameColour, stepLevel, MIN_LEVEL, MAX_LEVEL } from './naming.js';

const view = document.getElementById('view');
const video = document.getElementById('video');
const box = document.getElementById('box');
const reading = document.getElementById('reading');
const message = document.getElementById('message');

// The on-screen box and the sampled square both come from CONFIG.boxFraction.
view.style.setProperty('--box-fraction', String(CONFIG.boxFraction));

video.muted = true;
video.playsInline = true;

const canvas = document.createElement('canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });

const camera = createCameraControl();
const torch = document.getElementById('torch');
const flip = document.getElementById('flip');
let busy = false;
let timer = null;
let level = CONFIG.shadeLevel;
let lastColour = null;

const fewer = document.getElementById('fewer');
const more = document.getElementById('more');

function showName() {
  if (lastColour) reading.textContent = `It's ${nameColour(lastColour, level)}`;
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

function sample() {
  if (video.readyState < 2) return;
  // Read every time: rotation swaps the frame dimensions.
  const region = sampleRegion(video.videoWidth, video.videoHeight, CONFIG.boxFraction);
  if (!region) return;
  const { x, y, size } = region;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  context.drawImage(video, x, y, size, size, 0, 0, size, size);
  const colour = averageColour(context.getImageData(0, 0, size, size).data);
  if (!colour) return;
  const css = `rgb(${Math.round(colour.r)} ${Math.round(colour.g)} ${Math.round(colour.b)})`;
  box.style.backgroundColor = css;
  lastColour = colour;
  showName();
}

function updateControls() {
  torch.disabled = busy || !camera.torchAvailable;
  torch.setAttribute('aria-pressed', String(camera.torchOn));
  flip.disabled = busy || !camera.canSwitch;
}

async function show(result) {
  if (result.state !== 'live') {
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
  if (timer === null) timer = setInterval(sample, CONFIG.sampleIntervalMs);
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

torch.addEventListener('click', () => run(() => camera.toggleTorch()));
flip.addEventListener('click', () => run(async () => show(await camera.switchCamera())));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && camera.stream && !isStreamLive(camera.stream)) {
    start();
  }
});

start();
