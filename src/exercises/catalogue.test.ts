import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exerciseGroups, exercises } from '../catalogue.ts';
import { catSpine, quadruped } from './quadruped.ts';
import { distance, lengths } from './rig.ts';
import { exercisePose } from './movement.ts';
import { exerciseHref, routeFromHash } from '../navigation.ts';
import { videoReferences } from '../video-references.ts';
import type { MovementId } from './movement.ts';
import type { Pose, Vec } from './rig.ts';

function near(actual: number, expected: number, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, `Expected ${expected}, got ${actual}`);
}

function maxPoseDiff(a: Pose, b: Pose) {
  let maxDist = 0;
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < 3; i++) {
      maxDist = Math.max(maxDist, distance(a.halves[s].arm[i], b.halves[s].arm[i]));
      maxDist = Math.max(maxDist, distance(a.halves[s].leg[i], b.halves[s].leg[i]));
    }
    maxDist = Math.max(maxDist, distance(a.halves[s].foot, b.halves[s].foot));
  }
  for (let i = 0; i < Math.min(a.spine.length, b.spine.length); i++) {
    maxDist = Math.max(maxDist, distance(a.spine[i], b.spine[i]));
  }
  maxDist = Math.max(maxDist, distance(a.crown, b.crown));
  return maxDist;
}

function checkNoPenetration(pose: Pose, id: number) {
  const points: Vec[] = [pose.crown, ...pose.spine, ...pose.contacts];
  for (const half of pose.halves) {
    points.push(...half.arm, ...half.leg, half.foot);
  }
  for (const point of points) {
    assert.ok(point[1] >= -1e-7, `Ground penetration on module ${id}: y=${point[1]}`);
    if (id === 7 || id === 8) {
      assert.ok(point[2] <= 22.001, `Wall penetration on module ${id}: z=${point[2]}`);
    }
  }
}

test('all 22 chart entries have a consistent definition, safety cue and evidence', () => {
  assert.deepEqual(exercises.map(e => e.id), Array.from({ length: 22 }, (_, i) => i + 1));
  assert.equal(exerciseGroups.length, 5);
  assert.deepEqual(exercises.filter(e => e.interpretation === 'needs confirmation').map(e => e.id), [1, 6, 7, 8, 13, 17, 20, 21]);
  assert.deepEqual(exercises.filter(e => e.availability === 'static').map(e => e.id), [10, 14]);
  for (const { instruction: item, id } of exercises) {
    assert.ok(item.steps.length >= 3 && item.safety && item.references.length > 0, `Module ${id}`);
    assert.ok(item.steps.every(step => step.cues.length <= 3 && step.cues.length > 0));
    assert.ok(item.steps.every(step => step.from >= 0 && step.to <= item.duration && step.pose <= item.duration));
    assert.ok(item.checkpoints.every((point, index) => point.time >= 0 && point.time <= item.duration
      && (index === 0 || point.time > item.checkpoints[index - 1].time)), `Checkpoint order ${id}`);
    assert.ok(item.angles.some(angle => angle.id === item.defaultAngle));
    assert.equal(item.reviewStatus, 'provisional');
  }
});

test('route serialization preserves chart identities and legacy bridge links', () => {
  for (const { id } of exercises) for (const mode of ['Learn', 'Inspect'] as const) {
    assert.deepEqual(routeFromHash(exerciseHref(id, mode)), { id, mode });
  }
  assert.deepEqual(routeFromHash('#learn'), { id: 22, mode: 'Learn' });
  assert.deepEqual(routeFromHash('#inspect'), { id: 22, mode: 'Inspect' });
  for (const invalid of ['#exercise/0/learn', '#exercise/23/inspect', '#exercise/10/other', '#library']) {
    assert.equal(routeFromHash(invalid), undefined);
  }
});

test('all new SVG geometry preserves limb lengths, rigid feet and ground/wall clearance', () => {
  for (let id = 1; id <= 21; id++) {
    for (const variant of ['standard', 'mistake', 'partial'] as const) {
      let expectedFoot: number | undefined;
      for (let frame = 0; frame <= 40; frame++) {
        const pose = exercisePose(id as MovementId, frame / 40, variant);
        checkNoPenetration(pose, id);
        for (const half of pose.halves) {
          near(distance(half.arm[0], half.arm[1]), lengths.upper);
          near(distance(half.arm[1], half.arm[2]), lengths.fore);
          near(distance(half.leg[0], half.leg[1]), lengths.thigh);
          near(distance(half.leg[1], half.leg[2]), lengths.shin);
          const footLength = distance(half.leg[2], half.foot);
          if (expectedFoot === undefined) expectedFoot = footLength;
          else near(footLength, expectedFoot);
        }
      }
    }
  }
});

test('loop boundaries, side transitions and continuous displacements stay bounded', () => {
  const staticIds = new Set([10, 14]);
  for (let id = 1; id <= 21; id++) {
    for (const variant of ['standard', 'mistake', 'partial'] as const) {
      const start = exercisePose(id as MovementId, 0, variant);
      const end = exercisePose(id as MovementId, 1, variant);
      assert.ok(maxPoseDiff(start, end) < 1e-6, `Loop discontinuity on module ${id} (${variant})`);
      if (staticIds.has(id)) continue;
      let prev = start;
      let maxDelta = 0;
      for (let frame = 1; frame <= 200; frame++) {
        const curr = exercisePose(id as MovementId, frame / 200, variant);
        maxDelta = Math.max(maxDelta, maxPoseDiff(prev, curr));
        prev = curr;
      }
      assert.ok(maxDelta < 9.5, `Excessive frame jump (${maxDelta.toFixed(2)}) on module ${id} (${variant})`);
    }
  }
});

