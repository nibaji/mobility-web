// Move-specific checks for the standing dynamic moves (standing-dynamic.ts) that the generic
// harness cannot see: squat joint ranges and balance, the lowered knee, the swing's hinge and bell
// clearance, the halo's path, grip and clearance, and the travel of each circling joint.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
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

for (const key of ['prying-squat-with-weight-shifts']) {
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

test('deep squat hip rotation lowers one knee at a time to the floor beside a planted foot', () => {
  const move = moves['deep-squat-hip-rotation'];
  const scene = createRoutineScene(move);
  const lowest = (object: Object3D) => new Box3().setFromObject(object, true).min.y * 100;
  const down = [0, 0];
  try {
    const legs = scene.instructor.root.children.filter((part): part is Mesh => part instanceof Mesh && part.name === 'leg');
    const shoes = scene.instructor.root.children.filter((part) => part instanceof Group && part.getObjectByName('sole'));
    const start = routinePose(move, .15);
    for (const { p, pose } of frames('deep-squat-hip-rotation', .15, .85, 140)) {
      scene.update({ progress: p, view: presetView(move.views[0]) });
      scene.scene.updateMatrixWorld(true);
      assert.ok(pose.spine[0][1] < 35, `the pelvis stays low (${pose.spine[0][1].toFixed(1)} cm at ${p})`);
      const knees = pose.halves.map(({ leg }) => leg[1][1]);
      assert.ok(Math.max(...knees) > 28, `only one knee is lowered (${knees.map((y) => y.toFixed(0))}) at ${p}`);
      pose.halves.forEach(({ leg }, half) => {
        const side = half === 0 ? -1 : 1;
        const other = pose.halves[1 - half];
        // The ankle only swings over the inner edge of a foot that stays where it was put.
        const planted = start.halves[half].leg[2];
        assert.ok(Math.hypot(leg[2][0] - planted[0], leg[2][2] - planted[2]) < 7.5, `half ${half} foot stays in place at ${p}`);
        assert.ok(lowest(shoes[half]) < .6, `half ${half} shoe floats ${lowest(shoes[half]).toFixed(2)} cm at ${p}`);
        assert.ok(bend(leg) < 145, `half ${half} knee bends ${bend(leg).toFixed(0)} degrees at ${p}`);
        if (leg[1][1] > 5.9) return;
        down[half]++;
        // Points near the joint: the knee itself reaches the floor, not only the shin.
        const near = loftRings(legs[half]).filter(({ center }) => center.distanceTo(new Vector3(...leg[1]).multiplyScalar(.01)) < .045);
        const gap = Math.min(...near.map(({ center, side: a, top }) => center.y - Math.hypot(a.y, top.y))) * 100;
        assert.ok(gap < 1 && (legs[half].geometry.userData.clampDepth ?? 0) < .005, `half ${half} knee is ${gap.toFixed(2)} cm above the floor at ${p}`);
        assert.ok(leg[1][0] * side < -5, `half ${half} knee crosses inward at ${p}`);
        assert.equal(pose.feet?.[1 - half], 'flat', 'the other foot stays flat');
        const [ankle, knee] = [other.leg[2], other.leg[1]];
        const toes: Vec = [other.foot[0] - ankle[0], 0, other.foot[2] - ankle[2]];
        assert.ok(angle(toes, [knee[0] - ankle[0], 0, knee[2] - ankle[2]]) < 30, `the other knee stays over its foot at ${p}`);
      });
      const support = pose.halves.flatMap(({ leg, foot }, i): [number, number][] => pose.feet?.[i] === 'flat'
        ? soleCorners(leg[2], foot) : [[leg[2][0], leg[2][2]], [foot[0], foot[2]]]);
      const com = centreOfMass(pose);
      assert.ok(insideHull([com[0], com[2]], support) > 3, `the weight stays over the feet at ${p}`);
    }
    // Fully down, each knee touches: within 1 cm, flattened by less than 0.5 cm.
    for (const [p, half] of [[.33, 1], [.665, 0]]) {
      scene.update({ progress: p, view: presetView(move.views[0]) });
      scene.scene.updateMatrixWorld(true);
      assert.ok(lowest(legs[half]) < 1 && lowest(legs[half]) >= 0, `half ${half} knee touches the floor`);
      assert.ok(routinePose(move, p).halves[half].leg[1][1] < 6, 'the knee joint, not the shin, is down');
    }
  } finally { disposeScene(scene.scene, scene.light); }
  assert.ok(down.every((count) => count >= 10), `each knee rests on the floor (${down})`);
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

/** Deepest point (cm) of the plate, hands or arms inside the head, and of the hands inside the neck or sleeves. */
function haloDepth(key: string, count = 240) {
  const move = moves[key];
  const frame = createRoutineScene(move);
  const point = new Vector3();
  let deepest = 0;
  const visit = (mesh: Mesh, check: () => number) => {
    const positions = mesh.geometry.getAttribute('position');
    for (let k = 0; k < positions.count; k++) {
      point.fromBufferAttribute(positions, k).applyMatrix4(mesh.matrixWorld);
      deepest = Math.max(deepest, check() * 100);
    }
  };
  try {
    const meshes: Mesh[] = [];
    frame.scene.traverse((object) => { if (object instanceof Mesh) meshes.push(object); });
    const head = meshes.filter(({ name }) => ['occiput', 'face', 'fringe', 'nose', 'ear'].includes(name));
    const movers = meshes.filter(({ name }) => ['weight plate', 'palm', 'fingers', 'thumb', 'arm'].includes(name));
    assert.equal(head.length, 6);
    assert.equal(movers.length, 9);
    const local = new Vector3(), radii = new Vector3();
    for (let i = 0; i <= count; i++) {
      frame.update({ progress: i / count, view: presetView(move.views[0]) });
      frame.scene.updateMatrixWorld(true);
      const lofts = meshes.filter(({ name }) => ['neck', 'torso', 'sleeve'].includes(name)).map((mesh) => [mesh.name, loftRings(mesh)] as const);
      for (const mover of movers) visit(mover, () => {
        let depth = 0;
        for (const part of head) {
          // Head parts are unit spheres scaled to ellipsoids.
          radii.setFromMatrixScale(part.matrixWorld);
          const radius = part.worldToLocal(local.copy(point)).length();
          if (radius < 1) depth = Math.max(depth, (1 - radius) * Math.min(radii.x, radii.y, radii.z));
        }
        // An arm starts inside its own sleeve and shoulder.
        if (mover.name !== 'arm') for (const [, rings] of lofts) depth = Math.max(depth, depthInside(rings, point));
        else for (const [name, rings] of lofts) if (name === 'neck') depth = Math.max(depth, depthInside(rings, point));
        return depth;
      });
    }
  } finally { disposeScene(frame.scene, frame.light); }
  return deepest;
}

test('plate around the world carries the plate right round the head, both ways, with the body still', () => {
  const key = 'plate-around-the-world';
  const start = routinePose(moves[key], 0);
  const turned = [0, 0];
  let previous: number | undefined;
  for (const { p, pose } of frames(key, 0, 1, 400)) {
    const { center, normal, radius } = pose.held!;
    pose.halves.forEach(({ arm }, half) => {
      const offset = sub(arm[2], center);
      const beside = Math.sqrt(dot(offset, offset) - dot(offset, normal) ** 2);
      assert.ok(Math.abs(beside - radius! - 1.8) < .05, `half ${half} hand is ${(beside - radius!).toFixed(1)} cm outside the rim at ${p}`);
      assert.ok(bend(arm) > 30 && bend(arm) <= 150, `half ${half} elbow bends ${bend(arm).toFixed(0)} degrees at ${p}`);
      const wrist = angle(sub(arm[2], arm[1]), pose.handAims![half]!.fingers);
      assert.ok(wrist < 60, `half ${half} wrist bends ${wrist.toFixed(0)} degrees at ${p}`);
    });
    assert.deepEqual(pose.spine, start.spine, 'the hips and trunk stay still');
    assert.deepEqual(pose.crown, start.crown, 'the head stays still');
    pose.halves.forEach(({ leg }, half) => assert.deepEqual(leg, start.halves[half].leg, 'the legs stay still'));
    // Angle of the plate around the vertical line through the head, summed separately for each half of the loop.
    const around = Math.atan2(center[0], center[2]);
    if (previous !== undefined) turned[p <= .5 ? 0 : 1] += Math.atan2(Math.sin(around - previous), Math.cos(around - previous));
    previous = around;
  }
  assert.ok(Math.abs(turned[0] - 2 * Math.PI) < .01 && Math.abs(turned[1] + 2 * Math.PI) < .01, `the plate circles the head once each way (${turned})`);
  const chest = start.spine.at(-1)!;
  const quarter = frames(key, 0, .5, 400).map(({ pose }) => sub(pose.held!.center, chest));
  const front = quarter.filter((v) => Math.abs(v[0]) < 1 && v[2] > 0), behind = quarter.filter((v) => Math.abs(v[0]) < 1 && v[2] < 0);
  assert.ok(front.every((v) => v[1] > 8 && v[1] < 24 && v[2] > 20), 'in front of the face');
  assert.ok(behind.length > 0 && behind.every((v) => v[1] < 14 && v[2] < -12), 'behind the neck');
  assert.ok(Math.min(...quarter.map((v) => v[0])) < -14 && Math.max(...quarter.map((v) => v[0])) > 14, 'past both ears');
  assert.ok(Math.max(...quarter.map((v) => v[1])) < 27, 'around the head, not over it');
});

test('the halo keeps the plate, hands and arms out of the head, neck and shoulders', () => {
  const depth = haloDepth('plate-around-the-world');
  assert.ok(depth === 0, `something is ${depth.toFixed(2)} cm inside the head, neck or shoulders`);
  const inBody = propDepth('plate-around-the-world');
  assert.ok(inBody === 0, `the plate is ${inBody.toFixed(1)} cm inside the body or arms`);
});

test('opposite arm circles swing long arms round the shoulders in opposite directions, then swap', () => {
  const key = 'opposite-arm-circles';
  const start = routinePose(moves[key], 0);
  const turned = [[0, 0], [0, 0]];
  const seen = { across: 0, split: 0 };
  let previous: number[] | undefined;
  for (const { p, pose } of frames(key, 0, 1, 600)) {
    const arms = pose.halves.map(({ arm }) => sub(arm[2], arm[0]));
    const angles = arms.map((v) => Math.atan2(v[2], -v[1]));
    if (previous) angles.forEach((value, half) => {
      const step = Math.atan2(Math.sin(value - previous![half]), Math.cos(value - previous![half]));
      turned[p <= .5 ? 0 : 1][half] += step;
      // Neither arm ever swings back against its direction.
      assert.ok(step * ((half === 0) === (p <= .5) ? 1 : -1) > -1e-6, `half ${half} reverses at ${p}`);
    });
    previous = angles;
    // One hand forward while the other is back, and one up while the other is down.
    if (Math.max(arms[0][2], arms[1][2]) > 30 && Math.min(arms[0][2], arms[1][2]) < -25) seen.across++;
    if (Math.max(arms[0][1], arms[1][1]) > 30 && Math.min(arms[0][1], arms[1][1]) < -25) seen.split++;
    pose.halves.forEach(({ arm }, half) => {
      const side = half === 0 ? -1 : 1;
      assert.ok(bend(arm) < 12, `half ${half} elbow bends ${bend(arm).toFixed(0)} degrees at ${p}`);
      assert.ok(arm[2][0] * side > 17, `half ${half} hand stays on its own side at ${p}`);
    });
    assert.deepEqual(pose.spine, start.spine, 'the trunk stays still');
    pose.halves.forEach(({ leg }, half) => assert.deepEqual(leg, start.halves[half].leg, 'the legs stay still'));
  }
  const total = 4 * Math.PI;
  for (const [half, sign] of [[0, 1], [1, -1]]) {
    assert.ok(Math.abs(turned[0][half] - sign * total) < .15, `half ${half} makes two circles first (${turned[0][half].toFixed(2)})`);
    assert.ok(Math.abs(turned[1][half] + sign * total) < .15, `half ${half} makes two circles back (${turned[1][half].toFixed(2)})`);
  }
  assert.ok(seen.across > 30 && seen.split > 30, `the hands pass opposite each other (${seen.across}, ${seen.split} frames)`);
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

test('wrist circles move the hands through their range', () => {
  const wrist = frames('wrist-circles', .1, .9).map(({ pose }) => {
    const [, elbow, hand] = pose.halves[1].arm;
    return { fore: unit(sub(hand, elbow)), fingers: pose.handAims![1]!.fingers };
  });
  const deviation = wrist.map(({ fore, fingers }) => angle(fore, fingers));
  assert.ok(Math.max(...deviation) > 40 && Math.max(...deviation) < 55, 'the wrist bends within its range');
  assert.ok(Math.max(...wrist.map(({ fingers }) => fingers[1])) > .6 && Math.min(...wrist.map(({ fingers }) => fingers[1])) < -.6, 'up and down');
});
