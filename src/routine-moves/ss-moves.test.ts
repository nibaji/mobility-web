// Move-specific checks for the standing stretches and lunges (standing-stretches.ts and the ss-*
// files) that the generic harness cannot see: where the helping hand meets the stretched arm or
// hand, lunge strides and joint angles, hands on the floor, the reaching arm, and balance.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { scale, sub, unit } from '../exercises/rig.ts';
import { fingertipAt } from '../three/hand.ts';
import type { Pose, Vec } from '../exercises/rig.ts';
import { moves, routinePose } from './registry.ts';
import { bendAngle, centreOfMass, cross, dot, radians } from './ss-kit.ts';
import { kneelKnee } from './ss-lunges.ts';
import { groundPush } from '../biomechanics/check.ts';
import type { Subject } from '../biomechanics/subjects.ts';
import { openMove } from './ss-measure.ts';

const pose = (key: string, p: number) => routinePose(moves[key], p);
const degrees = (angle: number) => angle * 180 / Math.PI;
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
  assertTouching(gaps('wrist-stretches-three-ways', (s) => [s.hands[1], s.hands[0]], [.26, .58, .855]), 'left hand on right hand');
  // Fingers back (extension) then down (flexion), about 70 degrees from the forearm line.
  for (const p of [.26, .58]) {
    const q = pose('wrist-stretches-three-ways', p);
    const [, elbow, wrist] = q.halves[0].arm;
    const bent = angle(sub(wrist, elbow), q.handAims![0]!.fingers);
    assert.ok(bent > 55 && bent < 85, `wrist bent ${bent.toFixed(0)} degrees at ${p}`);
  }
});

/** Wrist angles (degrees) of one hand: bend toward the palm (+) or back (-), and tip toward the thumb (+) or little finger (-). */
function wristAngles(q: Pose, half: 0 | 1) {
  const [, elbow, wrist] = q.halves[half].arm;
  const fore = unit(sub(wrist, elbow));
  const { fingers, palm } = q.handAims![half]!;
  const thumb = scale(cross(unit(fingers), unit(palm)), half === 0 ? 1 : -1);
  return { flex: degrees(Math.atan2(-dot(fore, unit(palm)), dot(fore, unit(fingers)))), radial: -degrees(Math.asin(dot(fore, thumb))) };
}

test('wrist stretches: extension, flexion, then the thumb side drawn back, near end range', () => {
  const at = (p: number) => wristAngles(pose('wrist-stretches-three-ways', p), 0);
  assert.ok(at(.26).flex < -65 && at(.26).flex > -80, 'palm up, fingers back about 70 degrees');
  assert.ok(at(.58).flex > 65 && at(.58).flex < 80, 'palm down, hand flexed about 70 degrees');
  // The hand stays in line with the forearm while the other hand draws the thumb back.
  const drawn = at(.855);
  assert.ok(Math.abs(drawn.flex) < 5 && Math.abs(drawn.radial) < 5, 'hand in line with the forearm');
  const thumbOut = (p: number) => degrees(pose('wrist-stretches-three-ways', p).handShapes![0]!.thumbOut!);
  assert.ok(thumbOut(.855) > 55 && thumbOut(.855) < 75, `thumb drawn back ${thumbOut(.855).toFixed(0)} degrees`);
  assert.ok(thumbOut(.855) - thumbOut(.79) > 10, 'the other hand moves the thumb');
  // Its curled fingers hook the thumb.
  const hook = pose('wrist-stretches-three-ways', .855).handShapes![1]!;
  assert.ok(hook.knuckles! + hook.fingers! > radians(90), 'helping fingers curl round the thumb');
  // The working arm is held out near shoulder height, almost straight.
  for (const p of [.26, .58, .855]) {
    const { arm } = pose('wrist-stretches-three-ways', p).halves[0];
    assert.ok(bendAngle(arm) < 15, `elbow bent ${bendAngle(arm).toFixed(0)} degrees at ${p}`);
    assert.ok(arm[0][1] - arm[2][1] < 9, `hand ${(arm[0][1] - arm[2][1]).toFixed(0)} cm below the shoulder at ${p}`);
  }
});

