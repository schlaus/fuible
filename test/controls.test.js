import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createCameraControl,
  torchAvailable,
  applyTorch,
  listCameras,
} from '../site/js/camera.js';

// ---- fakes ---------------------------------------------------------------

function fakeTrack(deviceId, { torch = false, noCapabilities = false, rejectTorch = false } = {}) {
  const track = {
    kind: 'video',
    deviceId,
    readyState: 'live',
    applied: [],
    stop() { this.readyState = 'ended'; },
    getSettings: () => ({ deviceId }),
    async applyConstraints(constraints) {
      if (rejectTorch) throw Object.assign(new Error('no'), { name: 'OverconstrainedError' });
      track.applied.push(constraints);
    },
  };
  if (!noCapabilities) track.getCapabilities = () => (torch ? { torch: true } : {});
  return track;
}

function fakeStream(track) {
  return { getTracks: () => [track], getVideoTracks: () => [track] };
}

/**
 * Fake mediaDevices with the given cameras. `cameras` maps deviceId to track
 * options; the first is the back camera. `fail` lists ids that refuse to open.
 */
function fakeDevices(cameras, { fail = [] } = {}) {
  const ids = Object.keys(cameras);
  const devices = {
    calls: [],
    tracks: [],
    granted: false,
    async getUserMedia(constraints) {
      devices.calls.push(constraints);
      const exact = constraints.video?.deviceId?.exact;
      const id = exact ?? ids[0];
      if (!ids.includes(id) || fail.includes(id)) {
        throw Object.assign(new Error('fake'), { name: 'NotReadableError' });
      }
      devices.granted = true;
      const track = fakeTrack(id, cameras[id]);
      devices.tracks.push(track);
      return fakeStream(track);
    },
    async enumerateDevices() {
      // Browsers hide ids until permission is granted.
      return [
        { kind: 'audioinput', deviceId: devices.granted ? 'mic' : '' },
        ...ids.map((id) => ({ kind: 'videoinput', deviceId: devices.granted ? id : '' })),
      ];
    },
  };
  return devices;
}

const liveTracks = (devices) => devices.tracks.filter((t) => t.readyState === 'live');

// ---- flashlight ------------------------------------------------------------

test('torch is applied on and off when the track supports it', async () => {
  const devices = fakeDevices({ back: { torch: true } });
  const camera = createCameraControl(devices);
  assert.equal((await camera.start()).state, 'live');
  assert.equal(camera.torchAvailable, true);
  assert.equal(camera.torchOn, false);

  assert.equal(await camera.toggleTorch(), true);
  assert.equal(camera.torchOn, true);
  assert.equal(await camera.toggleTorch(), false);
  assert.equal(camera.torchOn, false);

  assert.deepEqual(devices.tracks[0].applied, [
    { advanced: [{ torch: true }] },
    { advanced: [{ torch: false }] },
  ]);
});

test('torch is reported unavailable when the track does not offer it', async () => {
  const devices = fakeDevices({ back: { torch: false } });
  const camera = createCameraControl(devices);
  await camera.start();
  assert.equal(camera.torchAvailable, false);
  assert.equal(await camera.toggleTorch(), false);
  assert.deepEqual(devices.tracks[0].applied, []);
});

test('torch is unavailable when getCapabilities is missing altogether', async () => {
  const track = fakeTrack('x', { noCapabilities: true });
  assert.equal(torchAvailable(track), false);
  assert.equal(await applyTorch(track, true), false);
  assert.deepEqual(track.applied, []);
  assert.equal(torchAvailable(null), false);
  assert.equal(torchAvailable({ getCapabilities() { throw new Error('x'); }, applyConstraints() {} }), false);
});

test('a torch the browser refuses to apply stays off', async () => {
  const camera = createCameraControl(fakeDevices({ back: { torch: true, rejectTorch: true } }));
  await camera.start();
  assert.equal(await camera.toggleTorch(), false);
  assert.equal(camera.torchOn, false);
});

test('torch before any camera is open does nothing', async () => {
  const camera = createCameraControl(fakeDevices({ back: {} }));
  assert.equal(camera.torchAvailable, false);
  assert.equal(await camera.toggleTorch(), false);
});

// ---- camera switching ------------------------------------------------------------

