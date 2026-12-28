import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exercises } from '../catalogue.ts';
import { liftTabs, oldRoutineHash, pageFromPath, routeFromHash } from '../navigation.ts';
import { powerlifting } from '../powerlifting.ts';
import { routine } from '../routine.ts';
import { routineVideos } from '../routine-videos.ts';

test('the routine has three groups and every written move has one to three cues', () => {
  assert.deepEqual(routine.map(({ name }) => name), ['Standing dynamic', 'Standing stretches and lunges', 'Mat']);
  const names = new Set<string>();
  for (const { items } of routine) {
    assert.ok(items.length > 5);
    for (const item of items) {
      if ('lesson' in item) continue;
      assert.ok(item.cues.length >= 1 && item.cues.length <= 3, `${item.name} needs one to three cues`);
      assert.ok(item.purpose.length > 15 && item.targets.length > 15, `${item.name} needs a purpose and targets`);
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

test('the routine and powerlifting pages have plain addresses', () => {
  assert.deepEqual(pageFromPath('/routine'), { name: 'routine' });
  assert.deepEqual(pageFromPath('/routine/'), { name: 'routine' });
  assert.deepEqual(pageFromPath('/powerlifting'), { name: 'powerlifting', tab: 'squat' });
  for (const tab of liftTabs) assert.deepEqual(pageFromPath(`/powerlifting/${tab}`), { name: 'powerlifting', tab });
  for (const path of ['/', '/index.html', '/routine/squat', '/powerlifting/press', '/powerlifting/bench/more']) assert.equal(pageFromPath(path), undefined);
  assert.equal(routeFromHash(oldRoutineHash), undefined);
});

test('each powerlifting tab starts with its lift, and every entry is written out once', () => {
  assert.deepEqual(powerlifting.map(({ name }) => name.toLowerCase()), [...liftTabs]);
  assert.deepEqual(powerlifting.map(({ items }) => 'name' in items[0] && items[0].name), ['Back squat', 'Paused bench press', 'Conventional deadlift']);
  const names = [...routine, ...powerlifting].flatMap(({ items }) => items.flatMap((item) => 'name' in item ? [item.name.toLowerCase()] : []));
  assert.equal(new Set(names).size, names.length);
});

test('the library never links to the personal pages', async () => {
  const { readFileSync } = await import('node:fs');
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
  const library = main.slice(main.indexOf('function Library'), main.indexOf('function ExerciseLink'));
  assert.ok(!/routine|daily|powerlifting/i.test(library), 'The library must not link to the personal pages');
});

test('every routine entry resolves, and 3D comes from a reused lesson or a registered routine move', async () => {
  const { routineGroups, powerliftingGroups } = await import('../routine-items.ts');
  const { moves } = await import('../routine-moves/registry.ts');
  const { activeStep } = await import('../instruction/guided-definition.ts');
  const entries = [...routineGroups, ...powerliftingGroups].flatMap(({ entries }) => entries);
  assert.equal(new Set(entries.map(({ key }) => key)).size, entries.length, 'Entry keys must be unique');
  for (const entry of entries) {
    assert.ok(entry.purpose && entry.targets && entry.steps.length > 0, `${entry.name} lacks info`);
    assert.equal(Boolean(entry.three), entry.lesson !== undefined || entry.key in moves, `${entry.name}: 3D only through a lesson or a registered move`);
    if (entry.lesson !== undefined || !entry.three) continue;
    const { instruction, presets } = entry.three;
    assert.equal(entry.preview, `/previews/routine-${entry.key}.png`);
    assert.equal(instruction.conventionalName, entry.name);
    assert.equal(instruction.duration, moves[entry.key].duration);
    assert.equal(presets, moves[entry.key].views);
    assert.deepEqual(instruction.steps.map(({ cues }) => cues[0]), entry.steps);
    assert.equal(instruction.safety, entry.caution ?? 'Stay in a comfortable range. Stop if you feel pain.');
    for (const [index, step] of instruction.steps.entries()) assert.equal(activeStep(instruction, step.pose / instruction.duration), index);
  }
  // The three sample moves have 3D; other registered moves join them without editing this test.
  const written = new Set(entries.filter((entry) => entry.lesson === undefined && entry.three).map(({ key }) => key));
  for (const key of ['arm-circles', 'standing-forward-fold', 'windshield-wipers-bent-knees']) assert.ok(written.has(key), `${key} lacks 3D`);
  assert.equal(written.size, Object.keys(moves).length, 'Every registered move reaches the gallery');
  assert.equal(entries.filter((entry) => entry.lesson !== undefined).length, 6);
});

test('videos belong to real moves, use https, and only the full neck roll is left without one', async () => {
  const { routineGroups, powerliftingGroups } = await import('../routine-items.ts');
  const entries = [...routineGroups, ...powerliftingGroups].flatMap(({ entries }) => entries);
  for (const key of Object.keys(routineVideos)) assert.ok(entries.some((entry) => entry.key === key), `No move for video ${key}`);
  for (const entry of entries) if (entry.video) assert.match(entry.video.url, /^https:\/\//);
  assert.deepEqual(entries.filter((entry) => !entry.video).map((entry) => entry.key), ['neck-circles']);
});
