import assert from 'node:assert/strict';
import { SONGS, createCarol } from './carol.js';

assert.ok(SONGS.length >= 4);
for (const { name, notes, meter, bars, bass, bpm } of SONGS) {
  assert.equal(notes.reduce((n, [, d]) => n + d, 0), meter * bars, name);
  assert.equal(bass.length, bars, name);
  assert.ok(bpm > 0);
  for (const [note, beat] of notes) {
    assert.ok(note === null || (Number.isInteger(note) && note >= 48 && note <= 84), name);
    assert.ok(Number.isFinite(beat) && beat > 0, name);
  }
  for (const entry of bass) for (const note of entry) assert.ok(Number.isInteger(note) && note >= 32 && note <= 72, name);
}

const automation = [], started = [], stopped = [], listeners = new Set();
const node = () => {
  const param = () => ({
    value: 1,
    setValueAtTime() {},
    exponentialRampToValueAtTime() {},
    linearRampToValueAtTime(value, time) { automation.push([value, time]); },
  });
  return {
    connect() {}, disconnect() {}, gain: param(), delayTime: param(), frequency: { value: 0 },
    start(t) { started.push(t); }, stop(t) { stopped.push(t); }
  };
};
const ctx = {
  currentTime: 0, state: 'running', createGain: node, createDelay: node, createWaveShaper: node, createOscillator: node,
  addEventListener(type, fn) { assert.equal(type, 'statechange'); listeners.add(fn); },
  removeEventListener(type, fn) { assert.equal(type, 'statechange'); listeners.delete(fn); }
};
const change = () => listeners.forEach(fn => fn());
const carol = createCarol(ctx, node());
try {
  carol.start();
  const first = started.length;
  assert.ok(first > 0);
  carol.start();
  assert.equal(started.length, first);
  assert.equal(listeners.size, 1);

  ctx.state = 'suspended';
  ctx.currentTime = 1.8;
  change();
  assert.equal(started.length, first);
  ctx.currentTime = 430.1;
  ctx.state = 'running';
  change();
  const afterSkip = started.slice(first);
  assert.ok(afterSkip.length > 0 && afterSkip.length < 40);
  assert.ok(afterSkip.every(t => t >= ctx.currentTime && t < ctx.currentTime + 1.5));

  carol.stop();
  assert.deepEqual(automation.at(-1), [0, ctx.currentTime + .8]);
  assert.equal(listeners.size, 0);
  assert.equal(stopped.at(-1), ctx.currentTime + .8);
  const afterStop = started.length;
  carol.stop();
  assert.equal(started.length, afterStop);

  carol.start();
  const afterRestart = started.slice(afterStop);
  assert.ok(afterRestart.length > 0);
  assert.ok(afterRestart.every(t => t >= ctx.currentTime + .8));
  assert.equal(listeners.size, 1);
} finally {
  carol.stop();
}
assert.equal(listeners.size, 0);
console.log('캐럴 악보, 예약 건너뛰기, 중복 시작, 페이드 정지, 재시작 검사 통과');
