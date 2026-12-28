// Checks for the mat moves (mat.ts and mat-*.ts) that the generic harness in moves.test.ts cannot
// see: hands meeting the leg they pull, legs clear of each other, seated and kneeling support on
// the mat, the 90/90 angles, the paths of the pressed, pulled and rocking joints, and planted hands that do not slide.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Matrix3, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Vec } from '../exercises/rig.ts';
import { depthInside, loftRings } from '../exercises/mesh-checks.ts';
import type { Ring } from '../exercises/mesh-checks.ts';
import { jointRings, sectionResolution } from '../three/geometry.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { mat } from './mat.ts';
import { moves, routinePose } from './registry.ts';
import { createRoutineScene } from './three-scene.ts';

const degrees = (radians: number) => radians * 180 / Math.PI;
const v = (point: Vec) => new Vector3(...point);

function open(key: string) {
  const move = moves[key];
  assert.ok(move, `${key} is registered`);
  const frame = createRoutineScene(move);
  const view = presetView(move.views[0]);
  const root = frame.instructor.root;
  const groups = (name: string) => root.children.filter((group): group is Group =>
    group instanceof Group && group.children.some((mesh) => mesh.name === name));
  const meshes = (name: string) => root.children.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.name === name);
  return {
    hands: groups('palm'), shoes: groups('sole'), legs: meshes('leg'), torso: meshes('torso')[0],
    show(progress: number) {
      frame.update({ progress, view });
      frame.scene.updateMatrixWorld(true);
      return routinePose(move, progress);
    },
    close: () => disposeScene(frame.scene, frame.light),
  };
}

function vertices(object: Object3D, from = 0) {
  const points: Vector3[] = [];
  object.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const positions = part.geometry.getAttribute('position');
    for (let k = from; k < positions.count; k++) points.push(new Vector3().fromBufferAttribute(positions, k).applyMatrix4(part.matrixWorld));
  });
  return points;
}

const lowest = (object: Object3D) => new Box3().setFromObject(object, true).min.y * 100;

/** Approximate distance (cm) from a point outside a lofted limb to its surface; negative inside. */
function surfaceGap(rings: Ring[], point: Vector3) {
  let best = Infinity;
  for (let k = 0; k < rings.length - 1; k++) {
    const [a, b] = [rings[k], rings[k + 1]];
    const axis = b.center.clone().sub(a.center);
    if (axis.lengthSq() < 1e-10) continue;
    const t = point.clone().sub(a.center).dot(axis) / axis.lengthSq();
    if (t < 0 || t > 1) continue;
    const side = a.side.clone().lerp(b.side, t), top = a.top.clone().lerp(b.top, t);
    if (side.length() < 1e-4 || top.length() < 1e-4) continue;
    const basis = new Matrix3().set(side.x, top.x, axis.x, side.y, top.y, axis.y, side.z, top.z, axis.z);
    if (Math.abs(basis.determinant()) < 1e-14) continue;
    const local = point.clone().sub(a.center.clone().lerp(b.center, t)).applyMatrix3(basis.invert());
    const radius = Math.hypot(local.x, local.y);
    const offset = side.multiplyScalar(local.x).add(top.multiplyScalar(local.y)).length();
    best = Math.min(best, radius < 1e-6 ? -Infinity : offset * (1 - 1 / radius) * 100);
  }
  return best;
}

// Hold frames of the pulling moves: [move, progress, index of the pulled leg in `halves`, holding hands].
// The hand opposite the working leg guides the knee across; the other one rests on the mat.
const holds = [
  ['lying-leg-raise-knee-pull-and-cross-over', .2, 1, [0, 1]], ['lying-leg-raise-knee-pull-and-cross-over', .7, 0, [0, 1]],
  ['lying-leg-raise-knee-pull-and-cross-over', .26, 1, [0]], ['lying-leg-raise-knee-pull-and-cross-over', .76, 0, [1]],
  ['lying-leg-raise-knee-pull-and-cross-over', .32, 1, [0]], ['lying-leg-raise-knee-pull-and-cross-over', .82, 0, [1]],
  ['figure-four-stretch', .31, 0, [0, 1]], ['figure-four-stretch', .81, 1, [0, 1]],
] as const;

