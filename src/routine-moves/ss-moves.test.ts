// Move-specific checks for the standing stretches and lunges (standing-stretches.ts and the ss-*
// files) that the generic harness cannot see: where the helping hand meets the stretched arm or
// hand, lunge strides and joint angles, hands on the floor, the reaching arm, and balance.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sub, unit } from '../exercises/rig.ts';
import type { Pose, Vec } from '../exercises/rig.ts';
import { moves, routinePose } from './registry.ts';
import { bendAngle, centreOfMass, dot } from './ss-kit.ts';
import { kneelKnee } from './ss-lunges.ts';
import { openMove } from './ss-measure.ts';

const pose = (key: string, p: number) => routinePose(moves[key], p);
const degrees = (radians: number) => radians * 180 / Math.PI;
const angle = (a: Vec, b: Vec) => degrees(Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))));
const up: Vec = [0, 1, 0];
/** Degrees a segment tips forward (+z) from vertical, measured from `low` to `high`. */
const tipForward = (low: Vec, high: Vec) => degrees(Math.atan2(high[2] - low[2], high[1] - low[1]));
const index = (side: -1 | 1) => side < 0 ? 0 : 1;

/** Centimetre gaps between two rendered parts at each progress value. */
function gaps(key: string, pick: (scene: ReturnType<typeof openMove>) => [Parameters<ReturnType<typeof openMove>['gap']>[0], Parameters<ReturnType<typeof openMove>['gap']>[1]], ps: number[]) {
  const scene = openMove(moves[key]);
  try {
    return ps.map((p) => {
      scene.show(p);
      return scene.gap(...pick(scene));
    });
  } finally {
    scene.close();
  }
}

/** The helping hand touches its target without sinking in more than half a centimetre. */
function assertTouching(values: number[], label: string) {
  for (const value of values) assert.ok(value > -.5 && value < 1.5, `${label}: gap ${value.toFixed(2)} cm`);
}

test('wrist stretches: the left hand presses on the right hand in all three positions', () => {
  assertTouching(gaps('wrist-stretches-three-ways', (s) => [s.hands[1], s.hands[0]], [.26, .56, .82]), 'left hand on right hand');
  // Fingers back (extension) then down (flexion), about 70 degrees from the forearm line.
  for (const p of [.26, .56]) {
    const q = pose('wrist-stretches-three-ways', p);
    const [, elbow, wrist] = q.halves[0].arm;
    const bent = angle(sub(wrist, elbow), q.handAims![0]!.fingers);
    assert.ok(bent > 55 && bent < 85, `wrist bent ${bent.toFixed(0)} degrees at ${p}`);
  }
});

test('cross-body shoulder stretch: the other hand holds the arm above the elbow, arm across the chest', () => {
  assertTouching(gaps('cross-body-shoulder-stretch', (s) => [s.hands[1], s.arms[0]], [.23]), 'left hand on right arm');
  assertTouching(gaps('cross-body-shoulder-stretch', (s) => [s.hands[0], s.arms[1]], [.73]), 'right hand on left arm');
  for (const [p, side] of [[.23, -1], [.73, 1]] as const) {
    const { arm } = pose('cross-body-shoulder-stretch', p).halves[index(side)];
    // The stretched arm crosses the midline, almost straight, a little below the shoulder.
    assert.ok(-side * arm[2][0] > 5, `wrist crosses the midline at ${p}`);
    assert.ok(bendAngle(arm) < 30, `arm almost straight at ${p}`);
    assert.ok(arm[1][1] < arm[0][1] && arm[1][1] > arm[0][1] - 20, `elbow a little below the shoulder at ${p}`);
  }
});

test('overhead triceps stretch: elbow points up, hand behind the head, other hand on the elbow', () => {
  assertTouching(gaps('overhead-triceps-stretch', (s) => [s.hands[1], s.arms[0]], [.27]), 'left hand on right elbow');
  assertTouching(gaps('overhead-triceps-stretch', (s) => [s.hands[0], s.arms[1]], [.77]), 'right hand on left elbow');
  for (const [p, side] of [[.27, -1], [.77, 1]] as const) {
    const q = pose('overhead-triceps-stretch', p);
    const { arm } = q.halves[index(side)];
    assert.ok(arm[1][1] > arm[0][1] + 20, `elbow well above the shoulder at ${p}`);
    assert.ok(bendAngle(arm) > 130, `elbow deeply bent at ${p}`);
    assert.ok(arm[2][2] < q.spine.at(-1)![2], `hand behind the neck at ${p}`);
  }
});

