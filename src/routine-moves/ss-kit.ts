// Helpers for the standing stretches and lunges (standing-stretches.ts and the ss-*.ts files).
// Centimetres, y up, the standing figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, lengths, linked, scale, sub, unit } from '../exercises/rig.ts';
import type { HandAim, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { handSize } from '../three/hand.ts';
import { slerp } from './common.ts';

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const radians = (degrees: number) => degrees * Math.PI / 180;

/** Eased 0..1 progress with a steady middle: it speeds up and slows down at the ends only, so long travels peak lower. */
export function cruise(t: number) {
  const ramp = .22;
  const x = Math.min(1, Math.max(0, t));
  const half = x > .5 ? 1 - x : x;
  const area = half < ramp ? half ** 3 / ramp ** 2 - half ** 4 / (2 * ramp ** 3) : half - ramp / 2;
  return (x > .5 ? 1 - ramp - area : area) / (1 - ramp);
}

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

/** The wrist that lays the palm on `contact`, palm against the surface whose outward normal is `normal`, `gap` cm off it, `reach` cm along the hand. */
export function wristForPalm(contact: Vec, normal: Vec, fingers: Vec, gap = .2, reach: number = handSize.palmCentre): { wrist: Vec; aim: HandAim } {
  const n = unit(normal);
  const f = unit(across(fingers, n));
  return { wrist: add(contact, add(scale(n, gap + handSize.palmFace), scale(f, -reach))), aim: { fingers: f, palm: scale(n, -1) } };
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

// Body-segment mass fractions and centre positions (after Winter): pelvis, abdomen and chest along the
// spine, head and neck, upper arm, forearm, hand, thigh, shank and foot.
const mass = { pelvis: .142, abdomen: .139, chest: .216, head: .081, upper: .028, fore: .016, hand: .006, thigh: .1, shank: .0465, foot: .0145 };

/** Whole-body centre of mass of a pose (cm). */
export function centreOfMass(pose: Pose): Vec {
  const chest = pose.spine.at(-1)!;
  const at = (a: Vec, b: Vec, t: number) => add(a, scale(sub(b, a), t));
  const spine = (fraction: number) => {
    const index = fraction * (pose.spine.length - 1);
    const i = Math.min(pose.spine.length - 2, Math.floor(index));
    return at(pose.spine[i], pose.spine[i + 1], index - i);
  };
  const parts: [Vec, number][] = [[spine(.04), mass.pelvis], [spine(.38), mass.abdomen], [spine(.8), mass.chest], [at(chest, pose.crown, .62), mass.head]];
  for (const { arm, leg, foot } of pose.halves) {
    parts.push([at(arm[0], arm[1], .436), mass.upper], [at(arm[1], arm[2], .43), mass.fore], [at(arm[1], arm[2], 1.2), mass.hand],
      [at(leg[0], leg[1], .433), mass.thigh], [at(leg[1], leg[2], .433), mass.shank], [at(leg[2], foot, .4), mass.foot]);
  }
  return parts.reduce((sum, [point, share]) => add(sum, scale(point, share)), [0, 0, 0] as Vec);
}

/** Moves the pelvis (x and z) until the centre of mass lies over `target` (x, z). */
export function balance(make: (shift: Vec) => Pose, target: readonly [number, number], free: readonly [boolean, boolean] = [true, true], from: Vec = [0, 0, 0]) {
  let shift = from;
  let pose = make(shift);
  for (let i = 0; i < 8; i++) {
    const com = centreOfMass(pose);
    // About 85% of the body mass moves with the pelvis.
    shift = add(shift, [free[0] ? (target[0] - com[0]) / .85 : 0, 0, free[1] ? (target[1] - com[2]) / .85 : 0]);
    pose = make(shift);
  }
  return { pose, shift };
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
