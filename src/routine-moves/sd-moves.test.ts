// Move-specific checks for the standing dynamic moves (standing-dynamic.ts) that the generic
// harness cannot see: squat joint ranges and balance, the swing's hinge and bell clearance, the
// plate's grip and clearance, and the travel of each circling joint.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, Vector3 } from 'three';
import { depthInside, loftRings } from '../exercises/mesh-checks.ts';
import { midpoint, sub, unit } from '../exercises/rig.ts';
import type { Pose, Vec } from '../exercises/rig.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { moves, routinePose } from './registry.ts';
import { centreOfMass, dot, insideHull, soleCorners } from './sd-kit.ts';
import { createRoutineScene } from './three-scene.ts';

const degrees = (radians: number) => radians * 180 / Math.PI;
const angle = (a: Vec, b: Vec) => degrees(Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))));
const bend = ([a, b, c]: readonly Vec[]) => 180 - angle(sub(a, b), sub(c, b));
const frames = (key: string, from = 0, to = 1, count = 200) =>
  Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count).map((p) => ({ p, pose: routinePose(moves[key], p) }));

/** Centimetres the centre of mass lies inside the floor outline of the flat feet (negative outside). */
function balance(pose: Pose, propMass = 0) {
  const com = centreOfMass(pose, propMass);
  const corners = pose.halves.filter((_, i) => pose.feet?.[i] === 'flat').flatMap(({ leg, foot }) => soleCorners(leg[2], foot));
  return insideHull([com[0], com[2]], corners);
}

/** Deepest point (cm) of the held prop inside the legs, trunk, arms or neck over the loop. */
function propDepth(key: string, count = 120) {
  const move = moves[key];
  const frame = createRoutineScene(move);
  const view = presetView(move.views[0]);
  const point = new Vector3();
  let deepest = 0;
  try {
    for (let i = 0; i <= count; i++) {
      frame.update({ progress: i / count, view });
      frame.scene.updateMatrixWorld(true);
      const lofts = frame.instructor.root.children
        .filter((part): part is Mesh => part instanceof Mesh && ['leg', 'torso', 'arm', 'neck'].includes(part.name)).map(loftRings);
      frame.scene.traverse((object) => {
        if (!(object instanceof Mesh) || !object.parent?.name.startsWith('held ')) return;
        const positions = object.geometry.getAttribute('position');
        for (let k = 0; k < positions.count; k++) {
          point.fromBufferAttribute(positions, k).applyMatrix4(object.matrixWorld);
          for (const rings of lofts) deepest = Math.max(deepest, depthInside(rings, point) * 100);
        }
      });
    }
  } finally { disposeScene(frame.scene, frame.light); }
  return deepest;
}

for (const key of ['deep-squat-hip-rotation', 'prying-squat-with-weight-shifts']) {
  test(`${key} reaches a deep squat with heels down, knees over the toes and the weight over the feet`, () => {
    const bottom = frames(key, .2, .8, 60);
    for (const { p, pose } of bottom) {
      const spine = pose.spine;
      const lean = angle(sub(spine.at(-1)!, spine[0]), [0, 1, 0]);
      assert.ok(lean > 25 && lean < 45, `trunk leans ${lean.toFixed(0)} degrees at ${p}`);
      pose.halves.forEach(({ leg, foot }, half) => {
        const [hip, knee, ankle] = leg;
        const shin = angle(sub(knee, ankle), [0, 1, 0]);
        assert.equal(pose.feet?.[half], 'flat', 'heels stay down');
        assert.ok(Math.abs(ankle[1] - 6) < 1e-6, 'the ankle stays 6 cm above the floor');
        assert.ok(shin >= 25 && shin <= 45, `half ${half} shin leans ${shin.toFixed(0)} degrees at ${p}`);
        assert.ok(hip[1] < knee[1], `half ${half} thigh is below parallel at ${p}`);
        assert.ok(bend(leg) > 125 && bend(leg) < 150, `half ${half} knee bends ${bend(leg).toFixed(0)} degrees at ${p}`);
        // The knee points along the foot: within 10 degrees when settled, and the deliberate tip
        // in (or pry out) stays within 30 degrees.
        const toes: Vec = [foot[0] - ankle[0], 0, foot[2] - ankle[2]];
        const kneeOut: Vec = [knee[0] - ankle[0], 0, knee[2] - ankle[2]];
        const limit = p === .2 ? 10 : 30;
        assert.ok(angle(toes, kneeOut) < limit, `half ${half} knee turns ${angle(toes, kneeOut).toFixed(0)} degrees off the toes at ${p}`);
      });
      assert.ok(balance(pose) > 3, `centre of mass is ${balance(pose).toFixed(1)} cm inside the feet at ${p}`);
    }
  });
}

test('deep squat hip rotation tips the knees inward and back', () => {
  const gap = (pose: Pose) => pose.halves[1].leg[1][0] - pose.halves[0].leg[1][0];
  const gaps = frames('deep-squat-hip-rotation', .2, .82, 120).map(({ pose }) => gap(pose));
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 12, 'the knees travel toward each other');
});

