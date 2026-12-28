// Move-specific checks for the standing dynamic moves (standing-dynamic.ts) that the generic
// harness cannot see: squat joint ranges and balance, the lowered knee, the swing's hinge and bell
// clearance, the halo's path, grip and clearance, and the travel of each circling joint.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { depthInside, loftRings } from '../exercises/mesh-checks.ts';
import { add, midpoint, scale, sub, unit } from '../exercises/rig.ts';
import type { Pose, Vec } from '../exercises/rig.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { moves, routinePose } from './registry.ts';
import { centreOfMass, cross, dot, insideHull, soleCorners } from './sd-kit.ts';
import { swingLoop, swingSpan } from './sd-loaded.ts';
import { elbowCircle } from './sd-simple.ts';
import { heldSize } from '../three/equipment.ts';
import { fingertipAt } from '../three/hand.ts';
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

/** Ankle bend (positive with the shin forward over the toes) and sideways tilt of the shin against the sole, in degrees. */
function ankleAngles(pose: Pose, half: number) {
  const { leg: [, knee, ankle], foot } = pose.halves[half];
  const shin = unit(sub(knee, ankle));
  const heading = unit(pose.footAims?.[half] ?? [foot[0] - ankle[0], 0, foot[2] - ankle[2]]);
  const soleDown = pose.soleAims?.[half];
  const above: Vec = soleDown ? scale(unit(soleDown), -1) : pose.feet?.[half] === 'flat' ? [0, 1, 0]
    : unit(sub(shin, scale(heading, dot(shin, heading))));
  return {
    dorsi: degrees(Math.atan2(dot(shin, heading), dot(shin, above))),
    tilt: Math.abs(degrees(Math.asin(dot(shin, unit(cross(above, heading)))))),
  };
}

/** Degrees the upper arm lies behind the plane of the shoulders (the figure faces +z with a still, upright trunk). */
const behind = ({ arm }: Pose['halves'][0]) => -degrees(Math.asin(unit(sub(arm[1], arm[0]))[2]));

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

/** World-space vertices of every mesh under `object`. */
function vertices(object: Object3D) {
  const points: Vector3[] = [];
  object.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let k = 0; k < positions.count; k++) points.push(new Vector3().fromBufferAttribute(positions, k).applyMatrix4(mesh.matrixWorld));
  });
  return points;
}
const groupsWith = (root: Object3D, name: string) => root.children.filter((part) => part.children.some((mesh) => mesh.name === name));

test('the kettlebell handle runs into the bell and leaves room for both hands', () => {
  const { radius, grip, bar } = heldSize.kettlebell;
  const move = moves['kettlebell-swing'];
  const frame = createRoutineScene(move);
  try {
    for (const progress of [0, .2, .3, move.still!, .6, .8]) {
      frame.update({ progress, view: presetView(move.views[0]) });
      frame.scene.updateMatrixWorld(true);
      const prop = frame.scene.getObjectByName('kettlebell body')!.parent!;
      const local = (point: Vector3) => prop.worldToLocal(point.clone());
      const handle = vertices(frame.scene.getObjectByName('kettlebell handle')!).map(local);
      for (const side of [-1, 1]) {
        // The first and last ring of the tube are its cut ends.
        const end = side < 0 ? handle.slice(0, 13) : handle.slice(-13);
        assert.ok(end.every((point) => point.x * side > 0 && point.length() < radius), 'each leg ends inside the bell');
      }
      const hands = groupsWith(frame.instructor.root, 'palm');
      assert.equal(hands.length, 2);
      for (const point of hands.flatMap(vertices).map(local)) {
        assert.ok(point.length() > radius + .02, `a hand is ${((point.length() - radius) * 100).toFixed(1)} cm from the bell at ${progress}`);
        assert.ok(Math.abs(point.x) < bar - .012, `a hand reaches past the bar at ${progress}`);
      }
      for (const fingers of hands.map((hand) => vertices(hand.getObjectByName('fingers')!).map(local))) {
        assert.ok(fingers.some((point) => point.y < grip - .012), 'the fingers pass under the bar');
      }
    }
  } finally { disposeScene(frame.scene, frame.light); }
});

