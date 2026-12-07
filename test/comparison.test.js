import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runComparison, sameThingAs } from '../site/js/comparison.js';
import { createCameraControl } from '../site/js/camera.js';
import { CONFIG } from '../site/js/config.js';
import { linearToSrgb } from '../site/js/color.js';

// Fake camera tracks and hand-made readings; a lock that holds perfectly unless a
// case says otherwise. Not evidence about real phones.

// ---- fakes -------------------------------------------------------------------

/**
 * A track that can lock and switch a torch. `apply(wanted, state)` decides what a
 * constraint set does (default: all of it), `reject(wanted)` throws, `hold(wanted)`
 * may return a promise the call waits for first, `onTorch(state)` runs after the
 * torch changes.
 */
function lockableTrack({ capabilities = {}, apply, reject, hold, onTorch } = {}) {
  const state = {
    deviceId: 'back', exposureMode: 'continuous', whiteBalanceMode: 'continuous',
    exposureTime: 200, iso: 400, colorTemperature: 4000, torch: false,
  };
  const caps = {
    exposureMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'],
    exposureTime: { min: 1, max: 1000 }, iso: { min: 50, max: 3200 },
    colorTemperature: { min: 2500, max: 7500 }, torch: true, ...capabilities,
  };
  const track = {
    kind: 'video',
    readyState: 'live',
    calls: [],
    state,
    stop() { track.readyState = 'ended'; },
    getCapabilities: () => caps,
    getSettings: () => ({ ...state }),
    async applyConstraints(constraints) {
      const wanted = constraints.advanced[0];
      track.calls.push(wanted);
      const gate = hold?.(wanted);
      if (gate) await gate;
      if (reject?.(wanted)) throw Object.assign(new Error('fake'), { name: 'OverconstrainedError' });
      const torchBefore = state.torch;
      if (apply) apply(wanted, state);
      else Object.assign(state, wanted);
      if (state.torch !== torchBefore) onTorch?.(state);
    },
  };
  return track;
}

async function cameraWith(track) {
  const camera = createCameraControl({
    async getUserMedia() { return { getTracks: () => [track], getVideoTracks: () => [track] }; },
  });
  assert.equal((await camera.start()).state, 'live');
  return camera;
}

// One orange-brown object: room light alone, and room light plus a neutral flashlight.
const PATCH = [0.45, 0.2, 0.08];
const ROOM = [0.455, 0.35, 0.2275];
const FLASH = 0.5;
const srgb = (lin) => ({ r: linearToSrgb(lin[0]), g: linearToSrgb(lin[1]), b: linearToSrgb(lin[2]) });
const readingOf = (lin, stats = {}) => ({
  observed: srgb(lin),
  noise: [0, 0, 0],
  stats: { clippedFraction: 0, rejectedFraction: 0, gains: [1, 1, 1], ...stats },
});
const OFF = readingOf(PATCH.map((p, c) => p * ROOM[c]));
const ON = readingOf(PATCH.map((p, c) => p * (ROOM[c] + FLASH)));

/**
 * A measure function that reads the track's torch, like the real pipeline would.
 * `at[i]` overrides call i: a function (track) => reading | promise.
 */
function fakeMeasure(track, { at = {}, on = ON, off = OFF } = {}) {
  const calls = [];
  const measure = (args) => {
    const i = calls.length;
    calls.push({ ...args, torch: track.state.torch });
    if (at[i]) return at[i](track);
    return Promise.resolve(track.state.torch ? on : off);
  };
  measure.calls = calls;
  return measure;
}

/** Timers that never fire unless told to. */
function manualTimers() {
  const pending = new Map();
  let next = 1;
  return {
    pending,
    setTimeout(fn, ms) { pending.set(next, { fn, ms }); return next++; },
    clearTimeout(id) { pending.delete(id); },
    fireAll() { for (const [id, { fn }] of [...pending]) { pending.delete(id); fn(); } },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));