test('prying squat presses the elbows inside the knees and shifts the weight to each side', () => {
  const shifts: number[] = [];
  for (const { p, pose } of frames('prying-squat-with-weight-shifts', .25, .78, 60)) {
    pose.halves.forEach(({ arm, leg }, half) => {
      const side = half === 0 ? -1 : 1;
      const inside = (leg[1][0] - arm[1][0]) * side;
      assert.ok(inside > 5 && inside < 12, `half ${half} elbow is ${inside.toFixed(1)} cm inside the knee at ${p}`);
      assert.ok(Math.abs(arm[1][1] - leg[1][1]) < 8, `half ${half} elbow is level with the knee at ${p}`);
    });
    const wrists = Math.abs(pose.halves[1].arm[2][0] - pose.halves[0].arm[2][0]);
    assert.ok(wrists < 8, `hands are ${wrists.toFixed(1)} cm apart at ${p}`);
    shifts.push(centreOfMass(pose)[0]);
  }
  assert.ok(Math.min(...shifts) < -3 && Math.max(...shifts) > 3, 'the weight moves toward each foot');
});

test('kettlebell swing hinges at the hips with straight arms and the bell in the hands', () => {
  const swing = frames('kettlebell-swing');
  for (const { p, pose } of swing) {
    for (const { arm } of pose.halves) assert.ok(bend(arm) < 10, `elbow bends ${bend(arm).toFixed(0)} degrees at ${p}`);
    const wrists = midpoint(pose.halves[0].arm[2], pose.halves[1].arm[2]);
    const reach = Math.hypot(...sub(pose.held!.center, wrists));
    assert.ok(reach > 11 && reach < 16, `bell centre is ${reach.toFixed(1)} cm from the hands at ${p}`);
    assert.ok(balance(pose, .2) > 2, `centre of mass with the bell is ${balance(pose, .2).toFixed(1)} cm inside the feet at ${p}`);
  }
  const hike = routinePose(moves['kettlebell-swing'], .5);
  const lean = angle(sub(hike.spine.at(-1)!, hike.spine[0]), [0, 1, 0]);
  assert.ok(lean > 45, `trunk leans ${lean.toFixed(0)} degrees in the hike`);
  for (const { leg } of hike.halves) {
    assert.ok(bend(leg) < 40, `the knee bends ${bend(leg).toFixed(0)} degrees: a hinge, not a squat`);
    assert.ok(angle(sub(leg[1], leg[2]), [0, 1, 0]) < 15, 'shins stay near vertical');
  }
  assert.ok(hike.held!.center[2] < hike.halves[0].leg[1][2], 'the bell is hiked behind the knees');
  const top = routinePose(moves['kettlebell-swing'], 0).held!.center[1];
  assert.ok(top > 110 && top < 140, `bell floats to chest height (${top.toFixed(0)} cm)`);
});

test('the kettlebell passes between the legs without touching the body', () => {
  const depth = propDepth('kettlebell-swing');
  assert.ok(depth === 0, `the bell is ${depth.toFixed(1)} cm inside the body`);
});

test('plate around the world keeps the plate in both hands and clear of the body, hips and feet still', () => {
  const start = routinePose(moves['plate-around-the-world'], 0);
  for (const { p, pose } of frames('plate-around-the-world')) {
    pose.halves.forEach(({ arm }, half) => {
      const rim = Math.hypot(arm[2][0] - pose.held!.center[0], arm[2][1] - pose.held!.center[1]);
      assert.ok(Math.abs(rim - 24.3) < .5, `half ${half} hand is ${rim.toFixed(1)} cm from the plate centre at ${p}`);
    });
    assert.deepEqual(pose.spine[0], start.spine[0], 'the hips stay still');
    pose.halves.forEach(({ leg }, half) => assert.ok(Math.hypot(...sub(leg[2], start.halves[half].leg[2])) < 1e-6, 'the feet stay still'));
  }
  const xs = frames('plate-around-the-world').map(({ pose }) => pose.held!.center[0]);
  assert.ok(Math.min(...xs) < -15 && Math.max(...xs) > 15, 'the plate circles out to both sides');
  const depth = propDepth('plate-around-the-world');
  assert.ok(depth === 0, `the plate is ${depth.toFixed(1)} cm inside the body`);
});

test('hip circles move the pelvis around a circle while the chest and feet stay put', () => {
  const poses = frames('hip-circles');
  const pelvis = poses.map(({ pose }) => pose.spine[0]);
  const chest = poses.map(({ pose }) => pose.spine.at(-1)!);
  const range = (points: Vec[], axis: number) => Math.max(...points.map((v) => v[axis])) - Math.min(...points.map((v) => v[axis]));
  assert.ok(range(pelvis, 0) > 12 && range(pelvis, 2) > 12, 'the pelvis travels in both directions');
  assert.ok(range(chest, 0) < 4 && range(chest, 2) < 4, 'the chest stays nearly still');
  for (const { p, pose } of poses) {
    pose.halves.forEach(({ leg }, half) => {
      assert.ok(Math.hypot(...sub(leg[2], poses[0].pose.halves[half].leg[2])) < 1e-6, 'the feet stay planted');
      assert.ok(bend(leg) > 5 && bend(leg) < 40, `half ${half} knee stays soft at ${p}`);
    });
  }
});

