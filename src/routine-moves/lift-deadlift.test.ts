import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, distance, scale, sub } from '../exercises/rig.ts';
import type { Vec } from '../exercises/rig.ts';
import { deadliftLifts } from './lift-deadlift.ts';
import { dot } from './sd-kit.ts';

/** Distance from a point to the segment between `from` and `to`. */
function off(point: Vec, from: Vec, to: Vec) {
  const line = sub(to, from);
  const t = Math.max(0, Math.min(1, dot(sub(point, from), line) / dot(line, line)));
  return distance(point, add(from, scale(line, t)));
}

for (const move of deadliftLifts) {
  test(`${move.key} keeps a bar in each closed hand and lists the same equipment`, () => {
    const names = move.pose(0).gym!.map(({ name }) => name);
    for (let i = 0; i <= 100; i++) {
      const pose = move.pose(i / 100);
      assert.deepEqual(pose.gym!.map(({ name }) => name), names);
      pose.halves.forEach(({ arm }, half) => {
        const { fingers, palm } = pose.handAims![half]!;
        const inside = add(arm[2], add(scale(fingers, 8.2), scale(palm, 3.2)));
        const gaps = pose.gym!.map((piece) => piece.shape === 'rod' && (piece.role === 'grip' || piece.role === 'hang') ? off(inside, piece.from, piece.to) : Infinity);
        assert.ok(Math.min(...gaps) < .2, `half ${half} is ${Math.min(...gaps).toFixed(1)} cm off its bar at ${i}%`);
      });
    }
  });
}