test('elbow circles keep the hands clear of the head and neck', () => {
  const move = moves['elbow-circles'];
  const frame = createRoutineScene(move);
  try {
    for (let progress = .12; progress < .89; progress += .02) {
      frame.update({ progress, view: presetView(move.views[0]) });
      frame.scene.updateMatrixWorld(true);
      const root = frame.instructor.root;
      const head = [...groupsWith(root, 'face'), ...root.children.filter((part) => part.name === 'neck')].flatMap(vertices);
      assert.ok(head.length > 100);
      for (const point of groupsWith(root, 'palm').flatMap(vertices)) {
        const gap = Math.min(...head.map((other) => other.distanceTo(point))) * 100;
        assert.ok(gap > 3, `a hand is ${gap.toFixed(1)} cm from the head or neck at ${progress.toFixed(2)}`);
      }
    }
  } finally { disposeScene(frame.scene, frame.light); }
});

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
        assert.ok(shin >= 22 && shin <= 45, `half ${half} shin leans ${shin.toFixed(0)} degrees at ${p}`);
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
    for (const { leg: [hip, knee] } of start.halves) assert.ok(knee[1] - hip[1] > 8, `the hips sink ${(knee[1] - hip[1]).toFixed(1)} cm below the knees`);
    for (const { p, pose } of frames('deep-squat-hip-rotation', .15, .85, 140)) {
      scene.update({ progress: p, view: presetView(move.views[0]) });
      scene.scene.updateMatrixWorld(true);
      assert.ok(pose.spine[0][1] < 30, `the pelvis stays low (${pose.spine[0][1].toFixed(1)} cm at ${p})`);
      const knees = pose.halves.map(({ leg }) => leg[1][1]);
      assert.ok(Math.max(...knees) > 28, `only one knee is lowered (${knees.map((y) => y.toFixed(0))}) at ${p}`);
      pose.halves.forEach(({ leg }, half) => {
        const side = half === 0 ? -1 : 1;
        const other = pose.halves[1 - half];
        // The foot rolls over its inner edge and turns about the ball, which stays where it was put.
        const innerEdge = (at: Pose): Vec => {
          const { leg: [, , ankle], foot } = at.halves[half];
          const down: Vec = at.soleAims?.[half] ?? [0, -1, 0];
          const heading = unit(at.footAims?.[half] ?? [foot[0] - ankle[0], 0, foot[2] - ankle[2]]);
          return add(ankle, add(add(scale(down, 6), scale(heading, 10)), scale(unit(cross(down, heading)), side * 4.6)));
        };
        assert.ok(Math.hypot(...sub(innerEdge(pose), innerEdge(start))) < .1, `half ${half} foot slides at ${p}`);
        const { dorsi, tilt } = ankleAngles(pose, half);
        assert.ok(dorsi < 42 && tilt < 33, `half ${half} ankle bends ${dorsi.toFixed(0)} and tilts ${tilt.toFixed(0)} degrees at ${p}`);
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
    for (const [p, half] of [[.355, 1], [.695, 0]]) {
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
  // The palms stay pressed together, never crossing, from standing to standing.
  for (const { p, pose } of frames('prying-squat-with-weight-shifts')) {
    const apart = Math.hypot(...sub(pose.halves[1].arm[2], pose.halves[0].arm[2]));
    assert.ok(Math.abs(apart - 3.6) < .01 && pose.halves[1].arm[2][0] > pose.halves[0].arm[2][0], `palms are ${apart.toFixed(1)} cm apart at ${p}`);
  }
  for (const { p, pose } of frames('prying-squat-with-weight-shifts', .25, .78, 60)) {
    pose.halves.forEach(({ arm, leg }, half) => {
      const side = half === 0 ? -1 : 1;
      const inside = (leg[1][0] - arm[1][0]) * side;
      assert.ok(inside > 5 && inside < 12, `half ${half} elbow is ${inside.toFixed(1)} cm inside the knee at ${p}`);
      assert.ok(Math.abs(arm[1][1] - leg[1][1]) < 8, `half ${half} elbow is level with the knee at ${p}`);
    });
    const wrists = Math.abs(pose.halves[1].arm[2][0] - pose.halves[0].arm[2][0]);
    assert.ok(wrists > 3.5 && wrists < 3.7, `hands are ${wrists.toFixed(1)} cm apart at ${p}`);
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
    assert.ok(reach > 21 && reach < 25, `bell centre is ${reach.toFixed(1)} cm from the hands at ${p}`);
    assert.ok(balance(pose, .2) > 2, `centre of mass with the bell is ${balance(pose, .2).toFixed(1)} cm inside the feet at ${p}`);
  }
  const hike = routinePose(moves['kettlebell-swing'], swingSpan()[1] / swingLoop());
  const lean = angle(sub(hike.spine.at(-1)!, hike.spine[0]), [0, 1, 0]);
  assert.ok(lean > 50 && lean < 65, `trunk leans ${lean.toFixed(0)} degrees in the hike`);
  for (const { leg } of hike.halves) {
    assert.ok(bend(leg) < 40, `the knee bends ${bend(leg).toFixed(0)} degrees: a hinge, not a squat`);
    assert.ok(angle(sub(leg[1], leg[2]), [0, 1, 0]) < 15, 'shins stay near vertical');
  }
  assert.ok(hike.held!.center[2] < hike.halves[0].leg[1][2], 'the bell is hiked behind the knees');
  const top = routinePose(moves['kettlebell-swing'], moves['kettlebell-swing'].still!).held!.center[1];
  assert.ok(top > 110 && top < 140, `bell floats to chest height (${top.toFixed(0)} cm)`);
});

test('the kettlebell starts and ends on the floor and swings as a pendulum driven by the hips', () => {
  const move = moves['kettlebell-swing'];
  for (const p of [0, .2, 1]) assert.ok(Math.abs(routinePose(move, p).held!.center[1] - heldSize.kettlebell.radius * 100) < .3, `the bell rests on the floor at ${p}`);
  const step = .004;
  const at = (t: number) => {
    const pose = routinePose(move, t / swingLoop());
    return { bell: pose.held!.center, shoulders: midpoint(pose.halves[0].arm[0], pose.halves[1].arm[0]), pose };
  };
  let fastest = 0, free = 0;
  // From the first hike to the last: two whole swings.
  const [first, last] = swingSpan();
  for (let t = first + .01; t < last - .01; t += .01) {
    const [before, now, after] = [at(t - step), at(t), at(t + step)];
    fastest = Math.max(fastest, Math.hypot(...sub(after.bell, before.bell)) / (2 * step));
    const arm = unit(sub(now.bell, now.shoulders));
    if (degrees(Math.atan2(arm[2], -arm[1])) < 20) continue;
    free++;
    // Force on the bell across the arms, as a share of its weight: a pendulum needs none.
    const acceleration = scale(add(sub(after.bell, now.bell), sub(before.bell, now.bell)), 1 / step ** 2);
    const push = dot(add(acceleration, [0, 981, 0]), [0, -arm[2], arm[1]]) / 981;
    assert.ok(Math.abs(push) < .3, `the arms push the bell with ${push.toFixed(2)} of its weight at ${t.toFixed(2)} s`);
  }
  assert.ok(free > 120, `the bell swings freely for ${free} frames`);
  assert.ok(fastest > 230 && fastest < 350, `the bell peaks at ${fastest.toFixed(0)} cm/s`);
  // The hips are tall again before the arms reach the horizontal: they drive, the arms do not lift.
  const rising = at(first + (last - first) / 4 - .2).pose;
  assert.ok(angle(sub(rising.spine.at(-1)!, rising.spine[0]), [0, 1, 0]) < 5 && rising.held!.center[1] < 115, 'the hips finish first');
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
      assert.ok(wrist < 74, `half ${half} wrist bends ${wrist.toFixed(0)} degrees at ${p}`);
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
      // Without a trunk turn the arm reaches back less the higher it is.
      const raised = angle(sub(arm[1], arm[0]), [0, -1, 0]), back = behind(pose.halves[half]);
      const room = raised < 105 ? 46 : 41;
      assert.ok(back < room, `half ${half} arm is ${back.toFixed(0)} degrees behind at ${raised.toFixed(0)} degrees of elevation, at ${p}`);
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
  assert.ok(range(pelvis, 0) > 19 && range(pelvis, 2) > 19, 'the pelvis travels in both directions');
  assert.ok(range(chest, 0) < 4 && range(chest, 2) < 4, 'the chest stays nearly still');
  for (const { p, pose } of poses) {
    const back = pose.spine.slice(1).reduce((sum, point, i) => sum + Math.hypot(...sub(point, pose.spine[i])), 0);
    assert.ok(Math.abs(back - 51) < .3, `the back is ${back.toFixed(1)} cm long at ${p}`);
    assert.ok(balance(pose) > 3, `the weight stays over the feet at ${p}`);
    // The hands stay on the hips and travel with the pelvis.
    pose.halves.forEach(({ arm }, half) => {
      const fromPelvis = Math.hypot(...sub(arm[2], pose.spine[0])), atRest = Math.hypot(...sub(poses[0].pose.halves[half].arm[2], pelvis[0]));
      assert.ok(Math.abs(fromPelvis - atRest) < 2.5, `half ${half} hand leaves the hip at ${p}`);
      const { fingers, palm } = pose.handAims![half]!;
      const sideways = degrees(Math.asin(Math.abs(dot(unit(sub(arm[2], arm[1])), unit(cross(fingers, palm))))));
      assert.ok(sideways < 21, `half ${half} wrist bends ${sideways.toFixed(0)} degrees sideways at ${p}`);
      assert.ok(palm[0] * (half === 0 ? 1 : -1) > .8, `half ${half} palm rests on the hip at ${p}`);
    });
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
  // The ankle uses most of its range: 15 degrees up of 20, and 45 down of 50.
  const flex = frames('standing-ankle-circles', .12, .4, 200).map(({ pose }) => ankleAngles(pose, 0).dorsi);
  assert.ok(Math.max(...flex) > 12 && Math.max(...flex) < 20 && Math.min(...flex) < -40 && Math.min(...flex) > -50,
    `the ankle bends ${Math.min(...flex).toFixed(0)} to ${Math.max(...flex).toFixed(0)} degrees`);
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
      assert.ok(bend(arm) > 136 && bend(arm) <= 150, `half ${half} elbow bends ${bend(arm).toFixed(0)} degrees at ${p}`);
      const tip = fingertipAt(arm[2], pose.handAims![half]!, pose.handShapes![half]);
      const { distance, direction: [x, y, z] } = elbowCircle.spot;
      const spot = add(arm[0], scale([side * x, y, z], distance));
      assert.ok(Math.hypot(...sub(tip, spot)) < .5, `half ${half} fingertips leave the shoulder at ${p}`);
      heights.push(arm[1][1] - arm[0][1]);
    });
  }
  assert.ok(Math.max(...heights) > 22 && Math.min(...heights) < -20, 'the elbows draw big circles');
});

