// Rendered meshes as solids, for overlap tests. Lofts (limbs, trunk, shoes) and ellipsoids (hands, head) are read
// back from the scene, so the checks follow whatever the renderer draws. Lengths are in centimetres.
import { Matrix4, Vector3 } from 'three';
import type { BufferGeometry, Mesh } from 'three';
import { sectionResolution } from '../three/geometry.ts';

type V = readonly [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A cross-section: centre and two half-axis vectors, and how far along the bone it lies (0..1). */
export interface Slice { c: V; a: V; b: V; at: number }
/** Distance from a point to the surface (negative inside) and the outward direction there. */
export interface Hit { distance: number; out: V }
export interface Solid { slices: Slice[]; hit(p: V, from: number, to: number): Hit | undefined }

/** Ellipse radius seen from direction `d`. */
const radius = (s: Slice, d: V) => Math.hypot(dot(s.a, d), dot(s.b, d));

/** Reads a loft's rings; each keeps its elliptical axes even where the floor has flattened it slightly. */
export function readRings(mesh: Mesh): Slice[] {
  const positions = mesh.geometry.getAttribute('position');
  const m = mesh.matrixWorld.elements;
  const n = sectionResolution, rings: Slice[] = [];
  const point = (i: number): V => {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) * 100, (m[1] * x + m[5] * y + m[9] * z + m[13]) * 100, (m[2] * x + m[6] * y + m[10] * z + m[14]) * 100];
  };
  for (let ring = 0; ring < positions.count / n; ring++) {
    const [right, top, left, low] = [0, n / 4, n / 2, 3 * n / 4].map((k) => point(ring * n + k));
    const half = (p: V, q: V): V => [(p[0] - q[0]) / 2, (p[1] - q[1]) / 2, (p[2] - q[2]) / 2];
    rings.push({
      c: [(right[0] + left[0] + top[0] + low[0]) / 4, (right[1] + left[1] + top[1] + low[1]) / 4, (right[2] + left[2] + top[2] + low[2]) / 4],
      a: half(right, left), b: half(top, low), at: 0,
    });
  }
  return rings;
}

const lerp = (p: V, q: V, t: number): V => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

export function loft(rings: Slice[], bone?: readonly [V, V]): Solid {
  const usable = rings.map((ring) => {
    if (!bone) return ring;
    const axis: V = [bone[1][0] - bone[0][0], bone[1][1] - bone[0][1], bone[1][2] - bone[0][2]];
    return { ...ring, at: dot([ring.c[0] - bone[0][0], ring.c[1] - bone[0][1], ring.c[2] - bone[0][2]], axis) / dot(axis, axis) };
  });
  if (!bone) usable.forEach((ring, i) => { ring.at = i / (usable.length - 1); });
  const slices: Slice[] = [];
  const segments: { from: Slice; to: Slice; axis: V; inverse: number }[] = [];
  for (let i = 1; i < usable.length; i++) {
    const [from, to] = [usable[i - 1], usable[i]];
    const axis: V = [to.c[0] - from.c[0], to.c[1] - from.c[1], to.c[2] - from.c[2]];
    const length = Math.sqrt(dot(axis, axis));
    if (length < .05) continue;
    segments.push({ from, to, axis, inverse: 1 / (length * length) });
    const steps = Math.max(1, Math.ceil(length / 1.5));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      slices.push({ c: lerp(from.c, to.c, t), a: lerp(from.a, to.a, t), b: lerp(from.b, to.b, t), at: from.at + (to.at - from.at) * t });
    }
  }
  return {
    slices,
    hit(p, low, high) {
      let best: Hit | undefined;
      for (const { from, to, axis, inverse } of segments) {
        if (Math.max(from.at, to.at) < low || Math.min(from.at, to.at) > high) continue;
        const t = dot([p[0] - from.c[0], p[1] - from.c[1], p[2] - from.c[2]], axis) * inverse;
        if (t < 0 || t > 1) continue;
        const at = from.at + (to.at - from.at) * t;
        if (at < low || at > high) continue;
        const hit = ellipse(p, lerp(from.c, to.c, t), lerp(from.a, to.a, t), lerp(from.b, to.b, t));
        if (hit && (!best || hit.distance < best.distance)) best = hit;
      }
      return best;
    },
  };
}