async function waitFor(condition) {
  for (let i = 0; i < 100 && !condition(); i++) await tick();
  assert.ok(condition(), 'waited too long');
}

const isManual = (track) => track.state.exposureMode === 'manual' || track.state.whiteBalanceMode === 'manual';
const torchOnCalls = (calls) => calls.filter((c) => c.torch === true).length;

/** A non-success outcome: nothing held, camera unlocked, torch state truthful. */
function assertLeft(outcome, track, camera, { torch, unlocked = true }) {
  assert.equal(outcome.result, null);
  assert.equal(outcome.reference, null);
  assert.equal(outcome.sameThing, null);
  assert.equal(outcome.release, null);
  assert.equal(isManual(track), !unlocked, unlocked ? 'camera unlocked' : 'camera still locked');
  assert.equal(outcome.unlockFailed, !unlocked);
  assert.equal(track.state.torch, torch, 'track torch');
  assert.equal(camera.torchOn, torch, 'camera.torchOn matches the track');
}

// ---- success -----------------------------------------------------------------

test('success: off, on, off again with settle frames, then held locked with the flashlight on', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const measure = fakeMeasure(track);
  const timers = manualTimers();
  const outcome = await runComparison({ camera, measure, timers });

  assert.equal(outcome.outcome, 'success', `${outcome.reason} at ${outcome.step}`);
  assert.equal(outcome.reason, null);
  assert.equal(outcome.step, null);
  assert.equal(outcome.unlockFailed, false);
  assert.equal(outcome.result.ok, true);
  assert.deepEqual(outcome.reference, ON.observed);
  // Off, on, off again, then the fresh reading with the flashlight on.
  assert.deepEqual(measure.calls.map((c) => c.torch), [false, true, false, true]);
  assert.ok(measure.calls.every((c) => c.settleFrames === CONFIG.flashlight.settleFrames));
  // Every torch switch carried the lock along.
  assert.ok(track.calls.filter((c) => 'torch' in c).every((c) => c.exposureMode === 'manual'));
  // Held: locked, flashlight on and reported so.
  assert.equal(isManual(track), true);
  assert.equal(track.state.torch, true);
  assert.equal(camera.torchOn, true);
  assert.equal(timers.pending.size, 0, 'no time limit left running');

  // Same thing: the same reading passes, a different one does not.
  assert.equal(outcome.sameThing(ON), true);
  assert.equal(outcome.sameThing(OFF), false);
  assert.equal(outcome.sameThing(null), false);
});

test('release unlocks once; a second release does nothing', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), timers: manualTimers() });
  assert.equal(outcome.outcome, 'success');

  const before = track.calls.length;
  assert.equal(await outcome.release(), true);
  assert.equal(track.calls.length, before + 1);
  assert.equal(isManual(track), false);
  assert.equal(await outcome.release(), true);
  assert.equal(track.calls.length, before + 1, 'no second unlock');
  // Releasing leaves the flashlight as it is, and says so.
  assert.equal(track.state.torch, true);
  assert.equal(camera.torchOn, true);
});

test('the same-thing check uses the configured OKLab tolerance', () => {
  const reference = { r: 120, g: 80, b: 40 };
  assert.equal(sameThingAs(reference, { observed: { r: 121, g: 80, b: 40 } }), true);
  assert.equal(sameThingAs(reference, { observed: { r: 160, g: 80, b: 40 } }), false);
  assert.equal(sameThingAs(reference, { observed: { r: 160, g: 80, b: 40 } }, 1), true);
  assert.equal(sameThingAs(null, { observed: reference }), false);
});

// ---- fall back -----------------------------------------------------------------

test('lock unsupported: fall back without touching the camera', async () => {
  const track = lockableTrack({ capabilities: { whiteBalanceMode: ['continuous'] } });
  const camera = await cameraWith(track);
  const measure = fakeMeasure(track);
  const outcome = await runComparison({ camera, measure, timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'unsupported', 'lock']);
  assert.equal(track.calls.length, 0);
  assert.equal(measure.calls.length, 0);
  assertLeft(outcome, track, camera, { torch: false });
});