test('neck stretches: ears toward each shoulder, chin down, slight look up, trunk still', () => {
  const tilt = (p: number) => {
    const q = pose('neck-stretches-in-four-directions', p);
    return sub(q.crown, q.spine.at(-1)!);
  };
  const rest = tilt(0);
  const right = tilt(.15), left = tilt(.43), chin = tilt(.7), look = tilt(.92);
  assert.ok(right[0] < 0 && left[0] > 0, 'right then left');
  for (const [v, low, high] of [[right, 28, 42], [left, 28, 42], [chin, 32, 48], [look, 14, 26]] as const) {
    const a = angle(v, rest);
    assert.ok(a > low && a < high, `neck turned ${a.toFixed(0)} degrees`);
  }
  assert.ok(chin[2] > 0 && look[2] < 0, 'chin forward then back');
  assert.deepEqual(pose('neck-stretches-in-four-directions', .7).spine, pose('neck-stretches-in-four-directions', 0).spine);
});

/** Front and back legs of a lunge with `front` forward. */
function lunge(q: Pose, front: -1 | 1) {
  return { front: q.halves[index(front)].leg, back: q.halves[index(-front as -1 | 1)].leg, backFoot: q.feet![index(-front as -1 | 1)] };
}

test('low lunge: back knee on the mat, front shin near vertical, back hip extended, trunk upright', () => {
  for (const [p, front] of [[.25, -1], [.75, 1]] as const) {
    const q = pose('low-lunge-hip-flexor-stretch', p);
    const legs = lunge(q, front);
    assert.ok(Math.abs(legs.back[1][1] - kneelKnee) < .3, `back knee on the mat at ${p}`);
    assert.equal(legs.backFoot, 'toes');
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(Math.abs(shin) < 15, `front shin ${shin.toFixed(0)} degrees from vertical at ${p}`);
    const thigh = tipForward(legs.back[1], legs.back[0]);
    assert.ok(thigh > 12 && thigh < 30, `back thigh ${thigh.toFixed(0)} degrees forward of vertical at ${p}`);
    assert.ok(angle(sub(q.spine.at(-1)!, q.spine[0]), up) < 8, `trunk upright at ${p}`);
    // A long stride: the kneeling knee about a leg's length behind the front ankle.
    assert.ok(legs.front[2][2] - legs.back[1][2] > 45, `stride at ${p}`);
  }
});

test('half-kneeling ankle stretch: the front knee travels over the toes with the heel down', () => {
  for (const [p, front] of [[.25, -1], [.75, 1]] as const) {
    const q = pose('half-kneeling-ankle-stretch', p);
    const legs = lunge(q, front);
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(shin > 28 && shin < 42, `front shin ${shin.toFixed(0)} degrees forward at ${p}`);
    assert.equal(q.feet![index(front)], 'flat');
    assert.ok(Math.abs(legs.front[2][1] - 6) < .1, `front heel down at ${p}`);
    assert.ok(Math.abs(legs.back[1][1] - kneelKnee) < .3, `back knee on the mat at ${p}`);
  }
  // At rest in the half-kneel, before the knee drives forward, the shin is about vertical.
  const before = lunge(pose('half-kneeling-ankle-stretch', .17), -1);
  assert.ok(tipForward(before.front[2], before.front[1]) < 22);
});

