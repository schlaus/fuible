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