/** First-order distance to an ellipse in its own plane. `a` and `b` may be any pair of conjugate half-diameters. */
function ellipse(p: V, c: V, a: V, b: V): Hit | undefined {
  const [aa, bb, ab] = [dot(a, a), dot(b, b), dot(a, b)];
  const area = aa * bb - ab * ab;
  if (aa < .04 || bb < .04 || area < .001) return undefined;
  const d: V = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const [da, db] = [dot(d, a), dot(d, b)];
  // Coordinates of `d` in units of the half-diameters; the ellipse is the unit circle there.
  const [x, y] = [(da * bb - db * ab) / area, (db * aa - da * ab) / area];
  const rho = Math.hypot(x, y);
  if (rho < .02) return { distance: -Math.sqrt(Math.min(aa, bb)), out: aa < bb ? scaled(a, 1 / Math.sqrt(aa)) : scaled(b, 1 / Math.sqrt(bb)) };
  const [ga, gb] = [(x * bb - y * ab) / area, (y * aa - x * ab) / area];
  const gradient: V = [a[0] * ga + b[0] * gb, a[1] * ga + b[1] * gb, a[2] * ga + b[2] * gb];
  const size = Math.sqrt(dot(gradient, gradient));
  return { distance: rho * (rho - 1) / size, out: scaled(gradient, 1 / size) };
}
const scaled = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];

/** A unit sphere mesh stretched by its matrix. */
export function ellipsoids(meshes: readonly Mesh[]): Solid {
  const parts = meshes.map((mesh) => {
    const m = mesh.matrixWorld.clone().premultiply(new Matrix4().makeScale(100, 100, 100));
    return { m, inverse: m.clone().invert() };
  });
  const point = new Vector3();
  const slices = parts.flatMap(({ m }) => {
    const e = m.elements;
    return [-.95, -.6, -.3, 0, .3, .6, .95].map((t): Slice => {
      const r = Math.sqrt(1 - t * t);
      return { c: [e[12] + e[0] * t, e[13] + e[1] * t, e[14] + e[2] * t], a: [e[4] * r, e[5] * r, e[6] * r], b: [e[8] * r, e[9] * r, e[10] * r], at: .5 };
    });
  });
  return {
    slices,
    hit(p) {
      let best: Hit | undefined;
      for (const { inverse } of parts) {
        point.set(p[0], p[1], p[2]).applyMatrix4(inverse);
        const rho = point.length();
        const e = inverse.elements;
        // Gradient of the scaled radius in world space.
        const g: V = [e[0] * point.x + e[1] * point.y + e[2] * point.z, e[4] * point.x + e[5] * point.y + e[6] * point.z, e[8] * point.x + e[9] * point.y + e[10] * point.z];
        const size = Math.sqrt(dot(g, g)) || 1;
        const hit = { distance: rho * (rho - 1) / size, out: scaled(g, 1 / size) };
        if (!best || hit.distance < best.distance) best = hit;
      }
      return best;
    },
  };
}

/** Several solids as one. */
export function union(parts: readonly Solid[]): Solid {
  return {
    slices: parts.flatMap(({ slices }) => slices),
    hit(p, from, to) {
      let best: Hit | undefined;
      for (const part of parts) { const hit = part.hit(p, from, to); if (hit && (!best || hit.distance < best.distance)) best = hit; }
      return best;
    },
  };
}

const slabs = [-.9, -.6, -.3, 0, .3, .5, .7, .85, .96] as const;

