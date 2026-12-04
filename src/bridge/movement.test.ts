import assert from 'node:assert/strict';
import { ankle, bridgePose, dimensions, duration, liftAt, shoulder } from './movement.ts';
import type { Point } from './movement.ts';

import { test } from 'node:test';
import { activeStep } from '../instruction/guided-definition.ts';
import { bridgeDefinition } from './definition.ts';

const { checkpoints } = bridgeDefinition;

function approximately(actual: number, expected: number, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, `Expected ${actual} to be near ${expected}`);
}

function distance(first: Point, second: Point) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

test('the six checkpoints are distinct in time, with continuous lift and lowering', () => {
  const heights = checkpoints.map(({ time }) => liftAt(time / duration));
  assert.equal(heights[0], 0);
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2] && heights[2] < heights[3]);
  assert.equal(heights[3], 1);
  assert.equal(heights[4], .5);
  assert.equal(heights[5], 0);
  for (const [time, step] of [[0, 0], [1, 1], [1999, 1], [2000, 2], [2999, 2], [3000, 3], [5000, 3]]) {
    assert.equal(activeStep(bridgeDefinition, time / duration), step);
  }
});

test('the static SVG reference geometry preserves link lengths and planted contacts across the cycle', () => {
  for (let sample = 0; sample <= 1000; sample++) {
    const pose = bridgePose(sample / 1000);
    assert.deepEqual(pose.shoulder, shoulder);
    assert.deepEqual(pose.ankle, ankle);
    approximately(distance(shoulder, pose.hip), dimensions.trunk);
    approximately(distance(pose.hip, pose.knee), dimensions.thigh);
    approximately(distance(pose.knee, ankle), dimensions.shin);
  }
});

test('the static SVG reference geometry aligns the shoulders, hips and knees at the top', () => {
  const { hip, knee } = bridgePose(.4);
  const trunkSlope = (hip.y - shoulder.y) / (hip.x - shoulder.x);
  const thighSlope = (knee.y - hip.y) / (knee.x - hip.x);
  approximately(trunkSlope, thighSlope, .03);
});
