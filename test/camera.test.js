import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  openCamera, isStreamLive, stopStream, MESSAGES, createCameraControl,
  lockSupported, lockCamera, torchWhileLocked, unlockCamera,
} from '../site/js/camera.js';

function fakeTrack(kind = 'video') {
  return { kind, readyState: 'live', stop() { this.readyState = 'ended'; } };
}

function fakeStream() {
  const tracks = [fakeTrack()];
  return {
    getTracks: () => tracks,
    getVideoTracks: () => tracks.filter((t) => t.kind === 'video'),
  };
}

function failingDevices(name) {
  return {
    async getUserMedia() {
      const error = new Error('fake');
      error.name = name;
      throw error;
    },
  };
}

test('requests the back camera and no audio', async () => {
  const calls = [];
  const stream = fakeStream();
  const result = await openCamera({
    async getUserMedia(constraints) { calls.push(constraints); return stream; },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].audio, false);
  assert.deepEqual(calls[0].video.facingMode, { ideal: 'environment' });
  assert.equal(result.state, 'live');
  assert.equal(result.stream, stream);
});

function assertReadable(result, expected) {
  assert.equal(result.state, 'error');
  assert.equal(result.message, expected);
  assert.equal(typeof result.message, 'string');
  assert.ok(result.message.length > 10 && !/Error\b/.test(result.message));
}

test('refusal gives a readable message state', async () => {
  assertReadable(await openCamera(failingDevices('NotAllowedError')), MESSAGES.refused);
  assertReadable(await openCamera(failingDevices('SecurityError')), MESSAGES.refused);
});

test('a missing camera gives a readable message state', async () => {
  assertReadable(await openCamera(failingDevices('NotFoundError')), MESSAGES.missing);
  assertReadable(await openCamera(failingDevices('OverconstrainedError')), MESSAGES.missing);
});

test('no camera API gives a readable message state', async () => {
  assertReadable(await openCamera(undefined), MESSAGES.unsupported);
  assertReadable(await openCamera({}), MESSAGES.unsupported);
});

test('unknown failures still give a readable message state', async () => {
  assertReadable(await openCamera(failingDevices('WeirdError')), MESSAGES.failed);
});

test('a stopped stream is no longer live', () => {
  const stream = fakeStream();
  assert.equal(isStreamLive(stream), true);
  stopStream(stream);
  assert.equal(isStreamLive(stream), false);
  assert.equal(isStreamLive(null), false);
});

// Fake tracks for exposure and white-balance locking. Real phones are untested.
// `apply(wanted, settings)` decides what a constraint set does to the settings
// (default: all of it); `onTorch(settings)` runs after the torch changes.
function lockableTrack({ capabilities = {}, settings = {}, apply, onTorch, reject } = {}) {
  const calls = [];
  const state = {
    exposureMode: 'continuous', whiteBalanceMode: 'continuous',
    exposureTime: 200, iso: 400, colorTemperature: 4000, torch: false, ...settings,
  };
  const caps = {
    exposureMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'],
    exposureTime: { min: 1, max: 1000, step: 1 }, iso: { min: 50, max: 3200, step: 1 },
    colorTemperature: { min: 2500, max: 7500, step: 100 }, torch: true, ...capabilities,
  };
  return {
    kind: 'video',
    readyState: 'live',
    calls,
    state,
    getCapabilities: () => caps,
    getSettings: () => ({ ...state }),
    async applyConstraints(constraints) {
      calls.push(constraints);
      const wanted = constraints.advanced[0];
      if (reject?.(wanted)) {
        const error = new Error('fake');
        error.name = 'OverconstrainedError';
        throw error;
      }
      const torchBefore = state.torch;
      if (apply) apply(wanted, state);
      else Object.assign(state, wanted);
      if (state.torch !== torchBefore) onTorch?.(state);
    },
  };
}

const MODES = ['exposureMode', 'whiteBalanceMode'];
const modesOf = (track) => MODES.map((key) => track.state[key]);

test('lock support needs manual exposure and manual white balance', () => {
  assert.equal(lockSupported(lockableTrack()), true);
  assert.equal(lockSupported(lockableTrack({ capabilities: { exposureMode: ['continuous'] } })), false);
  assert.equal(lockSupported(lockableTrack({ capabilities: { whiteBalanceMode: undefined } })), false);
  assert.equal(lockSupported(lockableTrack({ capabilities: { whiteBalanceMode: 'manual' } })), false);
  assert.equal(lockSupported({ ...lockableTrack(), getCapabilities: undefined }), false);
  assert.equal(lockSupported({ ...lockableTrack(), getSettings: undefined }), false);
  assert.equal(lockSupported({ ...lockableTrack(), getCapabilities() { throw new Error('fake'); } }), false);
  assert.equal(lockSupported(null), false);
});

test('an unsupported camera is reported as such and left alone', async () => {
  const track = lockableTrack({ capabilities: { exposureMode: ['continuous'] } });
  assert.deepEqual(await lockCamera(track), { state: 'unsupported' });
  assert.equal(track.calls.length, 0);
});

test('locking pins the current values, the torch keeps the lock, and unlocking restores the modes', async () => {
  const track = lockableTrack();
  const result = await lockCamera(track);
  assert.equal(result.state, 'locked');
  assert.deepEqual(modesOf(track), ['manual', 'manual']);
  assert.deepEqual(track.calls[0], {
    advanced: [{ exposureMode: 'manual', whiteBalanceMode: 'manual', exposureTime: 200, iso: 400, colorTemperature: 4000 }],
  });

  assert.deepEqual(await torchWhileLocked(track, result.lock, true), { ok: true, reason: null });
  assert.equal(track.state.torch, true);
  // The lock goes with every torch change, so a browser that resets it cannot slip.
  assert.equal(track.calls.at(-1).advanced[0].exposureMode, 'manual');
  assert.deepEqual(await torchWhileLocked(track, result.lock, false), { ok: true, reason: null });
  assert.equal(track.state.torch, false);

  assert.equal(await unlockCamera(track, result.lock), true);
  assert.deepEqual(modesOf(track), ['continuous', 'continuous']);
});

