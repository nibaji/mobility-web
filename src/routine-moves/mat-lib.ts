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

// Hand geometry (src/three/hand.ts): the middle of the palm's surface lies 4.8 cm along the
// fingers and 1.8 cm toward the palm from the wrist joint (`handSize` there).
export const palmReach = 4.8;
export const palmDrop = 1.8;

/** The lowest elbow joint that keeps the arm's skin on, not in, the mat. */
const elbowRest = 2.9;
/** Within this height (cm) of resting, the elbow settles onto the mat or leaves it gradually. */
const elbowEase = 1;

/** The straightest reach (cm) of an arm, and the distance over which it slows down toward it. */
const armReach = 54.9, reachEase = 3;

/**
 * As `reach` for an arm, but an elbow that would sink into the mat slides out along it instead, and
 * the arm eases toward full stretch: the elbow of an arm that runs out of length would snap straight.
 */
export function armTo(shoulder: Vec, target: Vec, bend: Vec): Limb {
  const delta = sub(target, shoulder), distance = length(delta);
  const over = distance - armReach;
  const eased = over <= -reachEase ? distance : over >= reachEase ? armReach : distance - (over + reachEase) ** 2 / (4 * reachEase);
  const wrist = add(shoulder, scale(delta, eased / distance));
  const arm = reach(shoulder, wrist, bend, lengths.upper, lengths.fore);
  const above = arm[1][1] - elbowRest;
  if (above >= elbowEase) return arm;
  const height = elbowRest + (above > -elbowEase ? (above + elbowEase) ** 2 / (4 * elbowEase) : 0);
  const axis = unit(sub(arm[2], arm[0]));
  const middle = add(arm[0], scale(axis, dot(sub(arm[1], arm[0]), axis)));
  const bow = sub(arm[1], middle), size = length(bow);
  const rising = unit(across([0, 1, 0], axis)), level = cross(axis, rising);
  const lift = Math.min(1, (height - middle[1]) / (size * rising[1]));
  const aside = Math.sign(dot(bow, level)) * Math.sqrt(1 - lift * lift);
  return [arm[0], add(middle, scale(add(scale(rising, lift), scale(level, aside)), size)), arm[2]];
}

/**
 * An arm whose palm lies on `contact`, facing `palm` (the direction from the hand into the surface).
 * The fingers follow the forearm, turned toward `fingersToward` by `fingersTurn` (0..1). A move that
 * starts from this hand starts from its `contact`: the palm of an arm near full stretch lies short of it.
 */
export function handOn(shoulder: Vec, contact: Vec, palm: Vec, bend: Vec, fingersToward?: Vec, fingersTurn = 0): { arm: Limb; aim: HandAim; contact: Vec } {
  const n = unit(palm);
  let fingers = unit(across(sub(contact, shoulder), n));
  let arm: Limb = [shoulder, shoulder, shoulder];
  for (let k = 0; k < 8; k++) {
    const wrist = sub(sub(contact, scale(fingers, palmReach)), scale(n, palmDrop));
    arm = armTo(shoulder, wrist, bend);
    let next = unit(across(sub(arm[2], arm[1]), n));
    if (fingersToward) next = unit(add(scale(next, 1 - fingersTurn), scale(unit(across(fingersToward, n)), fingersTurn)));
    fingers = next;
  }
  return { arm, aim: { fingers, palm: n }, contact };
}

/**
 * The finger curl (HandShape in rig.ts) that lays the fingers round a limb of radius `radius` cm when
 * the palm's centre rests on it, `gap` cm off its surface, with the fingers square to the bone.
 */
export function gripShape(radius: number, gap = 0): { knuckles: number; fingers: number } {
  const [knuckle, middleJoint] = [9 - palmReach, 4.4]; // From the palm's centre, then along the finger.
  const thickness = 1.2; // The finger's centreline over the palm's surface.
  const line = radius + thickness + .1;
  /** The turn below the palm's line that makes a finger segment starting at (x, y) touch the limb. */
  const touch = (x: number, y: number) => Math.atan2(x, y) + Math.acos(Math.min(1, line / Math.hypot(x, y)));
  const [x, y] = [knuckle, radius + gap + thickness];
  const first = touch(x, y);
  const second = touch(x + middleJoint * Math.cos(first), y - middleJoint * Math.sin(first));
  return { knuckles: Math.min(1.5, first), fingers: Math.min(1.7, Math.max(0, second - first)) };
}

/** The mean radius (cm) of a drawn thigh or shin at `fraction` of the bone. */
export function limbRadius(part: 'thigh' | 'shin', fraction: number) {
  const [, width, depth] = sectionAt(part === 'thigh' ? thighProfile : shinProfile, fraction);
  return 50 * (width + depth);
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

/**
 * The ankle-to-toe direction of a foot that follows its shin: straight ahead of a bent knee (the
 * way the kneecap faces), pointed `point` degrees and turned toward `outward` by `turnOut` degrees.
 * Any other heading would twist the shin under the knee. Needs a knee bent well away from straight.
 */
export function footAhead(leg: Limb, point: number, outward: Vec = [0, 0, 0], turnOut = 0): Vec {
  const axis = unit(sub(leg[2], leg[1]));
  const front = unit(across(sub(leg[1], leg[0]), axis));
  const aside = across(across(outward, axis), front);
  const heading = turnOut ? add(scale(front, Math.cos(radians(turnOut))), scale(unit(aside), Math.sin(radians(turnOut)))) : front;
  return add(scale(heading, Math.cos(radians(point))), scale(axis, Math.sin(radians(point))));
}

/** Equal chords along a circular arc of total `lengths.trunk`, from `start` in direction `from`, curving toward `toward` through `bend` radians. */
export function arcSpine(start: Vec, from: Vec, toward: Vec, bend: number, segments = 8): Vec[] {
  const axis = unit(cross(from, toward));
  const chord = lengths.trunk / segments;
  const points: Vec[] = [start];
  for (let k = 0; k < segments; k++) {
    const direction = Math.abs(bend) < 1e-9 ? unit(from) : rotate(unit(from), axis, bend * (k + .5) / segments);
    points.push(along(points[k], direction, chord));
  }
  return points;
}