test('pulling hands rest on the leg they pull, within 2 cm of its surface', () => {
  for (const [key, progress, leg, holding] of holds) {
    const scene = open(key);
    try {
      scene.show(progress);
      const rings = loftRings(scene.legs[leg]);
      for (const index of holding) {
        const gap = Math.min(...vertices(scene.hands[index].getObjectByName('palm')!).map((point) => surfaceGap(rings, point)));
        assert.ok(gap <= 2 && gap > -.5, `${key} hand ${index} is ${gap.toFixed(1)} cm from the leg at ${progress}`);
      }
    } finally { scene.close(); }
  }
});

test('reaching and holding hands stay out of the legs, sampled finely', () => {
  // The generic harness samples hands every 0.025 of the loop; a hand passing a moving leg needs finer steps.
  for (const key of ['lying-leg-raise-knee-pull-and-cross-over', 'figure-four-stretch']) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 200; i++) {
        scene.show(i / 200);
        const lofts = scene.legs.map(loftRings);
        for (const hand of scene.hands) {
          for (const point of vertices(hand).filter((_, k) => k % 3 === 0)) {
            const depth = Math.max(...lofts.map((rings) => depthInside(rings, point))) * 100;
            assert.ok(depth <= .5, `${key}: a hand is ${depth.toFixed(1)} cm inside a leg at ${i / 200}`);
          }
        }
      }
    } finally { scene.close(); }
  }
});

test('legs stay clear of each other (a crossed ankle may rest on the other thigh)', () => {
  const allowed: Record<string, number> = { 'butterfly-stretch': .5, '90-90-hip-switch': .5, '90-90-hip-lift-off': .5,
    'figure-four-stretch': 1, 'figure-four-hip-rotation': 1, 'lying-leg-raise-knee-pull-and-cross-over': .5, 'wide-knee-hip-rocks': .5 };
  for (const [key, limit] of Object.entries(allowed)) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 40; i++) {
        scene.show(i / 40);
        // Skip the two rings at each thigh's root, which start inside the pelvis.
        for (const [a, b] of [[0, 1], [1, 0]]) {
          const rings = loftRings(scene.legs[b]);
          const depth = Math.max(...vertices(scene.legs[a], 2 * sectionResolution).map((point) => depthInside(rings, point))) * 100;
          assert.ok(depth <= limit, `${key}: leg ${a} is ${depth.toFixed(1)} cm inside leg ${b} at ${i / 40}`);
        }
      }
    } finally { scene.close(); }
  }
});

test('seated and lying moves rest the trunk on the mat; kneeling moves rest the knees and shins on it', () => {
  const trunkDown = ['butterfly-stretch', '90-90-hip-switch', '90-90-hip-lift-off', 'lying-leg-raise-knee-pull-and-cross-over',
    'figure-four-stretch', 'figure-four-hip-rotation', 'windshield-wipers-straight-legs'];
  for (const key of trunkDown) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 20; i++) {
        scene.show(i / 20);
        // In the 90/90 the pelvis rolls onto one buttock: the root of that thigh carries it.
        const rolled = key.startsWith('90-90');
        if (rolled) assert.ok(lowest(scene.torso) <= 2.5, `${key}: the pelvis hangs ${lowest(scene.torso).toFixed(1)} cm up at ${i / 20}`);
        const roots = scene.legs.map((leg) => Math.min(...vertices(leg, sectionResolution).slice(0, 2 * sectionResolution).map((point) => point.y)) * 100);
        const bottom = rolled ? Math.min(lowest(scene.torso), ...roots) : lowest(scene.torso);
        assert.ok(bottom <= (rolled ? 1.2 : .6), `${key}: the trunk floats ${bottom.toFixed(1)} cm at ${i / 20}`);
      }
    } finally { scene.close(); }
  }
  for (const key of ['kneeling-side-bend', 'reclined-hero-pose', 'child-s-pose-to-cobra-flow', 'wide-knee-hip-rocks']) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 20; i++) {
        scene.show(i / 20);
        for (const leg of scene.legs) {
          // The rings from the knee to mid-shin: after the thigh's five come the knee's and three of the shin's.
          const shin = vertices(leg, 5 * sectionResolution).filter((_, k) => k < (jointRings + 3) * sectionResolution);
          const bottom = Math.min(...shin.map((point) => point.y)) * 100;
          assert.ok(bottom <= .6, `${key}: a knee floats ${bottom.toFixed(1)} cm at ${i / 20}`);
        }
        for (const shoe of scene.shoes) assert.ok(lowest(shoe) <= 1, `${key}: a foot floats at ${i / 20}`);
      }
    } finally { scene.close(); }
  }
  // Figure four starts lying with both feet flat on the mat.
  const scene = open('figure-four-stretch');
  try {
    for (const progress of [0, .5, 1]) {
      scene.show(progress);
      for (const shoe of scene.shoes) assert.ok(lowest(shoe) <= .3, `a planted foot floats ${lowest(shoe).toFixed(1)} cm at ${progress}`);
    }
  } finally { scene.close(); }
});