test('lock failed: fall back, modes put back', async () => {
  for (const [reason, options] of [
    ['rejected', { reject: (w) => w.exposureMode === 'manual' && !('torch' in w) }],
    ['not applied', { apply: (w, s) => Object.assign(s, w, { whiteBalanceMode: w.whiteBalanceMode === 'manual' ? 'continuous' : w.whiteBalanceMode }) }],
  ]) {
    const track = lockableTrack(options);
    const camera = await cameraWith(track);
    const measure = fakeMeasure(track);
    const outcome = await runComparison({ camera, measure, timers: manualTimers() });
    assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', reason, 'lock'], reason);
    assert.equal(measure.calls.length, 0);
    assertLeft(outcome, track, camera, { torch: false });
  }
});

test('a torch step failing: fall back and unlock', async () => {
  const track = lockableTrack({ reject: (w) => w.torch === true });
  const camera = await cameraWith(track);
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'rejected', 'torch on']);
  assertLeft(outcome, track, camera, { torch: false });
});

test('the torch switching off failing: fall back with the flashlight reported on', async () => {
  let ons = 0;
  const track = lockableTrack({ reject: (w) => w.torch === false && ons > 0, hold: (w) => { if (w.torch) ons++; } });
  const camera = await cameraWith(track);
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'rejected', 'torch off again']);
  assertLeft(outcome, track, camera, { torch: true });
});

test('the lock lost when the torch switches: fall back and unlock', async () => {
  const track = lockableTrack({ onTorch: (s) => { if (s.torch) s.exposureTime = 50; } });
  const camera = await cameraWith(track);
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'lock lost', 'torch on']);
  // The torch did come on; torchOn says so.
  assertLeft(outcome, track, camera, { torch: true });
});

test('an unusable differentialColour result: fall back and unlock', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const clipped = { ...ON, stats: { ...ON.stats, clippedFraction: 0.5 } };
  const measure = fakeMeasure(track, { on: clipped });
  const outcome = await runComparison({ camera, measure, timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'clipped', 'compute']);
  assert.equal(measure.calls.length, 3, 'no fresh reading after a refused result');
  assertLeft(outcome, track, camera, { torch: false });
});

test('a missing reading: fall back', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const measure = fakeMeasure(track, { at: { 1: async () => null } });
  const outcome = await runComparison({ camera, measure, timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'no reading', 'on']);
  assertLeft(outcome, track, camera, { torch: true });
});

test('frames never arriving: the time limit falls back and unlocks', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const timers = manualTimers();
  const measure = fakeMeasure(track, { at: { 0: () => new Promise(() => {}) } });
  const running = runComparison({ camera, measure, timers });
  await waitFor(() => measure.calls.length === 1 && timers.pending.size === 1);
  assert.equal([...timers.pending.values()][0].ms, CONFIG.differential.readingTimeoutMs);
  timers.fireAll();
  const outcome = await running;
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'timeout', 'off']);
  assertLeft(outcome, track, camera, { torch: false });
});

test('unlockCamera resolving false is reported', async () => {
  // The torch fails, then the camera ignores the unlock.
  const track = lockableTrack({
    reject: (w) => w.torch === true,
    apply: (w, s) => { if (w.exposureMode !== 'continuous') Object.assign(s, w); },
  });
  const camera = await cameraWith(track);
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['fallback', 'rejected', 'torch on']);
  assertLeft(outcome, track, camera, { torch: false, unlocked: false });

  // And on release after a success.
  const held = lockableTrack({ apply: (w, s) => { if (w.exposureMode !== 'continuous') Object.assign(s, w); } });
  const heldCamera = await cameraWith(held);
  const success = await runComparison({ camera: heldCamera, measure: fakeMeasure(held), timers: manualTimers() });
  assert.equal(success.outcome, 'success');
  assert.equal(await success.release(), false);
});

