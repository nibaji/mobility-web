import assert from 'node:assert/strict';
import { ankle, bridgePose, dimensions, duration, liftAt, shoulder } from './movement.ts';
import type { Point, Variant } from './movement.ts';

import { test } from 'node:test';
import { phaseAt } from '../instruction/definition.ts';
import { bridgeDefinition } from './definition.ts';

const { checkpoints, phases } = bridgeDefinition;

function approximately(actual: number, expected: number, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, `Expected ${actual} to be near ${expected}`);
}

function distance(first: Point, second: Point, lateral = 0) {
  return Math.hypot(first.x - second.x, first.y - second.y, lateral);
}

test('the six checkpoints are distinct in time, with continuous lift and lowering', () => {
  const heights = checkpoints.map(({ time }) => liftAt(time / duration));
  assert.equal(heights[0], 0);
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2] && heights[2] < heights[3]);
  assert.equal(heights[3], 1);
  assert.equal(heights[4], .5);
  assert.equal(heights[5], 0);
  assert.equal(phaseAt(phases, 2000).label, 'Hold');
  assert.equal(phaseAt(phases, 3000).label, 'Lower');
  assert.equal(phaseAt(phases, 5000).label, 'Reset');
});

test('contacts and link lengths are preserved in every sampled pose and variant', () => {
  const variants: Variant[] = ['standard', 'arch', 'knee-drift', 'partial'];
  for (const variant of variants) for (let sample = 0; sample <= 1000; sample++) {
    const pose = bridgePose(sample / 1000, variant);
    assert.deepEqual(pose.shoulder, shoulder);
    assert.deepEqual(pose.ankle, ankle);
    approximately(distance(shoulder, pose.hip), dimensions.trunk);
    approximately(distance(pose.hip, pose.knee, pose.drift), dimensions.thigh);
    approximately(distance(pose.knee, ankle, pose.drift), dimensions.shin);
  }
});

test('the top lines up and the comparison variants isolate the intended change', () => {
  const standard = bridgePose(.4, 'standard');
  const arch = bridgePose(.4, 'arch');
  const drift = bridgePose(.4, 'knee-drift');
  const partial = bridgePose(.4, 'partial');
  const trunkSlope = (standard.hip.y - shoulder.y) / (standard.hip.x - shoulder.x);
  const thighSlope = (standard.knee.y - standard.hip.y) / (standard.knee.x - standard.hip.x);
  approximately(trunkSlope, thighSlope, .03);
  assert.deepEqual(arch, { ...standard, arch: 18 });
  assert.equal(drift.arch, 0);
  assert.equal(drift.drift, 20);
  assert.deepEqual(drift.hip, standard.hip);
  assert.ok(partial.hip.y > standard.hip.y && partial.hip.y < bridgePose(0, 'standard').hip.y);
});