test('the 90/90 positions bend both knees and set the thighs at about right angles, with the thighs on the mat', () => {
  for (const [key, progresses] of [['90-90-hip-switch', [0, .5]], ['90-90-hip-lift-off', [0, .5]]] as const) {
    const scene = open(key);
    try {
      for (const progress of progresses) {
        const pose = scene.show(progress);
        const thighs = pose.halves.map(({ leg }) => v(leg[1]).sub(v(leg[0])));
        for (const { leg } of pose.halves) {
          const knee = 180 - degrees(v(leg[0]).sub(v(leg[1])).angleTo(v(leg[2]).sub(v(leg[1]))));
          assert.ok(knee >= 80 && knee <= 100, `${key}: a knee bends ${knee.toFixed(0)} degrees at ${progress}`);
        }
        const between = degrees(thighs[0].angleTo(thighs[1]));
        assert.ok(between >= 80 && between <= 100, `${key}: the thighs are ${between.toFixed(0)} degrees apart at ${progress}`);
        for (const leg of scene.legs) assert.ok(lowest(leg) <= .6, `${key}: a leg floats ${lowest(leg).toFixed(1)} cm at ${progress}`);
      }
    } finally { scene.close(); }
  }
});

test('planted hands do not slide: child’s pose to cobra, the hip rocks and the reclined hero', () => {
  for (const key of ['child-s-pose-to-cobra-flow', 'wide-knee-hip-rocks', 'reclined-hero-pose']) {
    const scene = open(key);
    try {
      const first: (Vector3 | undefined)[] = [undefined, undefined];
      for (let i = 0; i <= 100; i++) {
        const pose = scene.show(i / 100);
        scene.hands.forEach((hand, index) => {
          if (pose.hands?.[index] !== 'floor') return;
          const palm = hand.getObjectByName('palm')!.getWorldPosition(new Vector3()).multiplyScalar(100);
          first[index] ??= palm;
          const slide = palm.distanceTo(first[index]!);
          assert.ok(slide <= .3, `${key}: hand ${index} slides ${slide.toFixed(2)} cm at ${i / 100}`);
        });
      }
      assert.ok(first.every(Boolean), `${key}: both hands are planted at some point`);
    } finally { scene.close(); }
  }
});

test('one-sided mat moves work the right side, then the left', () => {
  // halves[1] (+x) is the figure's right lying face up.
  const heights = (progress: number) => moves['lying-leg-raise-knee-pull-and-cross-over'].pose(progress).halves.map(({ leg }) => leg[1][1]);
  const [left, right] = heights(.2), [left2, right2] = heights(.7);
  assert.ok(right > left + 20 && left2 > right2 + 20, 'each knee lifts in turn');
});

