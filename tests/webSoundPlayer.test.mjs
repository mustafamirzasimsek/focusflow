import assert from 'node:assert/strict';
import test from 'node:test';
import { createWebSoundPlayer } from '../src/utils/webSoundPlayer.ts';

function fixture() {
  const calls = [];
  const ctx = {
    state: 'suspended', destination: {}, currentTime: 0,
    createGain() { return { connect() {}, disconnect() {}, gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime(value) { calls.push(`fade ${value}`); } } }; },
    resume() { calls.push('resume'); this.state = 'running'; return Promise.resolve(); },
    decodeAudioData(bytes) { calls.push('decode'); return Promise.resolve({ bytes }); },
    createBufferSource() { return {
      connect() { calls.push('connect'); },
      disconnect() { calls.push('disconnect'); },
      start() { calls.push('start'); },
      stop() { calls.push('stop'); },
    }; },
  };
  const player = createWebSoundPlayer(() => ctx, async () => { calls.push('load'); return new ArrayBuffer(4); });
  return { player, ctx, calls };
}

test('trusted interaction resumes synchronously; later timer and task cues reuse decoded buffers', async () => {
  const { player, calls } = fixture();
  assert.equal(await player.play(1, () => true), false);
  const unlock = player.unlock();
  assert.deepEqual(calls, ['resume']);
  player.prepare([1]);
  await unlock;
  assert.equal(await player.play(1, () => true), true);
  assert.equal(await player.play(1, () => true), true);
  assert.equal(calls.filter(x => x === 'load').length, 1);
  assert.equal(calls.filter(x => x === 'start').length, 2);
  player.stop();
  assert.equal(calls.filter(x => x === 'stop').length, 2);
});

test('suspended context and revoked tickets never claim to have started output', async () => {
  const { player, ctx, calls } = fixture();
  await player.unlock();
  ctx.state = 'suspended';
  assert.equal(await player.play(2, () => true), false);
  let allow = true;
  const awaiting = player.play(3, () => allow);
  allow = false;
  await player.unlock();
  assert.equal(await awaiting, false);
  assert.ok(!calls.includes('start'));
});

test('a rejected stale cue cannot stop an already playing alert', async () => {
  const { ctx, calls } = fixture();
  let failTap;
  const tapDownload = new Promise((_, reject) => { failTap = reject; });
  const player = createWebSoundPlayer(() => ctx, (source) => source === 1 ? tapDownload : Promise.resolve(new ArrayBuffer(4)));
  await player.unlock();
  const tap = player.play(1, () => true);
  assert.equal(await player.play(2, () => true), true);
  failTap(new Error('Unusable tap asset'));
  assert.equal(await tap, false);
  assert.ok(!calls.includes('stop'));
});

test('a decoded cue starts in the same turn as the touch', async () => {
  const { player, calls } = fixture();
  await player.unlock();
  await player.play(1, () => true, 'touch');
  calls.length = 0;
  void player.play(1, () => true, 'touch');
  assert.ok(calls.includes('start'));
});

test('touches layer over each other, an event fades them out instead of cutting them', async () => {
  const { player, calls } = fixture();
  await player.unlock();
  await player.play(1, () => true, 'touch');
  await player.play(1, () => true, 'touch');
  assert.ok(!calls.includes('stop'));
  await player.play(2, () => true, 'layer');
  assert.ok(!calls.includes('stop'));
  await player.play(3, () => true);
  assert.equal(calls.filter((call) => call === 'stop').length, 2);
  assert.equal(calls.filter((call) => call === 'fade 0').length, 2);
});

test('a cue that could not be loaded is not asked for again at every tap', async () => {
  const { ctx } = fixture();
  let online = false, asked = 0, now = 0;
  const player = createWebSoundPlayer(() => ctx, async () => {
    asked += 1;
    if (!online) throw new Error('offline');
    return new ArrayBuffer(4);
  }, () => now);
  await player.unlock();
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  for (let tap = 0; tap < 5; tap += 1) { player.prepare([1, 2, 3]); await settle(); }
  assert.equal(asked, 3);
  online = true;
  assert.equal(await player.play(1, () => true), true, 'a sound that is needed now is always tried');
  now = 20_000; player.prepare([1, 2, 3]); await settle();
  assert.equal(asked, 6);
  now = 60_000; player.prepare([1, 2, 3]); await settle();
  assert.equal(asked, 6);
});