test('cameras are listed after permission is granted, video inputs only', async () => {
  const devices = fakeDevices({ back: {}, front: {} });
  assert.deepEqual(await listCameras(devices), []);
  await devices.getUserMedia({ video: true });
  assert.deepEqual((await listCameras(devices)).map((d) => d.deviceId), ['back', 'front']);
  assert.deepEqual(await listCameras(undefined), []);
});

test('switching cycles through all video inputs and stops the previous track', async () => {
  const devices = fakeDevices({ back: {}, front: {}, wide: {} });
  const camera = createCameraControl(devices);
  await camera.start();
  assert.deepEqual(devices.calls[0].video.facingMode, { ideal: 'environment' });
  assert.equal(camera.canSwitch, true);

  const seen = [devices.tracks.at(-1).deviceId];
  for (let i = 0; i < 3; i += 1) {
    const before = devices.tracks.at(-1);
    const result = await camera.switchCamera();
    assert.equal(result.state, 'live');
    assert.equal(before.readyState, 'ended', 'previous track stopped');
    assert.equal(liveTracks(devices).length, 1, 'only one camera open');
    assert.equal(result.stream, camera.stream);
    seen.push(devices.tracks.at(-1).deviceId);
  }
  assert.deepEqual(seen, ['back', 'front', 'wide', 'back']);
  // Each switch asks for the next camera by exact deviceId.
  assert.deepEqual(devices.calls.slice(1).map((c) => c.video.deviceId), [
    { exact: 'front' }, { exact: 'wide' }, { exact: 'back' },
  ]);
});

test('with one camera switching is unavailable', async () => {
  const devices = fakeDevices({ back: {} });
  const camera = createCameraControl(devices);
  await camera.start();
  assert.equal(camera.canSwitch, false);
  const result = await camera.switchCamera();
  assert.equal(result.state, 'live');
  assert.equal(devices.calls.length, 1, 'no new camera requested');
  assert.equal(devices.tracks[0].readyState, 'live', 'current camera keeps running');
});

test('switching is unavailable before a camera is open', async () => {
  const camera = createCameraControl(fakeDevices({ back: {}, front: {} }));
  assert.equal(camera.canSwitch, false);
});

test('the flashlight state resets on switch', async () => {
  const devices = fakeDevices({ back: { torch: true }, front: { torch: true } });
  const camera = createCameraControl(devices);
  await camera.start();
  await camera.toggleTorch();
  assert.equal(camera.torchOn, true);
  await camera.switchCamera();
  assert.equal(camera.torchOn, false);
  assert.deepEqual(devices.tracks.at(-1).applied, [], 'new track starts with the torch untouched');
  // And toggling again turns it on for the new camera.
  assert.equal(await camera.toggleTorch(), true);
});

test('torch availability follows the current camera', async () => {
  const devices = fakeDevices({ back: { torch: true }, front: { torch: false } });
  const camera = createCameraControl(devices);
  await camera.start();
  assert.equal(camera.torchAvailable, true);
  await camera.switchCamera();
  assert.equal(camera.torchAvailable, false);
});

test('a failed switch restores the camera that worked', async () => {
  const devices = fakeDevices({ back: {}, front: {} }, { fail: ['front'] });
  const camera = createCameraControl(devices);
  await camera.start();
  const result = await camera.switchCamera();
  assert.equal(result.state, 'live');
  assert.equal(liveTracks(devices).length, 1);
  assert.equal(liveTracks(devices)[0].deviceId, 'back');
  assert.equal(camera.stream, result.stream);
});

test('restarting reopens the camera that was selected', async () => {
  const devices = fakeDevices({ back: {}, front: {} });
  const camera = createCameraControl(devices);
  await camera.start();
  await camera.switchCamera();
  await camera.start();
  assert.equal(liveTracks(devices).length, 1);
  assert.equal(liveTracks(devices)[0].deviceId, 'front');
});

// ---- page wiring ------------------------------------------------------------

test('the page has flashlight and switch buttons that start disabled', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.match(html, /<button id="torch"[^>]*\sdisabled[\s>]/);
  assert.match(html, /<button id="flip"[^>]*\sdisabled[\s>]/);
  const app = readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /torch\.disabled\s*=.*camera\.torchAvailable/);
  assert.match(app, /flip\.disabled\s*=.*camera\.canSwitch/);
});