test('the knee pull raises a straight leg, draws the knee in, then takes it across with the shoulders down', () => {
  const key = 'lying-leg-raise-knee-pull-and-cross-over';
  for (const [start, side] of [[0, 1], [.5, 0]] as const) {
    const at = (progress: number) => moves[key].pose(start + progress);
    const sign = side ? 1 : -1;
    const [hip, knee, ankle] = at(.11).halves[side].leg.map(v);
    assert.ok(ankle.y > 70, `the ankle rises only to ${ankle.y.toFixed(0)} cm`);
    assert.ok(degrees(knee.clone().sub(hip).angleTo(ankle.clone().sub(knee))) < 10, 'the raised leg is straight');
    const pulled = at(.2), crossed = at(.32);
    assert.ok(v(pulled.halves[side].leg[1]).distanceTo(v(pulled.spine.at(-1)!)) < 42, 'the pull brings the knee toward the chest');
    assert.ok(pulled.halves[side].leg[1][0] * sign > 0, 'the pull stays on its own side');
    assert.ok(crossed.halves[side].leg[1][0] * sign < -15, 'the knee crosses well past the midline');
    // The pelvis rolls with the knee: the working hip rises above the other one.
    assert.ok(crossed.halves[side].leg[0][1] - crossed.halves[1 - side].leg[0][1] > 5, 'the pelvis rolls toward the opposite side');
    for (const { arm } of crossed.halves) assert.ok(arm[0][1] < 9.5, `a shoulder lifts to ${arm[0][1].toFixed(1)} cm`);
  }
});

test('figure-four hip rotation: the top ankle stays on the support knee and presses it in over a planted foot', () => {
  const scene = open('figure-four-hip-rotation');
  try {
    // The right ankle crosses first, over the left leg (halves[0]).
    for (const [start, support] of [[0, 0], [.5, 1]] as const) {
      const inward = support ? -1 : 1;
      const released = scene.show(start + .12).halves[support].leg;
      const pressed = scene.show(start + .16).halves[support].leg;
      assert.ok((pressed[1][0] - released[1][0]) * inward > 15, 'the support knee moves toward the midline');
      assert.ok(released[1][1] - pressed[1][1] > 4, 'the support knee moves down');
      // Inward rotation of the hip: the shin swings outward relative to the thigh's vertical plane.
      const shinLean = (leg: typeof pressed) => (leg[1][0] - leg[2][0]) * inward;
      assert.ok(shinLean(pressed) - shinLean(released) > 15, 'the shin leans in from the planted foot');
      let first: Vector3 | undefined;
      for (let i = 0; i <= 54; i++) {
        const progress = start + .11 + .27 * i / 54;
        const pose = scene.show(progress);
        const ankle = v(pose.halves[support].leg[2]);
        first ??= ankle;
        // The shoe rolls onto its inner edge, which carries the ankle inward; the edge itself stays put.
        assert.ok(ankle.distanceTo(first) < 2.5, `the planted ankle slides ${ankle.distanceTo(first).toFixed(1)} cm at ${progress}`);
        assert.ok(lowest(scene.shoes[support]) <= .3, `the planted foot floats at ${progress}`);
        const rings = loftRings(scene.legs[support]);
        // The last rings of the top leg are its ankle.
        const count = scene.legs[1 - support].geometry.getAttribute('position').count;
        const gap = Math.min(...vertices(scene.legs[1 - support], count - 4 * sectionResolution).map((point) => surfaceGap(rings, point)));
        assert.ok(gap <= 1.5, `the top ankle is ${gap.toFixed(1)} cm off the support leg at ${progress}`);
      }
    }
  } finally { scene.close(); }
});

test('wide-knee hip rocks: knees wide and planted, hips travel past them, back straight ahead of the heels', () => {
  const { pose } = moves['wide-knee-hip-rocks'];
  const start = pose(0);
  let [back, ahead] = [Infinity, -Infinity];
  // The back rounds with the hips near the heels and stays straight from halfway forward.
  for (let i = 0; i <= 100; i++) {
    const next = pose(i / 100);
    const knees = next.halves.map(({ leg }) => v(leg[1]));
    assert.ok(knees[0].distanceTo(knees[1]) >= 55, 'the knees stay wide apart');
    knees.forEach((point, side) => assert.ok(point.distanceTo(v(start.halves[side].leg[1])) < .1, 'a knee slides'));
    const travel = next.spine[0][2] - knees[0].z;
    back = Math.min(back, travel); ahead = Math.max(ahead, travel);
    const spine = next.spine.map(v);
    const bend = degrees(spine[1].clone().sub(spine[0]).angleTo(spine.at(-1)!.clone().sub(spine.at(-2)!)));
    assert.ok(bend < (travel < -3 ? 35 : 5), `the back bends ${bend.toFixed(0)} degrees`);
  }
  assert.ok(back < -25 && ahead > 20, `the hips travel from ${back.toFixed(0)} to ${ahead.toFixed(0)} cm about the knees`);
});

