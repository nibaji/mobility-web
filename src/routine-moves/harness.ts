// Automatic quality checks for routine moves. Each check returns a list of problems (empty when
// the move passes), so the tests in moves.test.ts can report every move by name and a scratch
// script can prove a check fails on a deliberately bad pose.
import { Box3, Group, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { lengths } from '../exercises/rig.ts';
import type { Pose, Vec } from '../exercises/rig.ts';
import { depthInside, loftRings } from '../exercises/mesh-checks.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { routinePose } from './registry.ts';
import type { RoutineMove } from './registry.ts';
import { createRoutineScene } from './three-scene.ts';

const limit = 6; // Problems reported per check.
const v = (point: Vec) => new Vector3(...point);
const degrees = (radians: number) => radians * 180 / Math.PI;

function collect() {
  const problems: string[] = [];
  return { problems, add(problem: string) { if (problems.length < limit) problems.push(problem); } };
}

/** Every tracked point of a pose, in a fixed order. */
export function posePoints(pose: Pose): Vec[] {
  return [pose.crown, ...pose.spine, ...pose.halves.flatMap(({ arm, leg, foot }) => [...arm, ...leg, foot]),
    ...pose.held ? [pose.held.center] : []];
}

/** Every frame declares a hand and a foot hint for both halves. */
export function checkHints(move: RoutineMove) {
  const { problems, add } = collect();
  for (let i = 0; i <= 100; i++) {
    const pose = routinePose(move, i / 100);
    if (pose.hands?.length !== 2) add(`no hand hints at ${i}%`);
    if (pose.feet?.length !== 2) add(`no foot hints at ${i}%`);
    if (!pose.effort.every(Number.isFinite)) add(`effort point is not finite at ${i}%`);
  }
  return problems;
}

/** Upper arm, forearm, thigh and shin keep the rig's lengths within 0.5 cm. */
export function checkBoneLengths(move: RoutineMove) {
  const { problems, add } = collect();
  for (let i = 0; i <= 100; i++) {
    const pose = routinePose(move, i / 100);
    pose.halves.forEach(({ arm, leg }, half) => {
      const bones = [['upper arm', arm[0], arm[1], lengths.upper], ['forearm', arm[1], arm[2], lengths.fore],
        ['thigh', leg[0], leg[1], lengths.thigh], ['shin', leg[1], leg[2], lengths.shin]] as const;
      for (const [name, a, b, length] of bones) {
        const error = v(a).distanceTo(v(b)) - length;
        if (Math.abs(error) > .5) add(`half ${half} ${name} is off by ${error.toFixed(2)} cm at ${i}%`);
      }
    });
  }
  return problems;
}

/** Knees bend forward within a human range and elbows bend no further than 150 degrees. */
export function checkJointRanges(move: RoutineMove) {
  const { problems, add } = collect();
  const bend = (a: Vec, b: Vec, c: Vec) => 180 - degrees(v(a).sub(v(b)).angleTo(v(c).sub(v(b))));
  for (let i = 0; i <= 100; i++) {
    const pose = routinePose(move, i / 100);
    const chest = v(pose.spine.at(-1)!);
    const rightward = v(pose.face).cross(v(pose.crown).sub(chest)).normalize();
    pose.halves.forEach(({ arm, leg }, half) => {
      const knee = bend(...leg);
      const elbow = bend(...arm);
      if (knee > 155) add(`half ${half} knee bends ${knee.toFixed(0)} degrees at ${i}%`);
      if (elbow > 150) add(`half ${half} elbow bends ${elbow.toFixed(0)} degrees at ${i}%`);
      // A flexing knee turns the shin behind the thigh: thigh x shin points to the figure's left.
      const axis = v(leg[1]).sub(v(leg[0])).cross(v(leg[2]).sub(v(leg[1])));
      if (knee > 10 && axis.normalize().dot(rightward) > .5) add(`half ${half} knee bends backward at ${i}%`);
    });
  }
  return problems;
}

/** No tracked point jumps more than 2 cm in 0.001 of the loop. */
export function checkContinuity(move: RoutineMove) {
  const { problems, add } = collect();
  let previous = posePoints(routinePose(move, 0));
  for (let i = 1; i <= 1000; i++) {
    const points = posePoints(routinePose(move, i / 1000));
    if (points.length !== previous.length) add(`the number of tracked points changes at ${i / 10}%`);
    else points.forEach((point, j) => {
      const step = v(point).distanceTo(v(previous[j]));
      if (step > 2) add(`point ${j} jumps ${step.toFixed(1)} cm at ${i / 10}%`);
    });
    previous = points;
  }
  return problems;
}

/** The loop closes: pose(0) and pose(1) agree within 1 cm, with the same hints. */
export function checkLoopClosure(move: RoutineMove) {
  const { problems, add } = collect();
  const [start, end] = [routinePose(move, 0), routinePose(move, 1)];
  const [a, b] = [posePoints(start), posePoints(end)];
  if (a.length !== b.length) add('the start and end track different points');
  else a.forEach((point, j) => {
    const gap = v(point).distanceTo(v(b[j]));
    if (gap > 1) add(`point ${j} is ${gap.toFixed(1)} cm apart at the loop`);
  });
  if (JSON.stringify([start.hands, start.feet]) !== JSON.stringify([end.hands, end.feet])) add('hints differ across the loop');
  return problems;
}

function open(move: RoutineMove) {
  const frame = createRoutineScene(move);
  const view = presetView(move.views[0]);
  const root = frame.instructor.root;
  const groups = (name: string) => root.children.filter((group): group is Group =>
    group instanceof Group && group.children.some((mesh) => mesh.name === name));
  return {
    frame, root, hands: groups('palm'), shoes: groups('sole'),
    show(progress: number) {
      frame.update({ progress, view });
      frame.scene.updateMatrixWorld(true);
      return routinePose(move, progress);
    },
    close: () => disposeScene(frame.scene, frame.light),
  };
}

function lowest(object: Object3D) {
  return new Box3().setFromObject(object, true).min.y;
}

/**
 * Rendered meshes stay above the floor (lofts may flatten at most 0.5 cm), declared contacts touch
 * it: 'floor' hands within 0.5 cm, 'flat' and 'toes' soles within 1 cm, 'kneel' shoes within 1 cm
 * while the ankle is low, and a 'flat' sole bears weight from heel to forefoot.
 */
export function checkFloorContact(move: RoutineMove) {
  const { problems, add } = collect();
  const scene = open(move);
  const point = new Vector3();
  try {
    for (let i = 0; i <= 100; i++) {
      const pose = scene.show(i / 100);
      const meshes: Mesh[] = [];
      scene.root.traverse((object) => { if (object instanceof Mesh) meshes.push(object); });
      scene.frame.scene.traverse((object) => {
        if (object instanceof Mesh && object.parent?.name.startsWith('held ')) meshes.push(object);
      });
      for (const mesh of meshes) {
        const bottom = lowest(mesh);
        if (bottom < -1e-6) add(`${mesh.name} is ${(-bottom * 100).toFixed(2)} cm below the floor at ${i}%`);
        const flattened = mesh.geometry.userData.clampDepth ?? 0;
        if (flattened > .005) add(`${mesh.name} is flattened ${(flattened * 100).toFixed(2)} cm into the floor at ${i}%`);
      }
      scene.hands.forEach((hand, half) => {
        if (pose.hands?.[half] === 'floor' && lowest(hand) > .005) add(`half ${half} floor hand floats ${(lowest(hand) * 100).toFixed(1)} cm at ${i}%`);
      });
      scene.shoes.forEach((shoe, half) => {
        const mode = pose.feet?.[half];
        const bottom = lowest(shoe);
        const ankle = pose.halves[half].leg[2];
        if ((mode === 'flat' || mode === 'toes' || (mode === 'kneel' && ankle[1] < 8.4)) && bottom > .01) {
          add(`half ${half} ${mode} foot floats ${(bottom * 100).toFixed(1)} cm at ${i}%`);
        }
        if (mode !== 'flat') return;
        const sole = shoe.getObjectByName('sole') as Mesh;
        const positions = sole.geometry.getAttribute('position');
        const patch = new Box3();
        for (let k = 0; k < positions.count; k++) {
          point.fromBufferAttribute(positions, k).applyMatrix4(sole.matrixWorld);
          if (point.y < .01) patch.expandByPoint(point);
        }
        const length = patch.isEmpty() ? 0 : Math.hypot(patch.max.x - patch.min.x, patch.max.z - patch.min.z);
        if (length < .16) add(`half ${half} flat sole touches over only ${(length * 100).toFixed(0)} cm at ${i}%`);
      });
    }
  } finally { scene.close(); }
  return problems;
}

/** Hand surfaces stay out of the thighs and trunk, beyond 0.5 cm of soft tissue. */
export function checkHandsClear(move: RoutineMove) {
  const { problems, add } = collect();
  const scene = open(move);
  const bodies = scene.root.children.filter((part): part is Mesh => part instanceof Mesh && (part.name === 'leg' || part.name === 'torso'));
  const point = new Vector3();
  try {
    for (let i = 0; i <= 40; i++) {
      scene.show(i / 40);
      const lofts = bodies.map((mesh) => [mesh.name, loftRings(mesh)] as const);
      for (const hand of scene.hands) for (const part of hand.children) {
        if (!(part instanceof Mesh)) continue;
        const positions = part.geometry.getAttribute('position');
        for (let k = 0; k < positions.count; k += 2) {
          point.fromBufferAttribute(positions, k).applyMatrix4(part.matrixWorld);
          for (const [name, rings] of lofts) {
            const depth = depthInside(rings, point);
            if (depth > .005) { add(`${part.name} is ${(depth * 100).toFixed(1)} cm inside the ${name} at ${i / 40}`); break; }
          }
        }
      }
    }
  } finally { scene.close(); }
  return problems;
}

/**
 * Each thumb lies on the radial side of its rendered hand for the anatomical side the pose
 * implies, and with the elbow bent the thumb stays within the forearm's turning range
 * (no more than 100 degrees from the mid position, thumb toward the shoulder).
 */
export function checkThumbs(move: RoutineMove) {
  const { problems, add } = collect();
  const scene = open(move);
  const world = (point: Vec) => v(point).multiplyScalar(.01);
  try {
    for (let i = 0; i <= 40; i++) {
      const pose = scene.show(i / 40);
      const chest = world(pose.spine.at(-1)!);
      const rightward = v(pose.face).cross(world(pose.crown).sub(chest)).normalize();
      const middle = world(pose.halves[0].arm[0]).lerp(world(pose.halves[1].arm[0]), .5);
      scene.hands.forEach((hand, half) => {
        const [shoulder, elbow, wrist] = pose.halves[half].arm.map(world);
        const right = shoulder.clone().sub(middle).dot(rightward) > 0;
        const fingers = new Vector3(1, 0, 0).applyQuaternion(hand.quaternion);
        const palm = new Vector3(0, -1, 0).applyQuaternion(hand.quaternion);
        const thumb = hand.getObjectByName('thumb')!.getWorldPosition(new Vector3())
          .sub(hand.getObjectByName('palm')!.getWorldPosition(new Vector3()));
        // Across the hand only: the thumb's middle also lies further along the fingers than the palm's.
        thumb.addScaledVector(fingers, -thumb.dot(fingers));
        const radial = fingers.clone().cross(palm).multiplyScalar(right ? 1 : -1);
        if (thumb.dot(radial) <= 0) add(`half ${half} (${right ? 'right' : 'left'}) thumb is on the little-finger side at ${i / 40}`);
        const fore = wrist.clone().sub(elbow).normalize();
        const upper = elbow.clone().sub(shoulder).normalize();
        if (degrees(upper.angleTo(fore)) < 25) return;
        const across = (vector: Vector3) => vector.clone().addScaledVector(fore, -vector.dot(fore)).normalize();
        const turn = degrees(across(upper.clone().negate()).angleTo(across(thumb)));
        if (turn > 100) add(`half ${half} forearm is turned ${turn.toFixed(0)} degrees from mid position at ${i / 40}`);
      });
    }
  } finally { scene.close(); }
  return problems;
}

/** Rendered hands and shoes turn no more than 10 degrees per 0.002 of the loop, across the wrap too. */
export function checkRotationContinuity(move: RoutineMove) {
  const { problems, add } = collect();
  const scene = open(move);
  const parts = [...scene.hands, ...scene.shoes];
  const previous = parts.map((part) => part.quaternion.clone());
  try {
    for (let i = 0; i <= 501; i++) {
      const progress = i === 501 ? 0 : i / 500;
      scene.show(progress);
      parts.forEach((part, j) => {
        const angle = degrees(part.quaternion.angleTo(previous[j]));
        if (i > 0 && angle > 10) add(`${j < scene.hands.length ? 'hand' : 'shoe'} ${j % 2} turns ${angle.toFixed(0)} degrees at ${progress}`);
        previous[j].copy(part.quaternion);
      });
    }
  } finally { scene.close(); }
  return problems;
}

export const checks = {
  'declares hand and foot hints': checkHints,
  'keeps limb lengths': checkBoneLengths,
  'keeps knees and elbows in range': checkJointRanges,
  'moves continuously': checkContinuity,
  'closes its loop': checkLoopClosure,
  'stays on and above the floor': checkFloorContact,
  'keeps hands out of the body': checkHandsClear,
  'puts thumbs on the anatomical side': checkThumbs,
  'turns hands and feet smoothly': checkRotationContinuity,
} satisfies Record<string, (move: RoutineMove) => string[]>;
