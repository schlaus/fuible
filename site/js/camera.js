// Camera access. The media devices object is injectable so tests can fake it.
// Frames stay on the device: nothing here sends them anywhere.

import { CONFIG } from './config.js';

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

// Locking exposure and white balance, for the flashlight off/on comparison
// (differential.js). Browsers may resolve applyConstraints without applying
// anything, so every step reads getSettings() back; any doubt is a failure.
// Untested on a real phone; iPhones likely report no support.

const LOCK_MODES = ['exposureMode', 'whiteBalanceMode'];
const LOCK_VALUES = ['exposureTime', 'iso', 'colorTemperature', 'exposureCompensation'];

function capabilitiesOf(track) {
  try {
    return track.getCapabilities() ?? {};
  } catch {
    return {};
  }
}

function settingsOf(track) {
  try {
    return track.getSettings() ?? null;
  } catch {
    return null;
  }
}

const isNumber = (x) => typeof x === 'number' && Number.isFinite(x);

/** True when the track offers manual exposure and manual white balance. */
export function lockSupported(track) {
  if (!track) return false;
  if (!['getCapabilities', 'getSettings', 'applyConstraints'].every((f) => typeof track[f] === 'function')) {
    return false;
  }
  const capabilities = capabilitiesOf(track);
  return LOCK_MODES.every((key) => Array.isArray(capabilities[key]) && capabilities[key].includes('manual'));
}

/** Modes to go back to: the ones in use before, else 'continuous', else any automatic one. */
function restoreModes(capabilities, before) {
  const restore = {};
  for (const key of LOCK_MODES) {
    const offered = (capabilities[key] ?? []).filter((mode) => mode !== 'manual');
    const mode = offered.includes(before?.[key]) ? before[key]
      : offered.includes('continuous') ? 'continuous' : offered[0];
    if (mode) restore[key] = mode;
  }
  return restore;
}

/** Both modes manual and every expected value still there, within tolerance. */
function lockHolds(settings, values, tolerance) {
  if (!settings || !LOCK_MODES.every((key) => settings[key] === 'manual')) return false;
  return Object.entries(values).every(([key, value]) =>
    isNumber(settings[key]) && Math.abs(settings[key] - value) <= tolerance * Math.max(Math.abs(value), 1e-9));
}

/**
 * Lock exposure and white balance at their current values.
 * @returns {Promise<{state: 'locked', lock: object} | {state: 'unsupported'}
 *   | {state: 'failed', reason: 'rejected'|'not applied'}>}
 *   On failure the modes are put back. Pass `lock` to torchWhileLocked and
 *   unlockCamera; always call unlockCamera when done.
 */
export async function lockCamera(track, { tolerance = CONFIG.differential.settingTolerance } = {}) {
  if (!lockSupported(track)) return { state: 'unsupported' };
  const capabilities = capabilitiesOf(track);
  const before = settingsOf(track) ?? {};
  // Pin the current values where the camera reports and offers them.
  const pinned = {};
  for (const key of LOCK_VALUES) {
    if (isNumber(before[key]) && capabilities[key] !== undefined) pinned[key] = before[key];
  }
  const constraints = { exposureMode: 'manual', whiteBalanceMode: 'manual', ...pinned };
  const restore = restoreModes(capabilities, before);
  const failed = async (reason) => {
    await unlockCamera(track, { restore });
    return { state: 'failed', reason };
  };

  try {
    await track.applyConstraints({ advanced: [constraints] });
  } catch {
    return failed('rejected');
  }
  const held = settingsOf(track);
  if (!lockHolds(held, pinned, tolerance)) return failed('not applied');
  // What the camera reports now is what must not change while locked.
  const values = {};
  for (const key of LOCK_VALUES) if (isNumber(held[key])) values[key] = held[key];
  return { state: 'locked', lock: Object.freeze({ constraints, values, restore, tolerance }) };
}

/**
 * Switch the torch while locked, keeping the lock constraints in the same call,
 * then check that the torch and the locked settings read back unchanged.
 * @returns {Promise<{ok: boolean, reason: null|'no torch'|'rejected'|'torch not applied'|'lock lost'}>}
 */
export async function torchWhileLocked(track, lock, on) {
  if (!lock || !torchAvailable(track)) return { ok: false, reason: 'no torch' };
  try {
    await track.applyConstraints({ advanced: [{ ...lock.constraints, torch: Boolean(on) }] });
  } catch {
    return { ok: false, reason: 'rejected' };
  }
  const settings = settingsOf(track);
  // Browsers that do not report the torch leave it to the measurement ('weak').
  if (settings && 'torch' in settings && settings.torch !== Boolean(on)) {
    return { ok: false, reason: 'torch not applied' };
  }
  if (!lockHolds(settings, lock.values, lock.tolerance)) return { ok: false, reason: 'lock lost' };
  return { ok: true, reason: null };
}

/**
 * Put exposure and white balance back to automatic. Leaves the torch as it is.
 * Never throws; resolves true when the settings read back as restored.
 */
export async function unlockCamera(track, lock) {
  const restore = lock?.restore ?? {};
  if (!track || typeof track.applyConstraints !== 'function' || Object.keys(restore).length === 0) return false;
  try {
    await track.applyConstraints({ advanced: [restore] });
  } catch {
    return false;
  }
  const settings = settingsOf(track);
  return Object.entries(restore).every(([key, mode]) => settings?.[key] === mode);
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

  /**
   * Bring torchOn back in step after lockCamera, torchWhileLocked or unlockCamera
   * changed `track` behind this control's back (comparison.js). Uses the torch the
   * track reports; when it reports none, `expected` (a boolean) if given, else
   * torchOn is kept. Ignored when `track` is no longer this control's track.
   */
  function syncTorch(track, expected) {
    if (!track || track !== videoTrackOf(stream)) return torchOn;
    const reported = settingsOf(track)?.torch;
    if (typeof reported === 'boolean') torchOn = reported;
    else if (typeof expected === 'boolean') torchOn = expected;
    return torchOn;
  }

  return {
    start,
    switchCamera,
    toggleTorch,
    syncTorch,
    stop: release,
    get stream() { return stream; },
    get torchOn() { return torchOn; },
    get torchAvailable() { return torchAvailable(videoTrackOf(stream)); },
    get canSwitch() { return Boolean(stream) && cameras.length > 1; },
  };
}
