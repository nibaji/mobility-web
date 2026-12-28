// Mesh measurements for the standing-stretch tests (ss-moves.test.ts): how far a rendered hand
// lies from the hand, arm or body part it is meant to hold, and how deep it sinks into it.
import { Group, Matrix4, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { depthInside, lofts } from '../exercises/mesh-checks.ts';
import type { Ring } from '../exercises/mesh-checks.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { routinePose } from './registry.ts';
import type { RoutineMove } from './registry.ts';
import { createRoutineScene } from './three-scene.ts';

/** Signed distance (m) from a point to a lofted surface: positive outside, negative inside. */
function loftDistance(rings: Ring[], point: Vector3) {
  let best = Infinity;
  for (let k = 0; k < rings.length - 1; k++) {
    const [a, b] = [rings[k], rings[k + 1]];
    const axis = b.center.clone().sub(a.center);
    if (axis.lengthSq() < 1e-10) continue;
    const t = point.clone().sub(a.center).dot(axis) / axis.lengthSq();
    if (t < 0 || t > 1) continue;
    const side = a.side.clone().lerp(b.side, t), top = a.top.clone().lerp(b.top, t);
    if (side.length() < 1e-4 || top.length() < 1e-4) continue;
    const center = a.center.clone().lerp(b.center, t);
    const offset = point.clone().sub(center);
    const along = axis.clone().normalize();
    offset.addScaledVector(along, -offset.dot(along));
    const [x, y] = [offset.dot(side) / side.lengthSq(), offset.dot(top) / top.lengthSq()];
    const radius = Math.hypot(x, y);
    const distance = offset.length();
    best = Math.min(best, radius > 1e-6 ? distance - distance / radius : -Math.min(side.length(), top.length()));
  }
  return best;
}

/** Signed distance (m) from a point to a scaled-sphere mesh: positive outside, negative inside. */
function ellipsoidDistance(mesh: Mesh, point: Vector3) {
  const local = point.clone().applyMatrix4(new Matrix4().copy(mesh.matrixWorld).invert());
  const radius = local.length();
  const center = new Vector3().setFromMatrixPosition(mesh.matrixWorld);
  const distance = point.distanceTo(center);
  return radius > 1e-6 ? distance - distance / radius : -.01;
}

function depthIn(target: Object3D) {
  const parts: ((point: Vector3) => number)[] = [];
  target.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (object.geometry.type === 'SphereGeometry') parts.push((point) => Math.max(0, -ellipsoidDistance(object, point)));
    else for (const rings of lofts(object)) parts.push((point) => depthInside(rings, point));
  });
  return (point: Vector3) => Math.max(...parts.map((part) => part(point)));
}

function surfaceDistance(target: Object3D) {
  const parts: ((point: Vector3) => number)[] = [];
  target.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    if (object.geometry.type === 'SphereGeometry') parts.push((point) => ellipsoidDistance(object, point));
    else for (const rings of lofts(object)) parts.push((point) => loftDistance(rings, point));
  });
  return (point: Vector3) => Math.min(...parts.map((part) => part(point)));
}

export interface Scene {
  show(progress: number): void;
  /** The hand groups, in halves order. */
  hands: Group[];
  /** Arm, leg and sleeve meshes in halves order, and the torso and head. */
  arms: Mesh[];
  legs: Mesh[];
  torso: Mesh;
  head: Object3D;
  /** The nearest approach (cm) of `hand`'s vertices (those `keep` accepts) to `target`'s surface: negative when it sinks in. */
  gap(hand: Object3D, target: Object3D, keep?: (point: Vector3) => boolean): number;
  /** How deep (cm) `part`'s vertices (those `keep` accepts) lie inside `target`: 0 when they stay out. */
  depth(part: Object3D, target: Object3D, keep?: (point: Vector3) => boolean): number;
  close(): void;
}

export function openMove(move: RoutineMove): Scene {
  const frame = createRoutineScene(move);
  const view = presetView(move.views[0]);
  const root = frame.instructor.root;
  const meshes = (name: string) => root.children.filter((part): part is Mesh => part instanceof Mesh && part.name === name);
  const point = new Vector3();
  return {
    show(progress) {
      frame.update({ progress, view });
      frame.scene.updateMatrixWorld(true);
      routinePose(move, progress);
    },
    hands: root.children.filter((group): group is Group => group instanceof Group && group.children.some((mesh) => mesh.name === 'palm')),
    arms: meshes('arm'),
    legs: meshes('leg'),
    torso: meshes('torso')[0],
    head: root.children.find((group) => group instanceof Group && group.children.some((mesh) => mesh.name === 'face'))!,
    gap(hand, target, keep) {
      let best = Infinity;
      const distance = surfaceDistance(target);
      hand.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const positions = part.geometry.getAttribute('position');
        for (let k = 0; k < positions.count; k++) {
          point.fromBufferAttribute(positions, k).applyMatrix4(part.matrixWorld);
          if (!keep || keep(point)) best = Math.min(best, distance(point));
        }
      });
      return best * 100;
    },
    depth(part, target, keep) {
      let deepest = 0;
      const inside = depthIn(target);
      part.traverse((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        const positions = mesh.geometry.getAttribute('position');
        for (let k = 0; k < positions.count; k += 2) {
          point.fromBufferAttribute(positions, k).applyMatrix4(mesh.matrixWorld);
          if (!keep || keep(point)) deepest = Math.max(deepest, inside(point));
        }
      });
      return deepest * 100;
    },
    close: () => disposeScene(frame.scene, frame.light),
  };
}
