// Camera access. The media devices object is injectable so tests can fake it.
// Frames stay on the device: nothing here sends them anywhere.

export const CAMERA_CONSTRAINTS = Object.freeze({
  audio: false,
  video: { facingMode: { ideal: 'environment' } },
});

export const MESSAGES = Object.freeze({
  unsupported: 'This browser cannot open the camera here. Open the page over https in a current browser.',
  refused: 'Camera access was refused. Allow the camera for this page and reload.',
  missing: 'No camera was found on this device.',
  busy: 'The camera is in use by another app. Close it and reload.',
  failed: 'The camera could not be started.',
});

function messageFor(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return MESSAGES.refused;
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return MESSAGES.missing;
    case 'NotReadableError':
    case 'TrackStartError':
      return MESSAGES.busy;
    default:
      return MESSAGES.failed;
  }
}

/**
 * Open the back camera.
 * @param {{getUserMedia?: Function} | undefined} mediaDevices
 *   defaults to navigator.mediaDevices
 * @returns {Promise<{state: 'live', stream: MediaStream} | {state: 'error', message: string}>}
 */
export async function openCamera(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
    return { state: 'error', message: MESSAGES.unsupported };
  }
  try {
    const stream = await mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
    return { state: 'live', stream };
  } catch (error) {
    return { state: 'error', message: messageFor(error) };
  }
}

/** True while the stream has at least one video track that has not ended. */
export function isStreamLive(stream) {
  const tracks = stream?.getVideoTracks?.() ?? [];
  return tracks.some((track) => track.readyState === 'live');
}

/** Stop every track of a stream. */
export function stopStream(stream) {
  for (const track of stream?.getTracks?.() ?? []) track.stop();
}

/** First video track of a stream, or null. */
export function videoTrackOf(stream) {
  return stream?.getVideoTracks?.()[0] ?? null;
}

function deviceIdOf(stream) {
  try {
    return videoTrackOf(stream)?.getSettings?.().deviceId || null;
  } catch {
    return null;
  }
}

/**
 * True when the track says it can switch a torch (flashlight) on.
 * getCapabilities is missing on some browsers (e.g. older Firefox, some iPhones).
 */
export function torchAvailable(track) {
  if (!track || typeof track.getCapabilities !== 'function') return false;
  if (typeof track.applyConstraints !== 'function') return false;
  let capabilities;
  try {
    capabilities = track.getCapabilities();
  } catch {
    return false;
  }
  const torch = capabilities?.torch;
  return torch === true || (Array.isArray(torch) && torch.includes(true));
}

/** Turn the torch on or off. Resolves true when the change was applied. */
export async function applyTorch(track, on) {
  if (!torchAvailable(track)) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: Boolean(on) }] });
    return true;
  } catch {
    return false;
  }
}

/**
 * Video inputs with usable ids. Call after permission is granted: before
 * that, browsers hide device ids.
 */
export async function listCameras(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (typeof mediaDevices?.enumerateDevices !== 'function') return [];
  try {
    const devices = await mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput' && d.deviceId);
  } catch {
    return [];
  }
}

/** Constraints that ask for one specific camera. */
export function exactCamera(deviceId) {
  return { audio: false, video: { deviceId: { exact: deviceId } } };
}

/**
 * Holds the live camera stream plus flashlight and camera-switch state.
 * start() opens the back camera (or reopens the current one), switchCamera()
 * cycles through all video inputs, toggleTorch() flips the flashlight.
 * Results have the same shape as openCamera().
 */
export function createCameraControl(mediaDevices = globalThis.navigator?.mediaDevices) {
  let stream = null;
  let cameras = [];
  let currentId = null;
  let torchOn = false;

  async function openExact(deviceId) {
    try {
      return await mediaDevices.getUserMedia(exactCamera(deviceId));
    } catch {
      return null;
    }
  }

  async function adopt(newStream, requestedId = null) {
    stream = newStream;
    torchOn = false;
    currentId = deviceIdOf(newStream) ?? requestedId ?? currentId;
    cameras = await listCameras(mediaDevices);
  }

  function release() {
    stopStream(stream);
    stream = null;
    torchOn = false;
  }

  async function start() {
    release();
    if (currentId && typeof mediaDevices?.getUserMedia === 'function') {
      const reopened = await openExact(currentId);
      if (reopened) {
        await adopt(reopened, currentId);
        return { state: 'live', stream };
      }
    }
    const result = await openCamera(mediaDevices);
    if (result.state === 'live') await adopt(result.stream);
    return result;
  }

  async function switchCamera() {
    if (!stream || cameras.length < 2) {
      return stream ? { state: 'live', stream } : { state: 'error', message: MESSAGES.failed };
    }
    const previousId = currentId;
    const index = cameras.findIndex((c) => c.deviceId === currentId);
    const next = cameras[(index + 1) % cameras.length];
    // Many phones cannot open two cameras at once: stop the old one first.
    release();
    const opened = await openExact(next.deviceId);
    if (opened) {
      await adopt(opened, next.deviceId);
      return { state: 'live', stream };
    }
    // Switching failed: go back to the camera that worked.
    currentId = previousId;
    return start();
  }

  async function toggleTorch() {
    const want = !torchOn;
    if (await applyTorch(videoTrackOf(stream), want)) torchOn = want;
    return torchOn;
  }

  return {
    start,
    switchCamera,
    toggleTorch,
    stop: release,
    get stream() { return stream; },
    get torchOn() { return torchOn; },
    get torchAvailable() { return torchAvailable(videoTrackOf(stream)); },
    get canSwitch() { return Boolean(stream) && cameras.length > 1; },
  };
}