test('helping and hip hands: the wrist stays within its side-to-side range', () => {
  // About 20 degrees toward the thumb and 35 toward the little finger, with 5 degrees to spare.
  for (const key of ['wrist-stretches-three-ways', 'cross-body-shoulder-stretch', 'overhead-triceps-stretch',
    'low-lunge-hip-flexor-stretch', 'half-kneeling-ankle-stretch', 'world-s-greatest-stretch']) {
    for (let i = 0; i <= 100; i++) for (const half of [0, 1] as const) {
      const { radial } = wristAngles(pose(key, i / 100), half);
      assert.ok(radial < 25 && radial > -40, `${key} half ${half} wrist tipped ${radial.toFixed(0)} degrees at ${i}%`);
    }
  }
});

test('hands and forearms never pass through the other arm, the head or the front leg', () => {
  for (const key of ['wrist-stretches-three-ways', 'cross-body-shoulder-stretch', 'overhead-triceps-stretch', 'world-s-greatest-stretch']) {
    const scene = openMove(moves[key]);
    try {
      for (let i = 0; i <= 200; i++) {
        const p = i / 200;
        scene.show(p);
        const { halves } = pose(key, p);
        for (const half of [0, 1] as const) {
          const [, elbow, wrist] = halves[half].arm.map((point) => new Vector3(...point).multiplyScalar(.01));
          const fore = wrist.clone().sub(elbow).normalize();
          const forearm = (point: Vector3) => {
            const along = point.clone().sub(elbow).dot(fore);
            return along > .05 && point.distanceTo(elbow.clone().addScaledVector(fore, along)) < .06;
          };
          const other = 1 - half;
          const parts = [scene.arms[other], scene.hands[other], scene.head, scene.legs[0], scene.legs[1]];
          for (const [k, part] of parts.entries()) {
            const depth = Math.max(scene.depth(scene.hands[half], part), scene.depth(scene.arms[half], part, forearm));
            assert.ok(depth < .7, `${key} half ${half} arm sinks ${depth.toFixed(1)} cm into part ${k} at ${p}`);
          }
        }
      }
    } finally {
      scene.close();
    }
  }
});

test('stepping moves: the standing foot carries the weight while the other is off the floor, up to a brief controlled fall', () => {
  for (const key of ['low-lunge-hip-flexor-stretch', 'half-kneeling-ankle-stretch', 'world-s-greatest-stretch', 'single-leg-airplane']) {
    for (let i = 0; i <= 1000; i++) {
      const q = pose(key, i / 1000);
      const lifted = q.feet!.indexOf('free');
      if (lifted < 0) continue;
      const ankle = q.halves[1 - lifted].leg[2];
      const com = centreOfMass(q);
      assert.ok(Math.abs(com[0] - ankle[0]) < 4.5, `${key}: weight ${(com[0] - ankle[0]).toFixed(1)} cm to the side of the standing foot at ${i / 1000}`);
      // A long step back ends in a short controlled fall onto the landing foot, as in walking. The weight
      // may leave the standing foot only as fast as gravity takes it: the ground still pushes under that foot.
      const { com: weight, zmp } = groundPush({ pose: moves[key].pose, duration: moves[key].duration / 1000 } as Subject, i / 1000);
      assert.ok(com[2] - ankle[2] > (key === 'single-leg-airplane' ? -5.5 : -18) && com[2] - ankle[2] < 17, `${key}: weight ${(com[2] - ankle[2]).toFixed(1)} cm from the ankle at ${i / 1000}`);
      const push = Math.abs(zmp[1] - weight.z) > 2 ? zmp[1] : weight.z;
      assert.ok(push - ankle[2] > -8 && push - ankle[2] < 17, `${key}: ground pushes ${(push - ankle[2]).toFixed(1)} cm from the ankle at ${i / 1000}`);
    }
  }
});

