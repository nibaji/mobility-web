// Checks for the mat moves (mat.ts and mat-*.ts) that the generic harness in moves.test.ts cannot
// see: hands meeting the leg they pull, legs clear of each other, seated and kneeling support on
// the mat, the 90/90 angles and planted hands that do not slide.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Matrix3, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Vec } from '../exercises/rig.ts';
import { depthInside, loftRings } from '../exercises/mesh-checks.ts';
import type { Ring } from '../exercises/mesh-checks.ts';
import { sectionResolution } from '../three/geometry.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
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

// Hold frames of the pulling moves: [move, progress, index of the pulled leg in `halves`].
const holds = [
  ['lying-leg-raise-and-knee-to-chest-pull', .32, 1], ['lying-leg-raise-and-knee-to-chest-pull', .82, 0],
  ['lying-cross-body-knee-pull', .3, 1], ['lying-cross-body-knee-pull', .8, 0],
  ['figure-four-stretch', .31, 0], ['figure-four-stretch', .81, 1],
] as const;

test('pulling hands rest on the leg they pull, within 2 cm of its surface', () => {
  for (const [key, progress, leg] of holds) {
    const scene = open(key);
    try {
      scene.show(progress);
      const rings = loftRings(scene.legs[leg]);
      const holding = key === 'lying-cross-body-knee-pull' ? [1 - leg] : [0, 1];
      for (const index of holding) {
        const gap = Math.min(...vertices(scene.hands[index].getObjectByName('palm')!).map((point) => surfaceGap(rings, point)));
        assert.ok(gap <= 2 && gap > -.5, `${key} hand ${index} is ${gap.toFixed(1)} cm from the leg at ${progress}`);
      }
    } finally { scene.close(); }
  }
});

test('reaching and holding hands stay out of the legs, sampled finely', () => {
  // The generic harness samples hands every 0.025 of the loop; a hand passing a moving leg needs finer steps.
  for (const key of ['lying-leg-raise-and-knee-to-chest-pull', 'lying-cross-body-knee-pull', 'figure-four-stretch']) {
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
    'figure-four-stretch': 1, 'lying-leg-raise-and-knee-to-chest-pull': .5, 'lying-cross-body-knee-pull': .5 };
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
  const trunkDown = ['butterfly-stretch', '90-90-hip-switch', '90-90-hip-lift-off', 'lying-leg-raise-and-knee-to-chest-pull',
    'lying-cross-body-knee-pull', 'figure-four-stretch', 'windshield-wipers-straight-legs'];
  for (const key of trunkDown) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 20; i++) {
        scene.show(i / 20);
        const bottom = lowest(scene.torso);
        assert.ok(bottom <= .6, `${key}: the trunk floats ${bottom.toFixed(1)} cm at ${i / 20}`);
      }
    } finally { scene.close(); }
  }
  for (const key of ['kneeling-side-bend', 'reclined-hero-pose', 'child-s-pose-to-cobra-flow']) {
    const scene = open(key);
    try {
      for (let i = 0; i <= 20; i++) {
        scene.show(i / 20);
        for (const leg of scene.legs) {
          // The rings from the knee to mid-shin: the first ring after the thigh's is the knee.
          const shin = vertices(leg, 6 * sectionResolution).filter((_, k) => k < 3 * sectionResolution);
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

test('planted hands do not slide: child’s pose to cobra and the reclined hero', () => {
  for (const key of ['child-s-pose-to-cobra-flow', 'reclined-hero-pose']) {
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
  const raised = (key: string, progress: number) => moves[key].pose(progress).halves.map(({ leg }) => leg[1][1]);
  for (const key of ['lying-leg-raise-and-knee-to-chest-pull', 'lying-cross-body-knee-pull']) {
    const [left, right] = raised(key, .3);
    const [left2, right2] = raised(key, .8);
    assert.ok(right > left + 20 && left2 > right2 + 20, `${key} lifts each knee in turn`);
  }
});
