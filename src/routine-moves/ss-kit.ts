// Helpers for the standing stretches and lunges (standing-stretches.ts and the ss-*.ts files).
// Centimetres, y up, the standing figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, along, lengths, linked, scale, sub, unit } from '../exercises/rig.ts';
import type { HandAim, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { slerp } from './common.ts';

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const radians = (degrees: number) => degrees * Math.PI / 180;

/** Rotates `v` about the unit `axis` by `angle` radians (right-handed). */
export function rotate(v: Vec, axis: Vec, angle: number): Vec {
  const k = unit(axis);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}

/** The part of `v` perpendicular to `axis`. */
export function across(v: Vec, axis: Vec): Vec {
  const k = unit(axis);
  return sub(v, scale(k, dot(v, k)));
}

/**
 * Surface points of the rendered hand (src/three/instructor.ts) for a wrist and an explicit aim:
 * the palm ellipsoid's centre lies 2.8 cm along the fingers and its palm face 1.8 cm on the palm
 * side of the wrist line; the fingers' palm face lies 6.6 cm along, and the fingertips 9.6 cm along.
 */
export function handPoints(wrist: Vec, aim: HandAim) {
  const fingers = unit(aim.fingers);
  const palm = unit(across(aim.palm, fingers));
  return {
    fingers, palm,
    palmFace: add(wrist, add(scale(fingers, 2.8), scale(palm, 1.8))),
    backFace: add(wrist, add(scale(fingers, 2.8), scale(palm, -2.2))),
    fingerFace: add(wrist, add(scale(fingers, 6.6), scale(palm, 1.8))),
    fingerBack: add(wrist, add(scale(fingers, 6.6), scale(palm, -.6))),
    tip: add(wrist, scale(fingers, 9.6)),
  };
}

/**
 * The outermost point of the rendered hand (src/three/instructor.ts: palm, fingers and thumb
 * ellipsoids) in the direction `normal`, for a wrist and an explicit aim. Where two parts stand
 * out about equally the point blends between them, so it moves smoothly as the hand turns.
 */
export function handSurface(wrist: Vec, aim: HandAim, normal: Vec, side: Side): Vec {
  const fingers = unit(aim.fingers);
  const palm = unit(across(aim.palm, fingers));
  const radial = scale(cross(fingers, palm), side < 0 ? 1 : -1);
  const at = (along: number, palmward: number, thumbward: number) =>
    add(wrist, add(scale(fingers, along), add(scale(palm, palmward), scale(radial, thumbward))));
  const n = unit(normal);
  const parts = ([[at(2.8, -.2, 0), [4.7, 2, 2.7]], [at(6.6, .6, 0), [3, 1.2, 2.3]], [at(2.8, .3, 2.3), [2.5, 1.5, 1]]] as const)
    .map(([center, radii]) => {
      const axes = [fingers, palm, radial];
      const norm = Math.sqrt(axes.reduce((sum, u, i) => sum + (radii[i] * dot(n, u)) ** 2, 0));
      const point = axes.reduce((sum, u, i) => add(sum, scale(u, radii[i] ** 2 * dot(n, u) / norm)), center);
      return { point, reach: dot(point, n) };
    });
  const most = Math.max(...parts.map(({ reach }) => reach));
  const weights = parts.map(({ reach }) => Math.exp((reach - most) / .3));
  const total = weights.reduce((sum, w) => sum + w, 0);
  const blend = parts.reduce((sum, { point }, i) => add(sum, scale(point, weights[i] / total)), [0, 0, 0] as Vec);
  return add(blend, scale(n, most - dot(blend, n)));
}

/** The wrist that lays the palm face on `contact`, palm against the surface whose outward normal is `normal`, `gap` cm off it. */
export function wristForPalm(contact: Vec, normal: Vec, fingers: Vec, gap = .2): { wrist: Vec; aim: HandAim } {
  const n = unit(normal);
  const f = unit(across(fingers, n));
  return { wrist: add(contact, add(scale(n, gap + 1.8), scale(f, -2.8))), aim: { fingers: f, palm: scale(n, -1) } };
}

/** An arm hanging relaxed beside the thigh, as in the standing forward fold's start. */
export function hangingArm(shoulder: Vec, side: Side, out = 0): Limb {
  return linked(shoulder, [side * (.1 + out), -1, 0], [side * (.17 + out), -1, .06], lengths.upper, lengths.fore);
}

/** Blends two limbs that share their first point by direction, so the segment lengths stay fixed. */
export function blendLimb(a: Limb, b: Limb, t: number, start: Vec = a[0]): Limb {
  return linked(start, slerp(sub(a[1], a[0]), sub(b[1], b[0]), t), slerp(sub(a[2], a[1]), sub(b[2], b[1]), t),
    Math.hypot(...sub(a[1], a[0])), Math.hypot(...sub(a[2], a[1])));
}

// Body-segment mass fractions and centre positions (Dempster, after Winter): head and neck,
// trunk, upper arm, forearm and hand, thigh, shank and foot.
const mass = { head: .081, trunk: .497, upper: .028, fore: .022, thigh: .1, shank: .061 };

/** Whole-body centre of mass of a pose (cm). */
export function centreOfMass(pose: Pose): Vec {
  const chest = pose.spine.at(-1)!;
  const head = along(chest, sub(pose.crown, chest), 16);
  const trunk = scale(pose.spine.reduce((sum, point) => add(sum, point), [0, 0, 0] as Vec), 1 / pose.spine.length);
  let total: Vec = add(scale(head, mass.head), scale(trunk, mass.trunk));
  const at = (a: Vec, b: Vec, t: number) => add(a, scale(sub(b, a), t));
  for (const { arm, leg } of pose.halves) {
    total = add(total, scale(at(arm[0], arm[1], .436), mass.upper));
    total = add(total, scale(at(arm[1], arm[2], .68), mass.fore));
    total = add(total, scale(at(leg[0], leg[1], .433), mass.thigh));
    total = add(total, scale(at(leg[1], leg[2], .606), mass.shank));
  }
  return total;
}

/** Interior bend at a joint in degrees: 0 for a straight limb. */
export function bendAngle([a, b, c]: readonly [Vec, Vec, Vec]) {
  const u = unit(sub(a, b));
  const v = unit(sub(c, b));
  return 180 - Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * 180 / Math.PI;
}

type Quaternion = [number, number, number, number];

function aimQuaternion({ fingers, palm }: HandAim): Quaternion {
  const x = unit(fingers);
  const y = unit(across(palm, x));
  const z = cross(x, y);
  // Rotation matrix with columns x, y, z to a unit quaternion (w, x, y, z).
  const [m00, m11, m22] = [x[0], y[1], z[2]];
  const trace = m00 + m11 + m22;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    return [s / 4, (y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s];
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return [(y[2] - z[1]) / s, s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s];
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return [(z[0] - x[2]) / s, (y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s];
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return [(x[1] - y[0]) / s, (z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4];
}

function rotateByQuaternion([w, x, y, z]: Quaternion, v: Vec): Vec {
  const u: Vec = [x, y, z];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, w)), cross(u, t));
}

/** Turns one hand aim into another along the shortest rotation, keeping the fingers and palm at right angles. */
export function slerpAim(a: HandAim, b: HandAim, t: number): HandAim {
  const qa = aimQuaternion(a);
  let qb = aimQuaternion(b);
  let cos = qa.reduce((sum, value, i) => sum + value * qb[i], 0);
  if (cos < 0) { qb = qb.map((value) => -value) as Quaternion; cos = -cos; }
  const angle = Math.acos(Math.min(1, cos));
  const [wa, wb] = angle < 1e-6 ? [1 - t, t] : [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  const q = qa.map((value, i) => value * wa + qb[i] * wb) as Quaternion;
  const length = Math.hypot(...q);
  const n = q.map((value) => value / length) as Quaternion;
  return { fingers: rotateByQuaternion(n, [1, 0, 0]), palm: rotateByQuaternion(n, [0, 1, 0]) };
}

/** Which stage of a chain `t` (0..1) falls in, and how far through it, with optional relative stage lengths. */
function stageOf(count: number, t: number, weights?: readonly number[]) {
  const w = weights ?? Array.from({ length: count - 1 }, () => 1);
  const total = w.reduce((sum, value) => sum + value, 0);
  let at = Math.min(1, Math.max(0, t)) * total;
  for (let stage = 0; stage < w.length; stage++) {
    if (at <= w[stage] || stage === w.length - 1) return { stage, local: Math.min(1, at / w[stage]) };
    at -= w[stage];
  }
  return { stage: 0, local: 0 };
}

/** Moves along a chain of limbs (sharing their first point) as `t` runs from 0 to 1. */
export function limbPath(limbs: readonly Limb[], t: number, weights?: readonly number[]): Limb {
  const { stage, local } = stageOf(limbs.length, t, weights);
  return blendLimb(limbs[stage], limbs[stage + 1], local, limbs[0][0]);
}

/** Turns along a chain of hand aims as `t` runs from 0 to 1. */
export function aimPath(aims: readonly HandAim[], t: number, weights?: readonly number[]): HandAim {
  const { stage, local } = stageOf(aims.length, t, weights);
  return slerpAim(aims[stage], aims[stage + 1], local);
}
