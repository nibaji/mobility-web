// Mesh-reading helpers shared by the exercise and routine-move tests.
import { Matrix3, Vector3 } from 'three';
import type { Mesh } from 'three';
import { sectionResolution } from '../three/geometry.ts';

export interface Ring { center: Vector3; side: Vector3; top: Vector3 }

/** Reads the elliptical cross-sections back from a lofted mesh in world space. */
export function loftRings(mesh: Mesh): Ring[] {
  const positions = mesh.geometry.getAttribute('position');
  const rings: Ring[] = [];
  for (let ring = 0; ring < positions.count / sectionResolution; ring++) {
    const points = Array.from({ length: sectionResolution }, (_, i) =>
      new Vector3().fromBufferAttribute(positions, ring * sectionResolution + i).applyMatrix4(mesh.matrixWorld));
    const center = points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(sectionResolution);
    rings.push({ center, side: points[0].clone().sub(center), top: points[sectionResolution / 4].clone().sub(center) });
  }
  return rings;
}

/** How far a point lies inside a lofted limb or trunk, in metres (0 when outside). */
export function depthInside(rings: Ring[], point: Vector3) {
  let deepest = 0;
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
    if (radius >= 1) continue;
    const offset = side.multiplyScalar(local.x).add(top.multiplyScalar(local.y)).length();
    deepest = Math.max(deepest, radius > .05 ? offset * (1 / radius - 1) : Math.min(side.length(), top.length()) * (1 - radius));
  }
  return deepest;
}