// ---- aborted -------------------------------------------------------------------

const STEPS = ['off', 'on', 'off again', 'reference'];
const TORCH_DURING = [false, true, false, true];

for (const [index, step] of STEPS.entries()) {
  test(`abort while measuring "${step}": unlock, no flashlight switched on afterwards`, async () => {
    const track = lockableTrack();
    const camera = await cameraWith(track);
    const controller = new AbortController();
    let callsAtAbort = null;
    const measure = fakeMeasure(track, {
      at: {
        [index]: () => {
          callsAtAbort = track.calls.length;
          controller.abort();
          return new Promise(() => {}); // the reading never comes
        },
      },
    });
    const outcome = await runComparison({ camera, measure, signal: controller.signal, timers: manualTimers() });
    assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['aborted', 'aborted', step]);
    assert.equal(measure.calls.length, index + 1);
    const after = track.calls.slice(callsAtAbort);
    assert.equal(after.length, 1, 'only the unlock');
    assert.equal(torchOnCalls(after), 0);
    assertLeft(outcome, track, camera, { torch: TORCH_DURING[index] });
  });
}

test('already aborted: nothing is touched', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const controller = new AbortController();
  controller.abort();
  const outcome = await runComparison({ camera, measure: fakeMeasure(track), signal: controller.signal, timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.step], ['aborted', 'start']);
  assert.equal(track.calls.length, 0);
  assertLeft(outcome, track, camera, { torch: false });
});

test('abort while the lock call is pending: waits for it, then unlocks without relocking', async () => {
  const gate = deferred();
  const track = lockableTrack({ hold: (w) => (w.exposureMode === 'manual' && !('torch' in w) ? gate.promise : null) });
  const camera = await cameraWith(track);
  const controller = new AbortController();
  const measure = fakeMeasure(track);
  const running = runComparison({ camera, measure, signal: controller.signal, timers: manualTimers() });
  await waitFor(() => track.calls.length === 1);
  controller.abort();
  gate.resolve();
  const outcome = await running;
  assert.deepEqual([outcome.outcome, outcome.step], ['aborted', 'lock']);
  assert.equal(track.calls.length, 2, 'the lock, then only the unlock');
  assert.equal(track.calls[1].exposureMode, 'continuous');
  assert.equal(torchOnCalls(track.calls), 0);
  assert.equal(measure.calls.length, 0);
  assertLeft(outcome, track, camera, { torch: false });
});

test('abort while a torch call is pending: waits for it, then unlocks with no further torch-on', async () => {
  const gate = deferred();
  const track = lockableTrack({ hold: (w) => (w.torch === true ? gate.promise : null) });
  const camera = await cameraWith(track);
  const controller = new AbortController();
  const measure = fakeMeasure(track);
  const running = runComparison({ camera, measure, signal: controller.signal, timers: manualTimers() });
  await waitFor(() => track.calls.some((c) => c.torch === true));
  const pendingAt = track.calls.length;
  controller.abort();
  gate.resolve();
  const outcome = await running;
  assert.deepEqual([outcome.outcome, outcome.step], ['aborted', 'torch on']);
  const after = track.calls.slice(pendingAt);
  assert.equal(after.length, 1, 'only the unlock');
  assert.equal(after[0].exposureMode, 'continuous');
  assert.equal(measure.calls.length, 1, 'no reading after the abort');
  // The pending call did switch the flashlight on; torchOn says so.
  assertLeft(outcome, track, camera, { torch: true });
});

test('a camera switch during the sequence counts as aborted', async () => {
  const track = lockableTrack();
  const camera = await cameraWith(track);
  const measure = fakeMeasure(track, { at: { 1: async () => { camera.stop(); return ON; } } });
  const outcome = await runComparison({ camera, measure, timers: manualTimers() });
  assert.deepEqual([outcome.outcome, outcome.reason, outcome.step], ['aborted', 'camera changed', 'on']);
  assert.equal(isManual(track), false);
});