test('neck circles roll the head through all four directions within a small range, trunk still', () => {
  const poses = frames('neck-circles');
  const tilt = poses.map(({ pose }) => unit(sub(pose.crown, pose.spine.at(-1)!)));
  assert.ok(Math.max(...tilt.map((v) => angle(v, [0, 1, 0]))) < 28, 'the head tips no more than 28 degrees');
  assert.ok(Math.max(...tilt.map((v) => v[2])) > .35 && Math.min(...tilt.map((v) => v[2])) < -.15, 'forward and gently back');
  assert.ok(Math.max(...tilt.map((v) => v[0])) > .35 && Math.min(...tilt.map((v) => v[0])) < -.35, 'to both ears');
  for (const { pose } of poses) assert.deepEqual(pose.spine, poses[0].pose.spine, 'the trunk stays still');
});

test('standing ankle circles balance over the planted foot while the other ankle circles', () => {
  let lifted = 0;
  for (const { p, pose } of frames('standing-ankle-circles', 0, 1, 400)) {
    const free = pose.feet!.indexOf('free');
    if (free < 0) continue;
    lifted++;
    const ankle = pose.halves[free].leg[2];
    assert.equal(pose.feet![1 - free], 'flat');
    if (pose.footAims?.[free] && angle(sub(pose.halves[free].leg[1], ankle), [0, 1, 0]) < 30) {
      assert.ok(balance(pose) > 0, `centre of mass is ${balance(pose).toFixed(1)} cm inside the standing foot at ${p}`);
    }
  }
  assert.ok(lifted > 200, 'each foot spends most of its half of the loop lifted');
  const lift = routinePose(moves['standing-ankle-circles'], .2);
  assert.ok(lift.halves[0].leg[2][1] > 14, 'the right foot is clear of the floor');
  assert.ok(balance(lift) > 1, 'the weight is over the left foot');
  // The toe direction sweeps through dorsiflexion and plantar flexion and both ways sideways.
  const aims = frames('standing-ankle-circles', .12, .4, 200).map(({ pose }) => pose.footAims![0]!);
  assert.ok(Math.max(...aims.map((v) => v[1])) - Math.min(...aims.map((v) => v[1])) > .6, 'the toes rise and fall');
  assert.ok(Math.max(...aims.map((v) => v[0])) - Math.min(...aims.map((v) => v[0])) > .5, 'the toes swing in and out');
});

test('elbow circles keep the fingertips on the shoulders and the elbows bent', () => {
  const heights: number[] = [];
  for (const { p, pose } of frames('elbow-circles', .13, .87)) {
    pose.halves.forEach(({ arm }, half) => {
      const side = half === 0 ? -1 : 1;
      assert.ok(bend(arm) > 140 && bend(arm) <= 150, `half ${half} elbow bends ${bend(arm).toFixed(0)} degrees at ${p}`);
      const fingers = pose.handAims![half]!.fingers;
      const tip = arm[2].map((x, k) => x + fingers[k] * 9.6) as unknown as Vec;
      const shoulderTop: Vec = [arm[0][0] + side * 5, arm[0][1] + 3, arm[0][2]];
      assert.ok(Math.hypot(...sub(tip, shoulderTop)) < 3.5, `half ${half} fingertips leave the shoulder at ${p}`);
      heights.push(arm[1][1] - arm[0][1]);
    });
  }
  assert.ok(Math.max(...heights) > 18 && Math.min(...heights) < -15, 'the elbows draw big circles');
});

test('wrist circles and arms-out rotations move the hands through their ranges', () => {
  const wrist = frames('wrist-circles', .1, .9).map(({ pose }) => {
    const [, elbow, hand] = pose.halves[1].arm;
    return { fore: unit(sub(hand, elbow)), fingers: pose.handAims![1]!.fingers };
  });
  const deviation = wrist.map(({ fore, fingers }) => angle(fore, fingers));
  assert.ok(Math.max(...deviation) > 40 && Math.max(...deviation) < 55, 'the wrist bends within its range');
  assert.ok(Math.max(...wrist.map(({ fingers }) => fingers[1])) > .6 && Math.min(...wrist.map(({ fingers }) => fingers[1])) < -.6, 'up and down');
  const palms = frames('arms-out-rotations-one-palm-up-and-one-down', .1, .9).map(({ pose }) => pose.handAims!.map((aim) => aim!.palm[1]));
  for (const half of [0, 1]) {
    assert.ok(palms.some((palm) => palm[half] > .8 && palm[1 - half] < -.3), `half ${half} palm turns up while the other turns down`);
  }
});
