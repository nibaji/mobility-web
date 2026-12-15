import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exercises } from '../catalogue.ts';
import { routeFromHash, routineHash } from '../navigation.ts';
import { routine } from '../routine.ts';

test('the routine has three groups and every written move has one to three cues', () => {
  assert.deepEqual(routine.map(({ name }) => name), ['Standing dynamic', 'Standing stretches and lunges', 'Mat']);
  const names = new Set<string>();
  for (const { items } of routine) {
    assert.ok(items.length > 5);
    for (const item of items) {
      if ('lesson' in item) continue;
      assert.ok(item.cues.length >= 1 && item.cues.length <= 3, `${item.name} needs one to three cues`);
      assert.ok(item.cues.every((cue) => cue.length > 10 && cue.length < 160), `${item.name} has an unusable cue`);
      assert.ok(!names.has(item.name), `${item.name} is listed twice`);
      names.add(item.name);
    }
  }
});

test('lessons the routine reuses exist, appear once, and keep the app’s own names', () => {
  const lessons = routine.flatMap(({ items }) => items.flatMap((item) => 'lesson' in item ? [item.lesson] : []));
  assert.deepEqual([...lessons].sort((a, b) => a - b), [9, 12, 15, 16, 20, 22]);
  for (const id of lessons) assert.ok(exercises.some((exercise) => exercise.id === id), `Exercise ${id} is missing`);
  const names = routine.flatMap(({ items }) => items.flatMap((item) => 'name' in item ? [item.name.toLowerCase()] : []));
  for (const id of lessons) {
    const name = exercises.find((exercise) => exercise.id === id)!.instruction.conventionalName.toLowerCase();
    assert.ok(!names.includes(name), `${name} is written out again instead of reused`);
  }
  assert.equal(exercises.find((exercise) => exercise.id === 20)!.instruction.conventionalName, 'Bird dog');
});

test('the routine page is not a lesson, and the library never links to it', async () => {
  assert.equal(routeFromHash(routineHash), undefined);
  const { readFileSync } = await import('node:fs');
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
  const library = main.slice(main.indexOf('function Library'), main.indexOf('function ExerciseLink'));
  assert.ok(!/routine|daily/i.test(library), 'The library must not link to the routine page');
});
