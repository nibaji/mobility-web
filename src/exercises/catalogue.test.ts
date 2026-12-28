import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exerciseGroups, exercises } from '../catalogue.ts';
import { content } from './content.ts';
import { catSpine, quadruped } from './quadruped.ts';
import { ballOfFoot, frontRailHand, sideRailHand, wallDepth } from './upright.ts';
import { distance, lengths, sides } from './rig.ts';
import { exercisePose } from './movement.ts';
import { exerciseHref, routeFromHash } from '../navigation.ts';
import { videoReferences } from '../video-references.ts';
import type { MovementId } from './movement.ts';
import type { Pose, Vec } from './rig.ts';

function near(actual: number, expected: number, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, `Expected ${expected}, got ${actual}`);
}

function segmentDistance3D(a: Vec, b: Vec, c: Vec, d: Vec) {
  let min = Infinity;
  for (let i = 0; i <= 16; i++) {
    const ti = i / 16;
    const p: Vec = [a[0] + (b[0] - a[0]) * ti, a[1] + (b[1] - a[1]) * ti, a[2] + (b[2] - a[2]) * ti];
    for (let j = 0; j <= 16; j++) {
      const tj = j / 16;
      const q: Vec = [c[0] + (d[0] - c[0]) * tj, c[1] + (d[1] - c[1]) * tj, c[2] + (d[2] - c[2]) * tj];
      min = Math.min(min, distance(p, q));
    }
  }
  return min;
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
    // In a heel raise the shoe bends at the ball, so its unbent toe point may pass just below the floor.
    // The rendered shoe is checked against the floor in three-scene.test.ts.
    const toe: Vec = id === 19 ? [half.foot[0], half.foot[1] + 1, half.foot[2]] : half.foot;
    points.push(...half.arm, ...half.leg, toe);
  }
  for (const point of points) {
    assert.ok(point[1] >= -1e-7, `Ground penetration on module ${id}: y=${point[1]}`);
    if (id === 7 || id === 8) {
      assert.ok(point[2] <= wallDepth + .001, `Wall penetration on module ${id}: z=${point[2]}`);
    }
  }
}

test('all 22 chart entries have a consistent definition, safety cue and evidence', () => {
  assert.deepEqual(exercises.map(e => e.id), Array.from({ length: 22 }, (_, i) => i + 1));
  assert.equal(exerciseGroups.length, 5);
  const grouped = exerciseGroups.flatMap(({ entries }) => entries.map(({ id }) => id));
  assert.deepEqual(grouped.sort((a, b) => a - b), exercises.map(e => e.id), 'Each entry sits in one group');
  assert.ok(exerciseGroups.find(({ name }) => name === 'Shoulder mobility')!.entries.some(({ id }) => id === 21));
  assert.deepEqual(exercises.filter(e => e.interpretation === 'needs confirmation').map(e => e.id), [1, 6, 7, 8, 13, 14, 17, 20, 21]);
  assert.ok(exercises.every((exercise) => exercise.availability === 'animated'));
  for (const { instruction: item, id } of exercises) {
    assert.ok(item.steps.length >= 3 && item.safety && (id === 14 || item.references.length > 0), `Module ${id}`);
    assert.ok(item.steps.every(step => step.cues.length <= 3 && step.cues.length > 0));
    assert.ok(item.steps.every((step, index, steps) => step.start >= 0 &&
      step.pose >= step.start && step.pose <= item.duration && (!index || step.pose > steps[index - 1].pose)));
    assert.ok(item.checkpoints.every((point, index) => point.time >= 0 && point.time <= item.duration
      && (index === 0 || point.time > item.checkpoints[index - 1].time)), `Checkpoint order ${id}`);
    assert.equal(item.reviewStatus, 'provisional');
  }
});

test('route serialization preserves chart identities and legacy URLs', () => {
  for (const { id } of exercises) {
    assert.deepEqual(routeFromHash(exerciseHref(id)), { id });
    for (const mode of ['learn', 'inspect']) assert.deepEqual(routeFromHash(`${exerciseHref(id)}/${mode}`), { id });
  }
  assert.deepEqual(routeFromHash('#learn'), { id: 22 });
  assert.deepEqual(routeFromHash('#inspect'), { id: 22 });
  for (const invalid of ['#exercise/0/learn', '#exercise/23/inspect', '#exercise/10/other', '#library']) {
    assert.equal(routeFromHash(invalid), undefined);
  }
});

