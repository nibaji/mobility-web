import assert from 'node:assert/strict';
import { duration, liftAt } from './movement.ts';

import { test } from 'node:test';
import { activeStep } from '../instruction/guided-definition.ts';
import { bridgeDefinition } from './definition.ts';

const { checkpoints } = bridgeDefinition;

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