test('unlocking goes back to the automatic mode that was in use', async () => {
  const track = lockableTrack({
    capabilities: { whiteBalanceMode: ['single-shot', 'manual'] },
    settings: { whiteBalanceMode: 'single-shot' },
  });
  const result = await lockCamera(track);
  assert.equal(result.state, 'locked');
  assert.equal(await unlockCamera(track, result.lock), true);
  assert.deepEqual(modesOf(track), ['continuous', 'single-shot']);
  assert.equal(await unlockCamera(null, result.lock), false);
  assert.equal(await unlockCamera(track, null), false);
});

test('a rejected lock is reported as failed, and the modes are put back', async () => {
  const track = lockableTrack({ reject: (wanted) => wanted.exposureMode === 'manual' });
  assert.deepEqual(await lockCamera(track), { state: 'failed', reason: 'rejected' });
  assert.deepEqual(modesOf(track), ['continuous', 'continuous']);
  assert.deepEqual(track.calls.at(-1), { advanced: [{ exposureMode: 'continuous', whiteBalanceMode: 'continuous' }] });
});

test('a lock that is accepted but not reflected in getSettings() is reported as failed', async () => {
  const cases = [
    ['nothing applied', () => {}],
    ['white balance stays automatic', (wanted, state) => Object.assign(state, wanted, { whiteBalanceMode: 'continuous' })],
    ['a different exposure time', (wanted, state) => Object.assign(state, wanted, { exposureTime: 100 })],
    ['the colour temperature drops out', (wanted, state) => { Object.assign(state, wanted); delete state.colorTemperature; }],
  ];
  for (const [what, apply] of cases) {
    const track = lockableTrack({ apply });
    assert.deepEqual(await lockCamera(track), { state: 'failed', reason: 'not applied' }, what);
    // The failure path also tries to unlock.
    assert.deepEqual(track.calls.at(-1).advanced[0].exposureMode, 'continuous', what);
  }
});

test('settings that change across a torch toggle are reported as failed', async () => {
  const cases = [
    ['exposure time shortened for the torch', (state) => { state.exposureTime = 50; }],
    ['ISO lowered for the torch', (state) => { state.iso = 100; }],
    ['exposure back to automatic', (state) => { state.exposureMode = 'continuous'; }],
    ['white balance back to automatic', (state) => { state.whiteBalanceMode = 'continuous'; }],
    ['colour temperature moved to the torch', (state) => { state.colorTemperature = 5500; }],
  ];
  for (const [what, onTorch] of cases) {
    const track = lockableTrack({ onTorch });
    const result = await lockCamera(track);
    assert.equal(result.state, 'locked', what);
    assert.deepEqual(await torchWhileLocked(track, result.lock, true), { ok: false, reason: 'lock lost' }, what);
    assert.equal(await unlockCamera(track, result.lock), true, what);
  }

  // A small rounding of a value is tolerated.
  const rounding = lockableTrack({ onTorch: (state) => { state.exposureTime = 201; } });
  const rounded = await lockCamera(rounding);
  assert.deepEqual(await torchWhileLocked(rounding, rounded.lock, true), { ok: true, reason: null });
});

test('syncTorch keeps torchOn in step with a torch switched behind the control', async () => {
  const track = lockableTrack();
  const camera = createCameraControl({
    async getUserMedia() { return { getTracks: () => [track], getVideoTracks: () => [track] }; },
  });
  await camera.start();
  const { lock } = await lockCamera(track);
  await torchWhileLocked(track, lock, true);
  assert.equal(camera.torchOn, false, 'not seen until synced');
  assert.equal(camera.syncTorch(track), true);
  assert.equal(camera.torchOn, true);

  // A track that does not report its torch: the expected value is used, else kept.
  delete track.state.torch;
  assert.equal(camera.syncTorch(track), true);
  assert.equal(camera.syncTorch(track, false), false);

  // Another track (e.g. after a camera switch) is ignored.
  assert.equal(camera.syncTorch(lockableTrack({ settings: { torch: true } })), false);
  assert.equal(camera.syncTorch(null, true), false);
});

test('a torch that is refused, ignored or missing while locked is reported', async () => {
  const refused = lockableTrack({ reject: (wanted) => 'torch' in wanted });
  const lockA = (await lockCamera(refused)).lock;
  assert.deepEqual(await torchWhileLocked(refused, lockA, true), { ok: false, reason: 'rejected' });

  const ignored = lockableTrack({ apply: (wanted, state) => { const { torch, ...rest } = wanted; Object.assign(state, rest); } });
  const lockB = (await lockCamera(ignored)).lock;
  assert.deepEqual(await torchWhileLocked(ignored, lockB, true), { ok: false, reason: 'torch not applied' });

  const noTorch = lockableTrack({ capabilities: { torch: undefined } });
  const lockC = (await lockCamera(noTorch)).lock;
  assert.deepEqual(await torchWhileLocked(noTorch, lockC, true), { ok: false, reason: 'no torch' });
  assert.deepEqual(await torchWhileLocked(noTorch, null, true), { ok: false, reason: 'no torch' });
});