test('biomechanical constraints, effort regions and cue-to-motion consistency hold', () => {
  // Ex 14: sagittal upward knee flexion rather than sideways cross-body fold
  const scorp = exercisePose(14, 0.25, 'standard');
  assert.ok(scorp.halves[0].leg[2][1] > scorp.halves[0].leg[1][1], 'Scorpion prep lifts foot upward');
  assert.ok(Math.abs(scorp.halves[0].leg[2][0] - scorp.halves[0].leg[1][0]) < 2, 'Scorpion prep keeps knee sagittal');

  // Ex 16: swings across midline first (0..0.25), then outward (0.25..0.5), with right leg moving first
  const sideAcross = exercisePose(16, 0.16, 'standard');
  const sideOut = exercisePose(16, 0.37, 'standard');
  assert.ok(sideAcross.halves[1].leg[2][0] < sideAcross.halves[1].leg[0][0], 'Ex 16 swings across front first');
  assert.ok(sideOut.halves[1].leg[2][0] > sideOut.halves[1].leg[0][0], 'Ex 16 swings outward second');

  // Ex 19: heel lifts with planted toes at p=0.25; toes lift above heel/flat at p=0.75
  const heelRaise = exercisePose(19, 0.25, 'standard');
  const toeRaise = exercisePose(19, 0.75, 'standard');
  assert.ok(heelRaise.halves[0].leg[2][1] > 9 && Math.abs(heelRaise.halves[0].foot[1] - 3) < 1e-6);
  assert.ok(toeRaise.halves[0].foot[1] > toeRaise.halves[0].leg[2][1] + 1.5, 'Ex 19 toes clearly rise above ankle');
  assert.ok(Math.abs(toeRaise.halves[0].leg[2][1] - 5.8) < 0.4, 'Ex 19 heel stays near ground during toe raise');

  // Ex 11: gaze turns toward lifted elbow rather than staying fixed straight down
  const rotStart = exercisePose(11, 0, 'standard');
  const rotPeak = exercisePose(11, 0.25, 'standard');
  assert.ok(Math.abs(rotPeak.face[0] - rotStart.face[0]) > 0.5, 'Ex 11 head turns with thoracic rotation');

  // Effort anchors follow the exercise region rather than hardcoding chest for lower-body drills
  assert.ok(exercisePose(18, 0.25, 'standard').effort[1] < 25, 'Ex 18 effort targets ankle');
  assert.ok(exercisePose(19, 0.25, 'standard').effort[1] < 40, 'Ex 19 effort targets lower leg');
  assert.ok(exercisePose(20, 0.25, 'standard').effort[2] < 10, 'Ex 20 effort targets core/trunk');
});

test('rounding and arching preserve the Cat and Camel spine length and support locations', () => {
  const start = quadruped(12, 0, 'standard');
  for (let frame = 0; frame <= 40; frame++) {
    const pose = quadruped(12, frame / 40, 'standard');
    for (let i = 1; i < pose.spine.length; i++) near(distance(pose.spine[i - 1], pose.spine[i]), lengths.trunk / 8);
    for (const [index, half] of pose.halves.entries()) {
      near(distance(half.arm[2], start.halves[index].arm[2]), 0);
      near(distance(half.leg[1], start.halves[index].leg[1]), 0);
      assert.ok(distance(half.arm[0], half.arm[2]) > 48, 'Supporting arms stay nearly straight');
    }
  }
  assert.ok(catSpine(.9)[4][1] > catSpine(0)[4][1]);
  assert.ok(catSpine(-.9)[4][1] < catSpine(0)[4][1]);
});

test('supported and stationary contact geometry stays consistent through each sampled motion', () => {
  for (let frame = 0; frame <= 40; frame++) {
    const t = frame / 40;
    const single = exercisePose(7, t, 'standard');
    for (const contact of single.contacts) if (contact[1] > 6) near(contact[2], 22);
    const wall = exercisePose(8, t, 'standard');
    for (const half of wall.halves) { near(half.arm[1][2], 22); near(half.arm[2][2], 22); }
    for (const id of [15, 16, 17, 19] as const) {
      const pose = exercisePose(id, t, 'standard');
      near(distance(pose.halves[0].arm[2], [-33, 106, 21]), 0);
    }
    // Ex 18: resting foot stays planted on floor (y=6 ankle, y~3 toes), and during active circle ankle stays steady
    const ankle = exercisePose(18, t, 'standard');
    const restingIdx = t < 0.5 ? 1 : 0;
    near(ankle.halves[restingIdx].leg[2][1], 6);
  }
  const midCircleA = exercisePose(18, 0.2, 'standard').halves[0].leg[2];
  const midCircleB = exercisePose(18, 0.3, 'standard').halves[0].leg[2];
  assert.ok(distance(midCircleA, midCircleB) < 2, 'Ex 18 circling ankle stays steady near peak');
});

test('YouTube references cover all 22 modules with valid links, publishers and strict CSP compliance', () => {
  for (let id = 1; id <= 22; id++) {
    const ref = videoReferences[id];
    assert.ok(ref, `Missing video reference for module ${id}`);
    assert.ok(ref.title.length > 3 && ref.publisher.length > 2);
    assert.match(ref.url, /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
  }
  const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
  assert.match(headers, /default-src 'self'/);
  assert.doesNotMatch(headers, /youtube\.com/);
});
