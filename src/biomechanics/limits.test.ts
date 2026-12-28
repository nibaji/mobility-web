// Holds every movement to the biomechanics limits (limits.ts). Run `node src/biomechanics/report.ts <key>` to see
// the same failures with their times. An entry in `allowed` accepts one named failure of one movement up to a worst
// value, and needs a reason; it starts empty.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkMovement } from './check.ts';
import { describe } from './report.ts';
import { subjects } from './subjects.ts';

interface Allowance { id: string; worst: number; reason: string }
const allowed: Record<string, readonly Allowance[]> = {};

test('the checker covers every movement', () => {
  // 22 lessons, 33 routine moves and 19 powerlifting moves.
  assert.equal(subjects.length, 74);
  assert.equal(new Set(subjects.map(({ key }) => key)).size, 74);
  for (const key of Object.keys(allowed)) assert.ok(subjects.some((subject) => subject.key === key), `no movement ${key}`);
});

for (const subject of subjects) {
  test(`${subject.name} stays within human limits`, () => {
    const allowances = allowed[subject.key] ?? [];
    const found = checkMovement(subject);
    for (const { id } of allowances) assert.ok(found.some((finding) => finding.id === id), `the allowance for "${id}" is no longer needed`);
    const failing = found.filter(({ id, value }) => !allowances.some((entry) => entry.id === id && Math.abs(value) <= Math.abs(entry.worst)));
    assert.deepEqual(failing.map((finding) => describe(finding, subject.duration)), []);
  });
}
