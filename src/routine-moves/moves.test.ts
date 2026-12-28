import assert from 'node:assert/strict';
import { test } from 'node:test';
import { powerlifting } from '../powerlifting.ts';
import { routine } from '../routine.ts';
import { checks } from './harness.ts';
import { moves } from './registry.ts';

const writtenKeys = new Set([...routine, ...powerlifting].flatMap(({ items }) => items.flatMap((item) =>
  'name' in item ? [item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')] : [])));

test('every registered routine move matches a written move and plays a loop', () => {
  assert.ok(Object.keys(moves).length > 0);
  for (const [key, move] of Object.entries(moves)) {
    assert.equal(move.key, key);
    assert.ok(writtenKeys.has(key), `${key} matches no written move in src/routine.ts or src/powerlifting.ts`);
    assert.ok(move.duration >= 2000 && move.duration <= 30000, `${key} has an unusable duration`);
    assert.ok(move.views.length >= 1);
    assert.ok(move.still === undefined || (move.still >= 0 && move.still <= 1), `${key} still is outside the loop`);
  }
});

for (const [key, move] of Object.entries(moves)) {
  for (const [name, check] of Object.entries(checks)) {
    test(`${key} ${name}`, () => assert.deepEqual(check(move), []));
  }
}