/** Joint angles (degrees) of one leg in the pelvis frame; anatomical standing is zero. */
function legAngles(pose: ReturnType<typeof routinePose>, index: number) {
  const chest = v(pose.spine.at(-1)!);
  const rightward = v(pose.face).cross(v(pose.crown).sub(chest));
  const outward = v(pose.halves[index].leg[0]).sub(v(pose.halves[1 - index].leg[0])).normalize();
  const side = Math.sign(outward.dot(rightward)); // 1 for the figure's right leg.
  const right = outward.clone().multiplyScalar(side);
  const trunk = v(pose.spine[1]).sub(v(pose.spine[0]));
  const crownward = trunk.addScaledVector(right, -trunk.dot(right)).normalize();
  const ahead = crownward.clone().cross(right);
  const [hip, knee, ankle] = pose.halves[index].leg.map(v);
  const thigh = knee.clone().sub(hip).normalize(), shin = ankle.clone().sub(knee).normalize();
  const hinge = shin.clone().cross(thigh).normalize();
  const neutral = right.clone().addScaledVector(thigh, -right.dot(thigh)).normalize();
  return {
    flexion: degrees(Math.atan2(thigh.dot(ahead), -thigh.dot(crownward))),
    abduction: degrees(Math.asin(thigh.dot(outward))),
    /** Outward rotation is positive. */
    rotation: side * degrees(Math.atan2(neutral.clone().cross(hinge).dot(thigh), neutral.dot(hinge))),
    knee: degrees(thigh.angleTo(shin)),
    /** The way the kneecap faces, seen along the shin. */
    front: thigh.clone().addScaledVector(shin, -thigh.dot(shin)).normalize(), shin,
  };
}

test('feet follow their knees: no foot twists the shin more than 45 degrees under a bent knee', () => {
  for (const key of mat.map((move) => move.key)) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 50; i++) {
        const pose = scene.show(i / 50);
        for (const index of [0, 1]) {
          const { knee, front, shin } = legAngles(pose, index);
          if (knee < 40) continue;
          const toes = new Vector3(1, 0, 0).applyQuaternion(scene.shoes[index].quaternion);
          toes.addScaledVector(shin, -toes.dot(shin));
          if (toes.length() < .3) continue;
          const twist = degrees(toes.angleTo(front));
          assert.ok(twist <= 45, `${key}: foot ${index} is turned ${twist.toFixed(0)} degrees from its knee at ${i / 50}`);
        }
      }
    } finally { scene.close(); }
  }
});

test('shoes pass over and rest beside the other leg, not through it', () => {
  for (const key of ['figure-four-stretch', 'figure-four-hip-rotation']) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 100; i++) {
        scene.show(i / 100);
        for (const index of [0, 1]) {
          const rings = loftRings(scene.legs[1 - index]);
          const depth = Math.max(...vertices(scene.shoes[index]).filter((_, k) => k % 2 === 0).map((point) => depthInside(rings, point))) * 100;
          assert.ok(depth <= 1, `${key}: shoe ${index} is ${depth.toFixed(1)} cm inside the other leg at ${i / 100}`);
        }
      }
    } finally { scene.close(); }
  }
});

test('the 90/90 pelvis turns with the knees, so the back hip stays within its inward rotation', () => {
  for (const [key, progress, limit] of [['90-90-hip-switch', 0, 60], ['90-90-hip-switch', .5, 60], ['90-90-hip-lift-off', .2, 70]] as const) {
    const pose = moves[key].pose(progress);
    const angles = [0, 1].map((index) => legAngles(pose, index));
    const back = angles[0].rotation < angles[1].rotation ? 0 : 1;
    const inward = -angles[back].rotation, outward = angles[1 - back].rotation;
    assert.ok(inward > 35 && inward <= limit, `${key}: the back hip turns in ${inward.toFixed(0)} degrees at ${progress}`);
    assert.ok(outward > 45 && outward <= 75, `${key}: the front hip turns out ${outward.toFixed(0)} degrees at ${progress}`);
    // The back hip lifts as the pelvis rolls onto the front leg's buttock.
    assert.ok(pose.halves[back].leg[0][1] - pose.halves[1 - back].leg[0][1] > 5, `${key}: the pelvis stays level at ${progress}`);
  }
});

