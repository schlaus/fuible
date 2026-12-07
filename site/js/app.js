// Wiring: camera -> video -> sampled centre square -> box fill and "It's X".

import { CONFIG } from './config.js';
import { openCamera, isStreamLive, stopStream } from './camera.js';
import { sampleRegion, averageColour } from './sample.js';
import { nameColour } from './naming.js';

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

let stream = null;
let starting = false;
let timer = null;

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
  reading.textContent = `It's ${nameColour(colour, CONFIG.shadeLevel)}`;
}

async function start() {
  if (starting) return;
  starting = true;
  try {
    if (stream) stopStream(stream);
    stream = null;
    const result = await openCamera();
    if (result.state !== 'live') {
      showMessage(result.message);
      return;
    }
    stream = result.stream;
    showMessage('');
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      // Autoplay of a muted inline video normally succeeds; if not, the
      // autoplay attribute starts it once the browser allows.
    }
    if (timer === null) timer = setInterval(sample, CONFIG.sampleIntervalMs);
  } finally {
    starting = false;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && stream && !isStreamLive(stream)) {
    start();
  }
});

start();
