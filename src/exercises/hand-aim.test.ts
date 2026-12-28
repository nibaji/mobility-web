import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aimHand, mixWrist, readHand } from './hand-aim.ts';
import type { Limb } from './rig.ts';

test('a hand aimed by its joint angles reads back the same angles on both sides', () => {
  const arm: Limb = [[0, 30, 0], [5, 0, 3], [8, 4, 28]];
  const wanted = { turn: .7, back: .4, thumbward: -.2 };
  for (const right of [true, false]) {
    const read = readHand(arm, right, aimHand(arm, right, wanted));
    for (const key of ['turn', 'back', 'thumbward'] as const) assert.ok(Math.abs(read[key] - wanted[key]) < 1e-9, `${key} ${read[key]}`);
  }
});

test('with the upper arm hanging and the forearm forward, zero is thumb up and positive turns the palm up', () => {
  const arm: Limb = [[-13, 135, 0], [-13, 105, 0], [-13, 105, 25]];
  const level = aimHand(arm, true, { turn: 0, back: 0, thumbward: 0 });
  assert.ok(level.fingers[2] > .999 && level.palm[0] > .999, 'The right palm faces the midline');
  assert.ok(aimHand(arm, true, { turn: Math.PI / 2, back: 0, thumbward: 0 }).palm[1] > .999);
  assert.ok(aimHand(arm, true, { turn: 0, back: .5, thumbward: 0 }).fingers[0] < 0, 'Bending back moves the fingers away from the palm');
  assert.deepEqual(mixWrist({ turn: 0, back: 0, thumbward: 0 }, { turn: 1, back: 2, thumbward: 4 }, .5), { turn: .5, back: 1, thumbward: 2 });
});
