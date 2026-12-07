// Runs the flashlight off/on comparison (differential.js) with the camera locked
// (camera.js). Not on the page yet. Everything is injected, so it runs without a
// DOM; frames and readings stay on the device. Untested on a real phone.
//
// Sequence: lock exposure and white balance, switch the flashlight off, read
// (off), on, read (on), off, read (off again), compute, then switch on once more
// and take a fresh reading whose observed colour is kept for the same-thing check.
// Every read skips CONFIG.flashlight.settleFrames first. Every torch switch goes
// through torchWhileLocked, and camera.syncTorch keeps camera.torchOn truthful.
//
// Exports
//   runComparison({camera, measure, signal, timers, options}) -> Promise<outcome>
//     camera   createCameraControl() object: uses .stream and .syncTorch(track, on)
//     measure  async ({settleFrames, signal}) => pipeline reading or null. Must skip
//              `settleFrames` frames, then return the reading of a full window, taken
//              with no calibration set (only reading.observed, .stats and .noise are
//              used). It may stop when `signal` aborts.
//     signal   optional AbortSignal: camera switch, leaving the page, cancel
//     timers   optional {setTimeout, clearTimeout}; default the global ones
//     options  optional overrides of CONFIG.differential, plus settleFrames
//   sameThingAs(reference, reading, tolerance?) -> boolean
//     true when reading.observed lies within `tolerance` (OKLab distance, default
//     CONFIG.differential.sameThingTolerance) of `reference` ({r,g,b}, sRGB 0-255)
//
// The outcome, always all of these fields:
//   outcome      'success' | 'fallback' (use the plain flashlight) | 'aborted'
//   reason       null on success; 'aborted' or 'camera changed' when aborted; else
//                the first failure: lock ('unsupported', 'no camera', 'rejected',
//                'not applied'), torch ('no torch', 'rejected', 'torch not
//                applied', 'lock lost'), reading ('timeout', 'no reading') or the
//                differentialColour reason ('clipped', 'mixed', 'unsteady', 'weak',
//                'drift')
//   step         null on success, else where it stopped: 'start', 'lock',
//                'torch off', 'off', 'torch on', 'on', 'torch off again',
//                'off again', 'compute', 'torch on again', 'reference'
//   unlockFailed true when the camera could not be confirmed unlocked (exposure or
//                white balance may still be manual). Always false on success.
//   result       success only: the differentialColour result (ok, linear, colour,
//                noise, gains); else null
//   reference    success only: observed {r,g,b} of the fresh reading taken after the
//                final switch on; else null
//   sameThing    success only: (reading) => sameThingAs(reference, reading); else null
//   release      success only: () => Promise<boolean>, unlocks the camera (true when
//                confirmed) and syncs torchOn. Only the first call unlocks; later
//                calls return the same promise. Else null.
//
// Camera state left behind:
//   success   flashlight on, camera still locked until release()
//   fallback  camera unlocked; the flashlight as the last step left it
//   aborted   camera unlocked; the flashlight is never switched on after the abort
//             (a torch call already pending may still have switched it on)
// A pending lock or torch call is always awaited before unlocking, so nothing is
// locked behind the caller's back; camera.torchOn matches the track throughout.

import { videoTrackOf, lockCamera, torchWhileLocked, unlockCamera } from './camera.js';
import { differentialColour } from './differential.js';
import { srgbToLinear, linearToOklab } from './color.js';
import { CONFIG } from './config.js';

const linearOf = ({ r, g, b }) => [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];

export function sameThingAs(reference, reading, tolerance = CONFIG.differential.sameThingTolerance) {
  if (!reference || !reading?.observed) return false;
  const a = linearToOklab(linearOf(reference));
  const b = linearToOklab(linearOf(reading.observed));
  const distance = Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
  return Number.isFinite(distance) && distance <= tolerance;
}

function settingsOf(track) {
  try {
    return track.getSettings() ?? null;
  } catch {
    return null;
  }
}