test("world's greatest stretch: deep lunge, hands on the floor inside the front foot, arm to the ceiling", () => {
  for (const [p, front] of [[.3, -1], [.8, 1]] as const) {
    const q = pose('world-s-greatest-stretch', p);
    const legs = lunge(q, front);
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(Math.abs(shin) < 12, `front shin ${shin.toFixed(0)} degrees from vertical at ${p}`);
    assert.ok(Math.abs(legs.front[1][0] - legs.front[2][0]) < 3, `front knee over the foot at ${p}`);
    // The back leg is long and its knee stays off the mat.
    assert.ok(bendAngle(legs.back) < 30 && legs.back[1][1] > 15, `back leg long, knee lifted at ${p}`);
    assert.equal(legs.backFoot, 'toes');
    assert.ok(legs.front[2][2] - legs.back[2][2] > 95, `deep stride at ${p}`);
    // The back-side hand is on the floor inside the front foot, level with the foot.
    const support = q.halves[index(-front as -1 | 1)].arm[2];
    assert.equal(q.hands![index(-front as -1 | 1)], 'floor');
    assert.ok(Math.abs(support[1] - 1.8) < .1, `palm on the floor at ${p}`);
    assert.ok(-front * (support[0] - legs.front[2][0]) > 10 && support[2] > -5 && support[2] < 20, `hand inside the front foot at ${p}`);
    // The front-side arm reaches to the ceiling and the shoulder line turns toward the front knee.
    const [shoulder, , wrist] = q.halves[index(front)].arm;
    assert.ok(angle(sub(wrist, shoulder), up) < 25, `arm reaches up at ${p}`);
    const line = sub(shoulder, q.halves[index(-front as -1 | 1)].arm[0]);
    assert.ok(angle(line, up) < 25, `chest turned open at ${p}`);
    // Centre of mass within the hands-and-feet support.
    const com = centreOfMass(q);
    assert.ok(com[2] < support[2] && com[2] > legs.back[2][2], `balanced between hands and back foot at ${p}`);
  }
  // Both hands on the floor before the turn.
  const down = pose('world-s-greatest-stretch', .179);
  assert.deepEqual(down.hands, ['floor', 'floor']);
});

test('toes-in hamstring hinge: flat back hinge with soft knees, weight over the feet', () => {
  const q = pose('toes-in-hamstring-hinge', .5);
  const lean = angle(sub(q.spine.at(-1)!, q.spine[0]), up);
  assert.ok(lean > 60 && lean < 75, `trunk leans ${lean.toFixed(0)} degrees`);
  for (const { leg } of q.halves) {
    const knee = bendAngle(leg);
    assert.ok(knee > 8 && knee < 30, `knees soft (${knee.toFixed(0)} degrees)`);
  }
  // Hips travel back; the centre of mass stays over the feet (ankle at z 0, toes at z 15).
  assert.ok(q.spine[0][2] < -15, 'hips back');
  const com = centreOfMass(q);
  assert.ok(com[2] > -3 && com[2] < 10, `centre of mass over the feet (z ${com[2].toFixed(1)})`);
});

test('single-leg airplane: balanced over the standing foot, free leg long behind, chest turns', () => {
  for (const [p, stand] of [[.25, -1], [.75, 1]] as const) {
    const q = pose('single-leg-airplane', p);
    const stanceLeg = q.halves[index(stand)].leg;
    const freeLeg = q.halves[index(-stand as -1 | 1)].leg;
    const com = centreOfMass(q);
    assert.ok(Math.abs(com[0] - stanceLeg[2][0]) < 3, `centre of mass over the standing foot sideways at ${p}`);
    assert.ok(com[2] > stanceLeg[2][2] - 3 && com[2] < stanceLeg[2][2] + 12, `centre of mass over the standing foot at ${p}`);
    assert.ok(bendAngle(stanceLeg) > 10 && bendAngle(stanceLeg) < 35, `standing knee soft at ${p}`);
    assert.ok(bendAngle(freeLeg) < 15 && freeLeg[2][2] < -50 && freeLeg[2][1] > 40, `free leg long behind at ${p}`);
    assert.equal(q.feet![index(-stand as -1 | 1)], 'free');
    // The shoulder line turns open toward the standing-leg side.
    const line = sub(q.halves[1].arm[0], q.halves[0].arm[0]);
    assert.ok(angle(line, [1, 0, 0]) > 25, `chest turned at ${p}`);
  }
});