test('the mat moves reach their full, but human, ranges', () => {
  const at = (key: string, progress: number) => moves[key].pose(progress);
  const between = (value: number, low: number, high: number, name: string) =>
    assert.ok(value >= low && value <= high, `${name} is ${value.toFixed(0)} degrees, outside ${low} to ${high}`);
  const bend = (pose: ReturnType<typeof routinePose>) => {
    const spine = pose.spine.map(v);
    return degrees(spine[1].clone().sub(spine[0]).angleTo(spine.at(-1)!.clone().sub(spine.at(-2)!)));
  };
  /** The upper arm behind the trunk, 0 when it hangs beside it. */
  const armBehind = (pose: ReturnType<typeof routinePose>) => {
    const spine = pose.spine.map(v);
    const [shoulder, elbow] = pose.halves[0].arm.map(v);
    return degrees(elbow.sub(shoulder).angleTo(spine.at(-2)!.clone().sub(spine.at(-1)!)));
  };
  between(legAngles(at('lying-leg-raise-knee-pull-and-cross-over', .115), 1).flexion, 75, 90, 'the straight-leg raise');
  const wipers = at('windshield-wipers-bent-knees', .25);
  const line = v(wipers.halves[1].leg[0]).sub(v(wipers.halves[0].leg[0]));
  between(Math.abs(degrees(Math.atan2(line.y, line.x))), 38, 45, 'the trunk rotation of the bent-knee wipers');
  for (const index of [0, 1]) between(Math.abs(legAngles(wipers, index).abduction), 20, 30, 'the hip share of the bent-knee wipers');
  between(bend(at('kneeling-side-bend', .26)), 28, 35, 'the side bend');
  between(armBehind(at('reclined-hero-pose', .5)), 45, 75, 'the reach behind the trunk in the reclined hero');
  between(bend(at('child-s-pose-to-cobra-flow', 0)), 35, 50, 'the rounding of the child’s pose');
  between(bend(at('child-s-pose-to-cobra-flow', .5)), 35, 50, 'the extension of the cobra');
  for (const key of ['child-s-pose-to-cobra-flow', 'wide-knee-hip-rocks']) between(legAngles(at(key, 0), 0).flexion, 110, 140, `${key}: hip flexion at the heels`);
  // The cobra lowers the thighs and the pelvis to the mat.
  const cobra = at('child-s-pose-to-cobra-flow', .5);
  assert.ok(cobra.halves[0].leg[0][1] < 13.5, `the hips stay ${cobra.halves[0].leg[0][1].toFixed(1)} cm up in the cobra`);
});

test('the kneeling side bend keeps the body’s weight over the knees and shins', () => {
  const pose = moves['kneeling-side-bend'].pose(.26);
  // Segment masses as fractions of body mass (Winter), at the segment midpoints.
  const parts: [number, Vector3][] = [[.497, v(pose.spine[4])], [.081, v(pose.crown)]];
  for (const { arm, leg } of pose.halves) {
    const [shoulder, elbow, wrist] = arm.map(v), [hip, knee, ankle] = leg.map(v);
    parts.push([.028, shoulder.clone().lerp(elbow, .5)], [.022, elbow.clone().lerp(wrist, .5)], [.1, hip.clone().lerp(knee, .43)], [.061, knee.clone().lerp(ankle, .6)]);
  }
  const total = parts.reduce((sum, [mass]) => sum + mass, 0);
  const lateral = Math.abs(parts.reduce((sum, [mass, point]) => sum + mass * point.x, 0) / total);
  const edge = Math.abs(pose.halves[0].leg[1][0]) + 5; // The knee is 5 cm in half-width.
  assert.ok(edge - lateral > 2, `the weight is ${(edge - lateral).toFixed(1)} cm inside the edge of support`);
});