export async function runComparison({ camera, measure, signal, timers, options = {} } = {}) {
  const o = { ...CONFIG.differential, ...options };
  const settleFrames = options.settleFrames ?? CONFIG.flashlight.settleFrames;
  const setTimer = timers?.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
  const clearTimer = timers?.clearTimeout ?? ((id) => globalThis.clearTimeout(id));

  const track = videoTrackOf(camera?.stream);
  const sync = (on) => camera?.syncTorch?.(track, on);
  let lock = null;

  const finish = async (outcome, reason, step, unlockFailed = false) => {
    if (lock) {
      const held = lock;
      lock = null;
      unlockFailed = !(await unlockCamera(track, held));
      sync();
    }
    return { outcome, reason, step, unlockFailed, result: null, reference: null, sameThing: null, release: null };
  };
  // Checked after every await: an abort or a camera change stops before the next call.
  const interrupted = (step) => {
    if (signal?.aborted) return finish('aborted', 'aborted', step);
    if (videoTrackOf(camera?.stream) !== track) return finish('aborted', 'camera changed', step);
    return null;
  };

  if (signal?.aborted) return finish('aborted', 'aborted', 'start');
  if (!track) return finish('fallback', 'no camera', 'lock');

  const locked = await lockCamera(track, { tolerance: o.settingTolerance });
  if (locked.state === 'locked') lock = locked.lock;
  sync();
  const stopped = interrupted('lock');
  if (stopped) return stopped;
  if (locked.state === 'unsupported') return finish('fallback', 'unsupported', 'lock');
  if (locked.state !== 'locked') {
    // lockCamera has already tried to put the modes back; confirm it did.
    const s = settingsOf(track);
    const stillManual = s?.exposureMode === 'manual' || s?.whiteBalanceMode === 'manual';
    return finish('fallback', locked.reason, 'lock', stillManual);
  }

  async function torch(on, step) {
    const r = await torchWhileLocked(track, lock, on);
    // 'lock lost' still applied the torch; the track's own report wins when it has one.
    sync(r.ok || r.reason === 'lock lost' ? on : undefined);
    return interrupted(step) ?? (r.ok ? null : finish('fallback', r.reason, step));
  }

  async function read(step) {
    let timer;
    let onAbort;
    const got = await new Promise((resolve) => {
      timer = setTimer(() => resolve({ timeout: true }), o.readingTimeoutMs);
      onAbort = () => resolve({ aborted: true });
      signal?.addEventListener?.('abort', onAbort, { once: true });
      Promise.resolve()
        .then(() => measure({ settleFrames, signal }))
        .then((reading) => resolve({ reading }), () => resolve({ reading: null }));
    });
    clearTimer(timer);
    signal?.removeEventListener?.('abort', onAbort);
    const stop = interrupted(step);
    if (stop) return { stop };
    if (got.timeout) return { stop: finish('fallback', 'timeout', step) };
    if (!got.reading?.observed) return { stop: finish('fallback', 'no reading', step) };
    return { reading: got.reading };
  }

  let stop = await torch(false, 'torch off');
  if (stop) return stop;
  const off = await read('off');
  if (off.stop) return off.stop;

  if ((stop = await torch(true, 'torch on'))) return stop;
  const on = await read('on');
  if (on.stop) return on.stop;

  if ((stop = await torch(false, 'torch off again'))) return stop;
  const offAfter = await read('off again');
  if (offAfter.stop) return offAfter.stop;

  const result = differentialColour({ off: off.reading, on: on.reading, offAfter: offAfter.reading }, o);
  if (!result.ok) return finish('fallback', result.reason, 'compute');

  if ((stop = await torch(true, 'torch on again'))) return stop;
  const fresh = await read('reference');
  if (fresh.stop) return fresh.stop;

  const reference = { ...fresh.reading.observed };
  const held = lock;
  lock = null;
  let releasing = null;
  const release = () => {
    releasing ??= (async () => {
      const ok = await unlockCamera(track, held);
      sync();
      return ok;
    })();
    return releasing;
  };
  return {
    outcome: 'success',
    reason: null,
    step: null,
    unlockFailed: false,
    result,
    reference,
    sameThing: (reading) => sameThingAs(reference, reading, o.sameThingTolerance),
    release,
  };
}
