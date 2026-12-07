import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openCamera, isStreamLive, stopStream, MESSAGES } from '../site/js/camera.js';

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
