// Helpers for the mat moves (mat-*.ts). Centimetres, y up. See registry.ts.
import { add, along, lengths, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { HandAim, Limb, Vec } from '../exercises/rig.ts';
import { span } from './common.ts';

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec) => Math.hypot(...a);
export const radians = (degrees: number) => degrees * Math.PI / 180;
/** The part of `v` perpendicular to the unit vector `axis`. */
export const across = (v: Vec, axis: Vec): Vec => sub(v, scale(axis, dot(v, axis)));

/** Rotates `v` about the unit vector `axis` by `angle` radians (right-handed). */
export function rotate(v: Vec, axis: Vec, angle: number): Vec {
  const k = unit(axis);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}

/**
 * Piecewise eased keyframes: `frames` lists [progress, values]; between neighbouring frames the
 * values ease with smoothstep, so every key is a short pause and holds are repeated values.
 */
export function keyframes(p: number, frames: readonly (readonly [number, readonly number[]])[]): number[] {
  if (p <= frames[0][0]) return [...frames[0][1]];
  for (let k = 1; k < frames.length; k++) {
    const [t1, b] = frames[k];
    if (p <= t1) {
      const [t0, a] = frames[k - 1];
      const w = span(p, t0, t1);
      return a.map((value, i) => value + (b[i] - value) * w);
    }
  }
  return [...frames.at(-1)![1]];
}

/** Two copies of a one-sided loop: `local` runs 0..1 in each half; `side` is the working half's sign. */
export function bothSides(p: number) {
  const second = p >= .5;
  return { first: !second, local: second ? (p - .5) * 2 : p * 2 };
}

// Limb surfaces as the instructor lofts them (src/three/instructor.ts, catalogueThigh and lowerLeg):
// [fraction along the bone, half-width, half-depth] in metres, with the loft's own section axes.
const thighProfile = [[.11, .073, .078], [.42, .072, .080], [.70, .060, .065], [.92, .052, .053], [.995, .052, .053]] as const;
const shinProfile = [[.09, .051, .052], [.26, .057, .062], [.47, .048, .054], [.78, .032, .036], [.96, .032, .031]] as const;

function sectionAt(profile: readonly (readonly [number, number, number])[], fraction: number) {
  if (fraction <= profile[0][0]) return profile[0];
  for (let k = 1; k < profile.length; k++) {
    if (fraction <= profile[k][0]) {
      const [a, b] = [profile[k - 1], profile[k]];
      const t = (fraction - a[0]) / (b[0] - a[0]);
      return [fraction, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] as const;
    }
  }
  return profile.at(-1)!;
}

/**
 * The surface point of a lofted thigh or shin at `fraction` of the bone, in the direction `toward`
 * (taken perpendicular to the bone), pushed out by `gap` cm.
 */
export function limbSurface(from: Vec, to: Vec, part: 'thigh' | 'shin', fraction: number, toward: Vec, gap = 0): Vec {
  const delta = sub(to, from);
  const axis = unit(delta);
  const reference: Vec = Math.abs(axis[2]) > .96 ? [1, 0, 0] : [0, 0, 1];
  const top = unit(cross(reference, delta));
  const side = unit(cross(delta, top));
  const d = unit(across(toward, axis));
  const [, width, depth] = sectionAt(part === 'thigh' ? thighProfile : shinProfile, fraction);
  const radius = 100 / Math.hypot(dot(d, side) / width, dot(d, top) / depth);
  return add(add(from, scale(delta, fraction)), scale(d, radius + gap));
}

// Hand geometry (src/three/instructor.ts): the middle of the palm's surface lies 2.8 cm along the
// fingers and 1.8 cm toward the palm from the wrist joint.
export const palmReach = 2.8;
export const palmDrop = 1.8;

/** The palm-surface centre of a hand with this wrist and aim. */
export function palmCentre(wrist: Vec, aim: HandAim): Vec {
  const fingers = unit(across(aim.fingers, unit(aim.palm)));
  return add(add(wrist, scale(fingers, palmReach)), scale(unit(aim.palm), palmDrop));
}

/**
 * An arm whose palm lies on `contact`, facing `palm` (the direction from the hand into the surface).
 * The fingers follow the forearm, turned toward `fingersToward` by `fingersTurn` (0..1).
 */
export function handOn(shoulder: Vec, contact: Vec, palm: Vec, bend: Vec, fingersToward?: Vec, fingersTurn = 0): { arm: Limb; aim: HandAim } {
  const n = unit(palm);
  let fingers = unit(across(sub(contact, shoulder), n));
  let arm: Limb = [shoulder, shoulder, shoulder];
  for (let k = 0; k < 8; k++) {
    const wrist = sub(sub(contact, scale(fingers, palmReach)), scale(n, palmDrop));
    arm = reach(shoulder, wrist, bend, lengths.upper, lengths.fore);
    let next = unit(across(sub(arm[2], arm[1]), n));
    if (fingersToward) next = unit(add(scale(next, 1 - fingersTurn), scale(unit(across(fingersToward, n)), fingersTurn)));
    fingers = next;
  }
  return { arm, aim: { fingers, palm: n } };
}

/** A straight-ish arm with its wrist at `wrist` and the hand flat on the mat, fingers toward `fingers`. */
export function floorHand(shoulder: Vec, wrist: Vec, bend: Vec, fingers: Vec): { arm: Limb; aim: HandAim } {
  return { arm: reach(shoulder, wrist, bend, lengths.upper, lengths.fore), aim: { fingers: unit([fingers[0], 0, fingers[2]]), palm: [0, -1, 0] } };
}

/** Thigh and shin from the hip, given unit directions. */
export function legFrom(hip: Vec, thigh: Vec, shin: Vec): Limb {
  const knee = along(hip, thigh, lengths.thigh);
  return [hip, knee, along(knee, shin, lengths.shin)];
}

/** Spherical interpolation of two directions. */
export function turn(a: Vec, b: Vec, t: number): Vec {
  const [u, v] = [unit(a), unit(b)];
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
  if (angle < 1e-6) return u;
  const axis = cross(u, v);
  if (length(axis) < 1e-9) return u;
  return rotate(u, axis, angle * t);
}