const kneeBend = ([hip, knee, ankle]: readonly Vec[]) => degrees(v(knee).sub(v(hip)).angleTo(v(ankle).sub(v(knee))));

test('kneeling moves that sit back rest the seat on the heels, with no daylight', () => {
  // The distance between the drawn trunk and the nearer shoe; 0 where they press together.
  const seats: [string, number, number][] = [
    ['reclined-hero-pose', 0, 1.2], ['reclined-hero-pose', .25, 1.2], ['reclined-hero-pose', .5, 1.2],
    ['child-s-pose-to-cobra-flow', 0, 1.2], ['child-s-pose-to-cobra-flow', .9, 1.2],
    // With the knees 60 cm apart the seat sinks between the thighs, just above the heels.
    ['wide-knee-hip-rocks', 0, 2.2], ['wide-knee-hip-rocks', .5, 2.2],
    ['kneeling-side-bend', 0, 1.2], ['kneeling-side-bend', .25, 1.2], ['kneeling-side-bend', .75, 1.2],
  ];
  for (const [key, progress, limit] of seats) {
    const scene = open(key);
    try {
      scene.show(progress);
      const rings = loftRings(scene.torso), trunk = vertices(scene.torso);
      const gap = Math.min(...scene.shoes.flatMap((shoe) => vertices(shoe)).map((point) =>
        depthInside(rings, point) > 0 ? 0 : Math.min(...trunk.map((other) => other.distanceTo(point))) * 100));
      assert.ok(gap <= limit, `${key}: the seat is ${gap.toFixed(1)} cm off the heels at ${progress}`);
    } finally { scene.close(); }
  }
});

test('the reclined hero sits on its heels and arches back, rather than bridging from knees to hands', () => {
  const { pose } = moves['reclined-hero-pose'];
  const seat = v(pose(0).spine[0]);
  for (let i = 0; i <= 50; i++) {
    const { spine, halves } = pose(i / 50);
    assert.ok(v(spine[0]).distanceTo(seat) < .1, `the seat moves at ${i / 50}`);
    for (const { leg } of halves) {
      assert.ok(kneeBend(leg) >= 153, `a knee opens to ${kneeBend(leg).toFixed(0)} degrees at ${i / 50}`);
      const slope = degrees(Math.asin((leg[0][1] - leg[1][1]) / v(leg[0]).distanceTo(v(leg[1]))));
      assert.ok(slope <= 29, `the thighs slope ${slope.toFixed(0)} degrees at ${i / 50}`);
    }
  }
  const { spine } = pose(.5);
  const lean = (from: Vec, to: Vec) => degrees(Math.atan2(from[2] - to[2], to[1] - from[1]));
  assert.ok(lean(spine[0], spine[1]) < 45, 'the pelvis stays over the heels');
  assert.ok(lean(spine.at(-2)!, spine.at(-1)!) - lean(spine[0], spine[1]) > 20, 'the back arches');
});

test('the arms reach forward along the mat in the child’s poses', () => {
  for (const key of ['child-s-pose-to-cobra-flow', 'wide-knee-hip-rocks']) for (const { arm } of moves[key].pose(0).halves) {
    assert.ok(kneeBend(arm) < 35, `${key}: an elbow bends ${kneeBend(arm).toFixed(0)} degrees`);
    assert.ok(arm[1][1] < arm[0][1] - 5, `${key}: an elbow is lifted`);
  }
});

test('no limb jerks between two frames of a mat move, as when a hand lands or lifts', () => {
  for (const move of mat) {
    const frames = Math.round(move.duration * 60 / 1000);
    const points = Array.from({ length: frames + 2 }, (_, i) => move.pose((i % frames) / frames).halves.flatMap(({ arm, leg }) => [...arm, ...leg].map(v)));
    for (let i = 1; i <= frames; i++) points[i].forEach((point, j) => {
      const change = points[i + 1][j].clone().add(points[i - 1][j]).addScaledVector(point, -2).length();
      assert.ok(change < .5, `${move.key}: point ${j} changes speed by ${change.toFixed(2)} cm a frame at ${(i / frames).toFixed(4)}`);
    });
  }
});