test('arm circles grow to a wide circle without forcing the arms behind the shoulders', () => {
  const halves = frames('arm-circles', .1, .9, 400).map(({ pose }) => pose.halves[1]);
  const raised = halves.map(({ arm }) => angle(sub(arm[1], arm[0]), [0, -1, 0]));
  assert.ok(Math.max(...raised) > 125 && Math.max(...raised) < 135 && Math.min(...raised) < 55, 'from 50 to 130 degrees of elevation');
  const back = Math.max(...halves.map(behind));
  assert.ok(back > 25 && back < 40, `the arms reach ${back.toFixed(0)} degrees behind the shoulders`);
});

test('wrist circles move the hands through their range', () => {
  const wrist = frames('wrist-circles', .1, .9).map(({ pose }) => {
    const [, elbow, hand] = pose.halves[1].arm;
    return { fore: unit(sub(hand, elbow)), fingers: pose.handAims![1]!.fingers };
  });
  const deviation = wrist.map(({ fore, fingers }) => angle(fore, fingers));
  assert.ok(Math.max(...deviation) > 60 && Math.max(...deviation) < 70, 'the wrist bends within its range');
  assert.ok(Math.max(...wrist.map(({ fingers }) => fingers[1])) > .8 && Math.min(...wrist.map(({ fingers }) => fingers[1])) < -.8, 'up and down');
});