/** The palm and fingers. The four fingers (src/three/hand.ts) are read back, straight or curled, as one bent loft. */
export function handSolid(palm: Mesh, fingers: Mesh): Solid {
  const drawn = fingers.geometry.getAttribute('position');
  // The same vertices on straight fingers tell how far along the hand each one lies.
  const straight = (fingers.geometry.userData.straight as BufferGeometry).getAttribute('position');
  const across = new Vector3().setFromMatrixColumn(fingers.matrixWorld, 2).multiplyScalar(100);
  const thickness = new Vector3().setFromMatrixColumn(fingers.matrixWorld, 1).length() * 90;
  const point = new Vector3();
  const slices = slabs.map((t) => {
    const low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate();
    const middle = new Vector3();
    let count = 0;
    for (let i = 0; i < drawn.count; i++) {
      if (Math.abs(straight.getX(i) - t) > .1) continue;
      point.fromBufferAttribute(drawn, i);
      low.min(point);
      high.max(point);
      middle.add(point);
      count++;
    }
    middle.divideScalar(count).setZ((low.z + high.z) / 2);
    return { at: middle.applyMatrix4(fingers.matrixWorld).multiplyScalar(100), width: (high.z - low.z) / 2 };
  });
  const rings = slices.map(({ at, width }, i): Slice => {
    const run = slices[Math.min(i + 1, slices.length - 1)].at.clone().sub(slices[Math.max(i - 1, 0)].at);
    const up = run.cross(across).normalize().multiplyScalar(thickness);
    return { c: [at.x, at.y, at.z], a: [across.x * width, across.y * width, across.z * width], b: [up.x, up.y, up.z], at: 0 };
  });
  return union([ellipsoids([palm]), loft(rings)]);
}

/** A box or cylinder placed by its mesh matrix (rotation and position only). */
export function primitive(mesh: Mesh): Solid | undefined {
  const { type, parameters } = mesh.geometry as unknown as { type: string; parameters: Record<string, number> };
  const inverse = mesh.matrixWorld.clone().invert();
  const local = new Vector3(), out = new Vector3();
  const finish = (distance: number): Hit => {
    out.normalize().transformDirection(mesh.matrixWorld);
    return { distance: distance * 100, out: [out.x, out.y, out.z] };
  };
  const enter = (p: V) => local.set(p[0] / 100, p[1] / 100, p[2] / 100).applyMatrix4(inverse);
  if (type === 'BoxGeometry') {
    const size = [parameters.width / 2, parameters.height / 2, parameters.depth / 2];
    return { slices: [], hit(p) {
      enter(p);
      const past = local.toArray().map((value, i) => Math.abs(value) - size[i]);
      const outside = past.map((value) => Math.max(0, value));
      const signs = local.toArray().map((value) => Math.sign(value) || 1);
      const most = Math.max(...past);
      if (most > 0) { out.set(outside[0] * signs[0], outside[1] * signs[1], outside[2] * signs[2]); return finish(Math.hypot(...outside)); }
      out.set(0, 0, 0).setComponent(past.indexOf(most), signs[past.indexOf(most)]);
      return finish(most);
    } };
  }
  if (type === 'CylinderGeometry') {
    return { slices: [], hit(p) {
      enter(p);
      const around = Math.hypot(local.x, local.z), wall = around - parameters.radiusTop, end = Math.abs(local.y) - parameters.height / 2;
      const [x, z] = around > 1e-6 ? [local.x / around, local.z / around] : [1, 0], up = Math.sign(local.y) || 1;
      if (wall > 0 && end > 0) { out.set(x * wall, up * end, z * wall); return finish(Math.hypot(wall, end)); }
      if (wall > end) out.set(x, 0, z); else out.set(0, up, 0);
      return finish(Math.max(wall, end));
    } };
  }
  if (type === 'SphereGeometry') {
    return { slices: [], hit(p) {
      enter(p);
      out.copy(local);
      return finish(local.length() - parameters.radius);
    } };
  }
  return undefined;
}

/** Deepest overlap in cm of the parts of `a` and `b` between the given bone fractions (0 when apart). */
export function overlap(a: Solid, [fromA, toA]: readonly [number, number], b: Solid, [fromB, toB]: readonly [number, number]) {
  let deepest = 0;
  for (const slice of a.slices) {
    if (slice.at < fromA || slice.at > toA) continue;
    const hit = b.hit(slice.c, fromB, toB);
    if (!hit) continue;
    deepest = Math.max(deepest, radius(slice, hit.out) - hit.distance);
  }
  return deepest;
}