test('stepping into the lunges: the trunk stays well up, never bowing over the front leg', () => {
  for (const key of ['low-lunge-hip-flexor-stretch', 'half-kneeling-ankle-stretch', 'world-s-greatest-stretch']) {
    for (let i = 0; i <= 200; i++) {
      const q = pose(key, i / 200);
      // World's greatest stretch bows on purpose, once the back foot is down.
      if (key === 'world-s-greatest-stretch' && !q.feet!.includes('free')) continue;
      const lean = tipForward(q.spine[0], q.spine.at(-1)!);
      // Rising from it, the push off the back foot overlaps the last of the way up.
      assert.ok(lean < (key === 'world-s-greatest-stretch' ? 42 : 32), `${key}: trunk leans ${lean.toFixed(0)} degrees at ${i / 200}`);
    }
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
    // The helping hand cups the elbow: knuckles over its point, fingers curled down past it.
    const helper = index(-side as -1 | 1), wrist = q.halves[helper].arm[2], aim = q.handAims![helper]!, shape = q.handShapes![helper]!;
    const reach = dot(sub(arm[1], wrist), aim.fingers);
    assert.ok(reach > 7 && reach < 11, `elbow under the knuckles at ${p}: ${reach.toFixed(1)} cm along the hand`);
    assert.ok(shape.knuckles! + shape.fingers! > radians(80), `helping fingers curl at ${p}`);
    assert.ok(fingertipAt(wrist, aim, shape)[1] < arm[1][1], `fingertips below the point of the elbow at ${p}`);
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

test('low lunge: back knee stays off the floor, front shin near vertical, hips sink forward, trunk upright', () => {
  const key = 'low-lunge-hip-flexor-stretch';
  for (const [p, front] of [[.25, -1], [.75, 1]] as const) {
    const q = pose(key, p);
    const legs = lunge(q, front);
    // The back thigh trails behind the trunk by the hip's end range (20 to 30 degrees), no further.
    const extension = tipForward(legs.back[1], legs.back[0]) - tipForward(q.spine[0], q.spine.at(-1)!);
    assert.ok(extension > 20 && extension < 30, `back hip extended ${extension.toFixed(0)} degrees at ${p}`);
    // A long stride on the ball of the back foot, heel high.
    assert.equal(legs.backFoot, 'toes');
    assert.ok(legs.back[2][1] > 10, `back heel up at ${p}`);
    // Any straighter at this length would take the hip past its end range with the trunk upright.
    assert.ok(bendAngle(legs.back) < 40, `back knee bent ${bendAngle(legs.back).toFixed(0)} degrees at ${p}`);
    assert.ok(legs.front[2][2] - legs.back[2][2] > 90, `long stride at ${p}`);
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(Math.abs(shin) < 12, `front shin ${shin.toFixed(0)} degrees from vertical at ${p}`);
    assert.ok(angle(sub(q.spine.at(-1)!, q.spine[0]), up) < 8, `trunk upright at ${p}`);
    // The pelvis tucks (top tips back) and sinks forward and down from the landed lunge.
    assert.ok(q.spine.at(-1)![2] < q.spine[0][2] - 2, `pelvis tucked at ${p}`);
    const landed = pose(key, p - .099).spine[0];
    assert.ok(q.spine[0][2] - landed[2] > 4 && landed[1] - q.spine[0][1] > 2, `hips sink forward and down at ${p}`);
  }
  // The figure never kneels: neither knee comes near the floor at any point of the loop.
  for (let i = 0; i <= 200; i++) {
    for (const { leg } of pose(key, i / 200).halves) assert.ok(leg[1][1] > kneelKnee + 12, `knee ${leg[1][1].toFixed(1)} cm high at ${i / 200}`);
  }
});

test('half-kneeling ankle stretch: the front knee travels over the toes with the heel down', () => {
  for (const [p, front] of [[.25, -1], [.75, 1]] as const) {
    const q = pose('half-kneeling-ankle-stretch', p);
    const legs = lunge(q, front);
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(shin > 33 && shin < 45, `front shin ${shin.toFixed(0)} degrees forward at ${p}`);
    assert.equal(q.feet![index(front)], 'flat');
    assert.ok(Math.abs(legs.front[2][1] - 6) < .1, `front heel down at ${p}`);
    assert.ok(Math.abs(legs.back[1][1] - kneelKnee) < .3, `back knee on the mat at ${p}`);
  }
  // At rest in the half-kneel, before the knee drives forward, the shin is about vertical.
  const before = lunge(pose('half-kneeling-ankle-stretch', .17), -1);
  assert.ok(tipForward(before.front[2], before.front[1]) < 22);
});

test("world's greatest stretch: deep lunge, hands on the floor inside the front foot, arm to the ceiling", () => {
  for (const [p, front] of [[.266, -1], [.766, 1]] as const) {
    const q = pose('world-s-greatest-stretch', p);
    const legs = lunge(q, front);
    const shin = tipForward(legs.front[2], legs.front[1]);
    assert.ok(Math.abs(shin) < 12, `front shin ${shin.toFixed(0)} degrees from vertical at ${p}`);
    assert.ok(Math.abs(legs.front[1][0] - legs.front[2][0]) < 3, `front knee over the foot at ${p}`);
    // The back leg is long and its knee stays off the mat.
    assert.ok(bendAngle(legs.back) < 50 && legs.back[1][1] > 14, `back leg long, knee lifted at ${p}`);
    assert.equal(legs.backFoot, 'toes');
    assert.ok(legs.front[2][2] - legs.back[2][2] > 90, `deep stride at ${p}`);
    // The back-side hand is on the floor inside the front foot, level with the foot.
    const support = q.halves[index(-front as -1 | 1)].arm[2];
    assert.equal(q.hands![index(-front as -1 | 1)], 'floor');
    assert.ok(Math.abs(support[1] - 1.8) < .1, `palm on the floor at ${p}`);
    assert.ok(-front * (support[0] - legs.front[2][0]) > 10 && support[2] > -5 && support[2] < 25, `hand inside the front foot at ${p}`);
    // The front-side arm reaches to the ceiling and the shoulder line turns toward the front knee.
    const [shoulder, , wrist] = q.halves[index(front)].arm;
    assert.ok(angle(sub(wrist, shoulder), up) < 25, `arm reaches up at ${p}`);
    const line = sub(shoulder, q.halves[index(-front as -1 | 1)].arm[0]);
    assert.ok(angle(line, up) < 25, `chest turned open at ${p}`);
    // The pelvis rolls with the chest, which leaves the trunk no more than 55 degrees of twist about its length.
const axis = unit(sub(q.spine.at(-1)!, q.spine[0]));
    const acrossTrunk = (v: Vec) => sub(v, scale(axis, dot(v, axis)));
    const hips = sub(q.halves[index(front)].leg[0], q.halves[index(-front as -1 | 1)].leg[0]);
    const twist = angle(acrossTrunk(line), acrossTrunk(hips));
    assert.ok(twist > 35 && twist < 55, `trunk twists ${twist.toFixed(0)} degrees at ${p}`);
    // Centre of mass within the hands-and-feet support.
    const com = centreOfMass(q);
    assert.ok(com[2] < support[2] && com[2] > legs.back[2][2], `balanced between hands and back foot at ${p}`);
  }
  // Both hands on the floor before the turn and after it.
  for (const p of [.178, .3525, .678, .8525]) for (const { arm } of pose('world-s-greatest-stretch', p).halves) {
    assert.ok(arm[2][1] < 5, `both hands down at ${p}: wrist ${arm[2][1].toFixed(1)} cm high`);
  }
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

/** Signed degrees a left-right `line` has rolled about the trunk `axis` from level, positive when its +x end rises. */
function roll(line: Vec, axis: Vec) {
  const level: Vec = [1, 0, 0]; // The trunk leans straight forward, so +x is always across it.
  const raised = cross(axis, level);
  return degrees(Math.atan2(dot(line, raised), dot(line, level)));
}

test('single-leg airplane: pelvis and chest turn together about the standing hip, open then slightly closed', () => {
  const key = 'single-leg-airplane';
  for (const [start, stand] of [[0, -1], [.5, 1]] as const) {
    const free = index(-stand as -1 | 1);
    const turns: number[] = [];
    const planted = pose(key, start).halves[index(stand)];
    for (let i = 0; i <= 100; i++) {
      const p = start + i / 200 * .9999;
      const q = pose(key, p);
      const axis = unit(sub(q.spine.at(-1)!, q.spine[0]));
      const hips = roll(sub(q.halves[1].leg[0], q.halves[0].leg[0]), axis);
      const shoulders = roll(sub(q.halves[1].arm[0], q.halves[0].arm[0]), axis);
      assert.ok(Math.abs(hips - shoulders) < 3, `hips ${hips.toFixed(0)} and shoulders ${shoulders.toFixed(0)} degrees turn together at ${p}`);
      // Positive when the lifted-leg side of the pelvis is the higher one.
      turns.push(-stand * hips);
      // The standing foot stays planted and does not turn.
      const leg = q.halves[index(stand)];
      assert.ok(Math.hypot(...sub(leg.leg[2], planted.leg[2])) < .01 && Math.hypot(...sub(leg.foot, planted.foot)) < .01, `standing foot still at ${p}`);
      assert.equal(q.feet![index(stand)], 'flat');
    }
    const [open, closed] = [Math.max(...turns), Math.min(...turns)];
    assert.ok(open > 60 && open < 90, `hips open ${open.toFixed(0)} degrees toward the lifted leg`);
    assert.ok(closed < -5 && closed > -25, `hips close ${closed.toFixed(0)} degrees past square`);
    assert.ok(turns.indexOf(open) < turns.indexOf(closed), 'opens before it closes');

    // Square, open and closed: balance, long free leg in line with the trunk, and the T.
    for (const u of [.27, .445, .645]) {
      const p = start + u / 2;
      const q = pose(key, p);
      const axis = unit(sub(q.spine.at(-1)!, q.spine[0]));
      const stanceLeg = q.halves[index(stand)].leg;
      const freeLeg = q.halves[free].leg;
      const com = centreOfMass(q);
      assert.ok(Math.abs(com[0] - stanceLeg[2][0]) < 3, `centre of mass over the standing foot sideways at ${p}`);
      assert.ok(com[2] > stanceLeg[2][2] - 3 && com[2] < stanceLeg[2][2] + 12, `centre of mass over the standing foot at ${p}`);
      assert.ok(bendAngle(stanceLeg) > 10 && bendAngle(stanceLeg) < 35, `standing knee soft at ${p}`);
      assert.equal(q.feet![free], 'free');
      assert.ok(bendAngle(freeLeg) < 15, `free leg long at ${p}`);
      assert.ok(angle(sub(freeLeg[0], freeLeg[2]), axis) < 8, `free leg in line with the trunk at ${p}`);
      for (const side of [-1, 1] as const) {
        const { arm } = q.halves[index(side)];
        const out = sub(arm[0], q.halves[index(-side as -1 | 1)].arm[0]);
        assert.ok(bendAngle(arm) < 8, `arm straight at ${p}`);
        assert.ok(angle(sub(arm[2], arm[0]), out) < 4, `arm in line with the shoulders at ${p}`);
        assert.ok(Math.abs(angle(sub(arm[2], arm[0]), axis) - 90) < 4, `arm square to the trunk at ${p}`);
        const aim = q.handAims![index(side)]!;
        assert.ok(angle(aim.fingers, sub(arm[2], arm[1])) < 5, `hand in line with the forearm at ${p}`);
        assert.ok(angle(aim.palm, q.face) < 5, `palm faces the way the chest faces at ${p}`);
      }
    }
    // Square, the palms face the floor. Open, one hand points up and the other down.
    const square = pose(key, start + .135);
    for (const aim of square.handAims!) assert.ok(angle(aim!.palm, [0, -1, 0]) < 20, 'palms down when square');
    const opened = pose(key, start + .2225);
    const hand = (i: number) => sub(opened.halves[i].arm[2], opened.halves[i].arm[0]);
    assert.ok(angle(hand(free), up) < 30, 'lifted-side hand points to the ceiling');
    assert.ok(angle(hand(1 - free), [0, -1, 0]) < 30, 'standing-side hand points to the floor');
  }
});