test('standard movement geometry preserves limb lengths, rigid feet and ground/wall clearance across 1,001 samples', () => {
  for (let id = 1; id <= 21; id++) {
    let expectedFoot: number | undefined;
    for (let frame = 0; frame <= 1000; frame++) {
      const pose = exercisePose(id as MovementId, frame / 1000);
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
});

test('arms follow adult proportions for the figure', () => {
  // Shoulder-to-wrist length is about a third of stature; the upper arm is the longer segment.
  const stature = exercisePose(4, 0).crown[1] + 6;
  const reach = lengths.upper + lengths.fore;
  assert.ok(reach / stature > .32 && reach / stature < .35, `Arm reach is ${(reach / stature).toFixed(2)} of stature`);
  assert.ok(lengths.upper / lengths.fore > 1.1 && lengths.upper / lengths.fore < 1.3);
});

test('loop boundaries, side transitions and continuous displacements stay bounded across 1,001 samples', () => {
  for (let id = 1; id <= 21; id++) {
    const start = exercisePose(id as MovementId, 0);
    const end = exercisePose(id as MovementId, 1);
    assert.ok(maxPoseDiff(start, end) < 1e-6, `Loop discontinuity on module ${id}`);
    let prev = start;
    let maxDelta = 0;
    for (let frame = 1; frame <= 1000; frame++) {
      const curr = exercisePose(id as MovementId, frame / 1000);
      maxDelta = Math.max(maxDelta, maxPoseDiff(prev, curr));
      prev = curr;
    }
    assert.ok(maxDelta < 1.6, `Excessive frame jump (${maxDelta.toFixed(2)}) on module ${id}`);
  }
  // Ex 18 direction reversals at p=0.25 and p=0.75 decelerate smoothly to zero angular speed.
  for (const center of [0.25, 0.75]) {
    const legIdx = center === 0.25 ? 0 : 1;
    const before = exercisePose(18, center - 0.001).halves[legIdx].foot;
    const at = exercisePose(18, center).halves[legIdx].foot;
    const after = exercisePose(18, center + 0.001).halves[legIdx].foot;
    assert.ok(distance(before, at) < 0.05 && distance(at, after) < 0.05, `Ex 18 snap at p=${center}`);
  }
});

test('biomechanical constraints, effort regions and cue-to-motion consistency hold', () => {
  // Ex 14: sagittal upward knee flexion rather than sideways cross-body fold
  const scorp = exercisePose(14, 0.25);
  assert.ok(scorp.halves[0].leg[2][1] > scorp.halves[0].leg[1][1], 'Scorpion prep lifts foot upward');
  assert.ok(Math.abs(scorp.halves[0].leg[2][0] - scorp.halves[0].leg[1][0]) < 2, 'Scorpion prep keeps knee sagittal');

  // Ex 16: swings across midline first (0..0.25), then outward (0.25..0.5), with right leg moving first
  const sideAcross = exercisePose(16, 0.16);
  const sideOut = exercisePose(16, 0.37);
  assert.ok(sideAcross.halves[1].leg[2][0] < sideAcross.halves[1].leg[0][0], 'Ex 16 swings across front first');
  assert.ok(sideOut.halves[1].leg[2][0] > sideOut.halves[1].leg[0][0], 'Ex 16 swings outward second');

  // Ex 19: heel lifts with planted toes at p=0.25; toes lift above heel/flat at p=0.75
  const heelRaise = exercisePose(19, 0.25);
  const toeRaise = exercisePose(19, 0.75);
  assert.ok(heelRaise.halves[0].leg[2][1] > 8.5 && heelRaise.halves[0].leg[2][2] > 0);
  assert.equal(heelRaise.contacts.at(-1)![2], ballOfFoot, 'Ex 19 heel raise pivots on the ball of the foot');
  assert.ok(toeRaise.halves[0].foot[1] > toeRaise.halves[0].leg[2][1] + 1.5, 'Ex 19 toes clearly rise above ankle');
  assert.ok(Math.abs(toeRaise.halves[0].leg[2][1] - 5.8) < 0.4, 'Ex 19 heel stays near ground during toe raise');

  // Ex 11: head turns with thoracic rotation, shoulder width is constant, and supporting arm stays completely stable.
  const rotStart = exercisePose(11, 0);
  const rotPeak = exercisePose(11, 0.25);
  assert.ok(Math.abs(rotPeak.face[0] - rotStart.face[0]) > 0.5, 'Ex 11 head turns with thoracic rotation');
  assert.ok(rotPeak.halves[0].arm[0][1] - rotPeak.halves[1].arm[0][1] >= 18, 'Ex 11 working shoulder rotates clearly upward');
  const rest = exercisePose(11, 0);
  for (let frame = 0; frame <= 1000; frame++) {
    const p = frame / 1000;
    const pose = exercisePose(11, p);
    near(distance(pose.halves[0].arm[0], pose.halves[1].arm[0]), 26, 1e-6);
    const supIdx = p < 0.5 ? 1 : 0;
    near(distance(pose.halves[supIdx].arm[0], rest.halves[supIdx].arm[0]), 0, 1e-6);
    near(distance(pose.halves[supIdx].arm[1], rest.halves[supIdx].arm[1]), 0, 1e-6);
  }

  // Ex 16 & 17: 3D clearance from standing leg and both rail segments across 1,001 samples on both sides.
  const railSegments: Array<[Vec, Vec]> = [
    [[-74, 0, 40], [-74, 104, 40]], [[74, 0, 40], [74, 104, 40]], [[-76, 104, 40], [76, 104, 40]],
  ];
  for (let frame = 0; frame <= 1000; frame++) {
    const p = frame / 1000;
    const pose17 = exercisePose(17, p);
    for (const half of pose17.halves) {
      const legSegs: Array<[Vec, Vec]> = [[half.leg[0], half.leg[1]], [half.leg[1], half.leg[2]], [half.leg[2], half.foot]];
      for (const [a, b] of legSegs) for (const [c, d] of railSegments) {
        assert.ok(segmentDistance3D(a, b, c, d) >= 12, `Ex 17 rail collision (t=${p})`);
      }
    }

    const pose16 = exercisePose(16, p);
    const local = p < 0.5 ? p * 2 : (p - 0.5) * 2;
    const wIdx = p < 0.5 ? 1 : 0;
    const sIdx = 1 - wIdx;
    const wHalf = pose16.halves[wIdx];
    const sHalf = pose16.halves[sIdx];
    const wSegs: Array<[Vec, Vec]> = [[wHalf.leg[0], wHalf.leg[1]], [wHalf.leg[1], wHalf.leg[2]], [wHalf.leg[2], wHalf.foot]];
    const sSegs: Array<[Vec, Vec]> = [[sHalf.leg[0], sHalf.leg[1]], [sHalf.leg[1], sHalf.leg[2]], [sHalf.leg[2], sHalf.foot]];
    for (const [a, b] of wSegs) {
      for (const [c, d] of railSegments) {
        assert.ok(segmentDistance3D(a, b, c, d) >= 10, `Ex 16 rail collision (t=${p})`);
      }
      if (local > 0.02 && local < 0.98) {
        for (const [c, d] of sSegs) {
          assert.ok(segmentDistance3D(a, b, c, d) >= 15, `Ex 16 standing-leg/shoe collision (t=${p})`);
        }
      }
    }
    if (local > 0.2 && local < 0.8) {
      assert.ok(wHalf.leg[2][1] >= 8, `Ex 16 working ankle too low (t=${p})`);
    }
  }

  // Effort anchors follow the exercise region rather than hardcoding chest for lower-body drills
  assert.ok(exercisePose(18, 0.25).effort[1] < 25, 'Ex 18 effort targets ankle');
  assert.ok(exercisePose(19, 0.25).effort[1] < 40, 'Ex 19 effort targets lower leg');
  assert.ok(exercisePose(20, 0.25).effort[2] < 10, 'Ex 20 effort targets core/trunk');
});

test('rounding and arching preserve the Cat and Camel spine length and support locations', () => {
  const start = quadruped(12, 0);
  for (let frame = 0; frame <= 40; frame++) {
    const pose = quadruped(12, frame / 40);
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

test('supported and stationary contact geometry stays consistent through 1,001 sampled frames', () => {
  for (let frame = 0; frame <= 1000; frame++) {
    const t = frame / 1000;
    const single = exercisePose(7, t);
    for (const contact of single.contacts) if (contact[1] > 6) near(contact[2], wallDepth);
    const wall = exercisePose(8, t);
    assert.equal(wall.contacts.filter(contact => contact[2] === wallDepth).length, 4);
    for (const id of [15, 16, 17, 19] as const) {
      const pose = exercisePose(id, t);
      if (id === 16 || id === 17) {
        for (const [index, side] of sides.entries()) near(distance(pose.halves[index].arm[2], frontRailHand(side)), 0, 1e-6);
      } else near(distance(pose.halves[0].arm[2], sideRailHand), 0, 1e-6);
    }
    for (const id of [2, 3] as const) {
      const pose = exercisePose(id, t);
      const rest = exercisePose(id, 0);
      for (const [i, half] of pose.halves.entries()) near(distance(half.arm[2], rest.halves[i].arm[2]), 0);
    }
    const scap = exercisePose(10, t);
    const neutral = exercisePose(10, 0);
    for (const [index, half] of scap.halves.entries()) {
      for (const [joint, point] of half.arm.entries()) near(distance(point, neutral.halves[index].arm[joint]), 0);
    }

    // Ex 18: resting foot stays planted (y=6), and during circling plateau [0.14..0.86] working shin stays locked.
    const local = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const ankleStd = exercisePose(18, t);
    const restingIdx = t < 0.5 ? 1 : 0;
    const workingIdx = 1 - restingIdx;
    near(ankleStd.halves[restingIdx].leg[2][1], 6);
    if (local >= 0.14 && local <= 0.86) {
      const refIdx = t < 0.5 ? 0.25 : 0.75;
      const curr = exercisePose(18, t).halves[workingIdx];
      const ref = exercisePose(18, refIdx).halves[workingIdx];
      near(distance(curr.leg[1], ref.leg[1]), 0, 1e-6);
      near(distance(curr.leg[2], ref.leg[2]), 0, 1e-6);
    }
  }

});

test('optional video and written references omit mismatched entries and keep strict CSP compliance', () => {
  for (const id of [6, 10, 11, 14, 17]) {
    assert.equal(videoReferences[id], undefined, `Mismatched video reference should be omitted for module ${id}`);
  }
  assert.match(content[14].sources[0].title, /Prone knee flexion.*component only/);
  assert.match(content[6].sources[0].title, /Assisted external rotation/, 'Ex 06 cites the stick-assisted outward rotation it shows');
  assert.ok(content[6].alternative && content[6].safety, 'Ex 06 stays a conventional alternative with a safety line');
  for (const [id, ref] of Object.entries(videoReferences)) {
    assert.ok(ref && ref.title.length > 3 && ref.publisher.length > 2, `Invalid video ref ${id}`);
    assert.match(ref.url, /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
  }
  const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
  assert.match(headers, /default-src 'self'/);
  assert.doesNotMatch(headers, /youtube\.com/);
});

// Approximate adult segment masses (Dempster), each placed along its segment.
function centreOfMass(pose: Pose): Vec {
  const points: Array<[Vec, Vec, number, number]> = [[pose.spine[0], pose.spine.at(-1)!, .5, .497], [pose.spine.at(-1)!, pose.crown, .7, .081]];
  for (const { arm, leg, foot } of pose.halves) {
    points.push([arm[0], arm[1], .44, .028], [arm[1], arm[2], .55, .022],
      [leg[0], leg[1], .43, .1], [leg[1], leg[2], .43, .0465], [leg[2], foot, .5, .0145]);
  }
  const total = points.reduce((sum, point) => sum + point[3], 0);
  return [0, 1, 2].map((axis) => points.reduce((sum, [a, b, t, mass]) => sum + (a[axis] + (b[axis] - a[axis]) * t) * mass, 0) / total) as unknown as Vec;
}

test('standing drills carry body weight over the supporting foot', () => {
  for (const id of [15, 16, 17] as const) {
    for (let frame = 0; frame <= 1000; frame++) {
      const pose = exercisePose(id, frame / 1000);
      const [free, stance] = [...pose.halves].sort((a, b) => b.leg[2][1] - a.leg[2][1]);
      if (free.leg[2][1] < 6.3) continue;
      const offset = Math.abs(centreOfMass(pose)[0] - stance.leg[2][0]);
      assert.ok(offset < 5, `Ex ${id} weight is ${offset.toFixed(1)} cm beside the standing foot at ${frame / 1000}`);
    }
  }
  const raised = centreOfMass(exercisePose(19, .25))[2];
  assert.ok(raised > ballOfFoot - 4 && raised < ballOfFoot + 3, `Heel raise weight at ${raised}`);
  const rocked = centreOfMass(exercisePose(19, .75))[2];
  assert.ok(rocked > -3.8 && rocked < 6, `Toe raise weight at ${rocked}`);
});

test('the side swing moves from the hip while the feet stay planted at each landing', () => {
  const sideways = (a: Vec, b: Vec) => Math.atan2(b[0] - a[0], a[1] - b[1]);
  for (let frame = 0; frame <= 1000; frame++) {
    const pose = exercisePose(16, frame / 1000);
    for (const [index, { leg }] of pose.halves.entries()) {
      assert.ok(Math.abs(sideways(leg[0], leg[1]) - sideways(leg[1], leg[2])) < .12, `Knee bends sideways at ${frame / 1000}`);
      if (leg[2][1] < 6.2) assert.ok(Math.abs(leg[2][0] - (index ? 10 : -10)) < 1.5, `Foot slides at ${frame / 1000}`);
    }
  }
});
