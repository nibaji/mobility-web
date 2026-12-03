import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interruptionThresholdMs, PlaybackEngine } from './engine.ts';
import type { FrameClock } from './engine.ts';

function fixture() {
  let time = 0;
  let next = 0;
  const callbacks = new Map<number, () => void>();
  const clock: FrameClock = {
    now: () => time,
    request(callback) { callbacks.set(++next, callback); return next; },
    cancel(id) { callbacks.delete(id); },
  };
  const engine = new PlaybackEngine(6000, clock);
  function advance(ms: number, render = true) {
    time += ms;
    if (render) {
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const callback of pending) callback();
    }
  }
  return { engine, advance, callbacks };
}

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `Expected ${expected}, got ${actual}`);
}

test('pause freezes the displayed progress and resume excludes the paused time', () => {
  const { engine, advance, callbacks } = fixture();
  engine.start();
  advance(400);
  advance(10, false);
  engine.pause();
  close(engine.read().progress, 400 / 6000);
  assert.equal(callbacks.size, 0);
  advance(12000);
  engine.start();
  advance(200);
  close(engine.read().progress, .1);
});

test('speed changes settle elapsed time at the previous speed without restarting', () => {
  const { engine, advance, callbacks } = fixture();
  engine.start();
  advance(300);
  advance(100, false);
  engine.setSpeed(2);
  advance(300);
  close(engine.read().progress, 1000 / 6000);
  assert.equal(callbacks.size, 1);
});

test('manual seeking cancels advancement and can reach both endpoints', () => {
  const { engine, advance } = fixture();
  engine.start();
  engine.seek(2);
  advance(400);
  assert.deepEqual(engine.read(), { status: 'idle', progress: 1, speed: 1 });
  engine.start();
  assert.equal(engine.read().progress, 0);
  engine.seek(-.5);
  assert.equal(engine.read().progress, 0);
});

test('step playback stops exactly at the boundary and can be replayed', () => {
  const { engine, advance, callbacks } = fixture();
  engine.start({ from: .25, to: .375 });
  advance(500);
  advance(250);
  assert.equal(engine.read().status, 'complete');
  assert.equal(engine.read().progress, .375);
  assert.equal(callbacks.size, 0);
  engine.restart();
  assert.equal(engine.read().progress, .25);
});

test('looping uses the remaining elapsed time after the end', () => {
  const { engine, advance } = fixture();
  engine.seek(.95);
  engine.setLoop(true);
  engine.start();
  advance(450);
  close(engine.read().progress, .025);
  assert.equal(engine.read().status, 'playing');
  engine.setLoop(false);
  engine.seek(.99);
  engine.start();
  advance(100);
  assert.equal(engine.read().status, 'complete');
});

test('foreground interruptions over 500 ms pause at the previous displayed pose', () => {
  const { engine, advance } = fixture();
  engine.start();
  advance(interruptionThresholdMs);
  close(engine.read().progress, 500 / 6000);
  advance(interruptionThresholdMs + 1);
  assert.equal(engine.read().status, 'paused');
  close(engine.read().progress, 500 / 6000);
});

test('a speed change during a foreground interruption also pauses', () => {
  const { engine, advance } = fixture();
  engine.start();
  advance(300);
  advance(2000, false);
  engine.setSpeed(.5);
  assert.deepEqual(engine.read(), { status: 'paused', progress: .05, speed: .5 });
});

test('duplicate starts and cancelled callbacks cannot create another active frame', () => {
  const { engine, advance, callbacks } = fixture();
  engine.start();
  const stale = [...callbacks.values()][0];
  engine.start();
  assert.equal(callbacks.size, 1);
  engine.pause();
  engine.start();
  stale();
  assert.equal(callbacks.size, 1);
  advance(500);
  close(engine.read().progress, 500 / 6000);
  engine.dispose();
  assert.equal(callbacks.size, 0);
  engine.start();
  assert.equal(callbacks.size, 0);
});

test('timing stays within one frame at 30, 60 and 120 Hz', () => {
  for (const frequency of [30, 60, 120]) {
    const { engine, advance } = fixture();
    engine.setSpeed(1.25);
    engine.start();
    const interval = 1000 / frequency;
    let elapsed = 0;
    while (engine.read().status === 'playing' && elapsed < 5000) {
      elapsed += interval;
      advance(interval);
    }
    assert.equal(engine.read().status, 'complete');
    assert.ok(Math.abs(elapsed - 4800) <= interval + 1e-8);
  }
});
