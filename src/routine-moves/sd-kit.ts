// Shared geometry for the standing dynamic moves (standing-dynamic.ts): a trunk frame, a pose
// assembler, hands on the hips and an approximate centre of mass. Centimetres, y up, facing +z.
import { add, along, lengths, linked, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, HandShape, HeldProp, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { stance } from './common.ts';

export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** An orthonormal trunk frame: `up` along the spine, `fwd` out of the chest, `lat` toward +x (the figure's left). */
export interface Frame { up: Vec; fwd: Vec; lat: Vec }

/** A frame from an up direction and an approximate forward direction. */
export function frame(upward: Vec, ahead: Vec): Frame {
  const up = unit(upward);
  const lat = unit(cross(up, ahead));
  return { up, fwd: cross(lat, up), lat };
}

/** A point at `[x, y, z]` in a frame's (lat, up, fwd) coordinates from `origin`. */
export function at(origin: Vec, f: Frame, [x, y, z]: Vec): Vec {
  return add(origin, add(scale(f.lat, x), add(scale(f.up, y), scale(f.fwd, z))));
}

/** Rotates `v` about the unit axis `axis` by `angle` radians. */
export function rotate(v: Vec, axis: Vec, angle: number): Vec {
  const k = unit(axis);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, d * (1 - c)));
}

/** `v` with its component along `axis` removed, normalized. */
export function across(v: Vec, axis: Vec): Vec {
  const a = unit(axis);
  const d = v[0] * a[0] + v[1] * a[1] + v[2] * a[2];
  return unit(sub(v, scale(a, d)));
}

export interface Figure {
  spine: readonly Vec[];
  /** Trunk frame at the chest; shoulders sit `shoulderHalfWidth` either side along its `lat`. */
  chest: Frame;
  /** Direction from the chest to the crown, and the face direction. */
  head: Vec;
  face?: Vec;
  arms: (side: Side, shoulder: Vec) => Limb;
  legs: (side: Side) => { leg: Limb; foot: Vec };
  hands: [HandMode, HandMode];
  feet: [FootMode, FootMode];
  handAims?: (side: Side, arm: Limb) => HandAim | undefined;
  handShapes?: (aim: HandAim | undefined, side: Side) => HandShape | undefined;
  footAims?: [Vec | undefined, Vec | undefined];
  held?: HeldProp;
}

/** Assembles a Pose; `halves[0]` is side -1 (the figure's right). */
export function assemble(figure: Figure): Pose {
  const chestPoint = figure.spine.at(-1)!;
  const halves = ([-1, 1] as const).map((side) => {
    const shoulder = at(chestPoint, figure.chest, [side * stance.shoulderHalfWidth, 0, 0]);
    const arm = figure.arms(side, shoulder);
    return { arm, ...figure.legs(side) };
  }) as Pose['halves'];
  const head = unit(figure.head);
  const face = figure.face ?? across(figure.chest.fwd, head);
  const pose: Pose = {
    halves, spine: figure.spine, crown: along(chestPoint, head, 21), face, effort: chestPoint,
    contacts: halves.filter((_, i) => figure.feet[i] === 'flat').map(({ leg }) => leg[2]),
    hands: figure.hands, feet: figure.feet,
  };
  if (figure.handAims) {
    const aims = halves.map(({ arm }, i) => figure.handAims!(i === 0 ? -1 : 1, arm));
    if (aims.some(Boolean)) pose.handAims = aims as Pose['handAims'];
  }
  if (figure.handShapes) pose.handShapes = [figure.handShapes(pose.handAims?.[0], -1), figure.handShapes(pose.handAims?.[1], 1)];
  if (figure.footAims) pose.footAims = figure.footAims;
  if (figure.held) pose.held = figure.held;
  return pose;
}

/** An arm from the direction of the upper arm, the direction (across it) in which the elbow folds, and the elbow's bend in radians. */
export function foldedArm(shoulder: Vec, upper: Vec, fold: Vec, bend: number): Limb {
  const line = unit(upper), toward = across(fold, line);
  return linked(shoulder, line, add(scale(line, Math.cos(bend)), scale(toward, Math.sin(bend))), lengths.upper, lengths.fore);
}

/** A leg from its hip joint to a planted ankle, the knee bending toward the toes. */
export function plantedLeg(hipJoint: Vec, ankle: Vec, toe: Vec, knee: Vec = [0, 0, 0]): Limb {
  const heading = unit([toe[0] - ankle[0], 0, toe[2] - ankle[2]]);
  return reach(hipJoint, ankle, add(heading, knee), lengths.thigh, lengths.shin);
}

/** A planted foot at `(x, z)` whose toes turn `toeOut` radians away from the midline. */
export function foot(side: Side, x: number, toeOut: number, z = 0): { ankle: Vec; toe: Vec } {
  const ankle: Vec = [side * x, stance.ankleHeight, z];
  return { ankle, toe: along(ankle, [side * Math.sin(toeOut), -.17, Math.cos(toeOut)], stance.footLength) };
}

/** Fingers of a hand on the hip: pointing forward they bend round the front of the pelvis, pointing down they lie flat on its side. */
export function hipHand({ fingers }: HandAim, f: Frame): HandShape {
  const round = Math.min(1, Math.max(0, (dot(fingers, f.fwd) - .74) / .25));
  return { knuckles: .5 * round, fingers: .45 * round, thumbOut: .5 };
}

/**
 * Hands on the hips: the wrist rests just above the side of the pelvis with the fingers forward
 * and down and the palm on the hip; the elbow points out and back. `pelvis` is the hip centre.
 */
export function handOnHip(side: Side, shoulder: Vec, pelvis: Vec, f: Frame): { arm: Limb; aim: HandAim } {
  const wrist = at(pelvis, f, [side * 17.6, 17, -2.5]);
  const arm = reach(shoulder, wrist, at([0, 0, 0], f, [side, 0, -.55]), lengths.upper, lengths.fore);
  const rest = unit(at([0, 0, 0], f, [-side * .2, -.3, 1]));
  const palm = across(at([0, 0, 0], f, [-side, 0, 0]), rest);
  // The hand turns on the hip with the forearm once the wrist would bend sideways past 20 degrees.
  const fore = across(sub(arm[2], arm[1]), palm);
  const bend = Math.atan2(dot(cross(fore, rest), palm), dot(fore, rest));
  const most = 20 * Math.PI / 180;
  const fingers = rotate(fore, palm, Math.min(most, Math.max(-most, bend)));
  return { arm, aim: { fingers, palm } };
}

// Approximate segment masses (fractions of body mass, after Winter) and centre positions.
const mass = { head: .081, trunk: .497, upper: .028, fore: .022, thigh: .1, shank: .0465, foot: .0145 };

/** Whole-body centre of mass of a pose; a held prop adds `propMass` (fraction of body mass) at its centre. */
export function centreOfMass(pose: Pose, propMass = 0): Vec {
  const parts: [Vec, number][] = [];
  const chest = pose.spine.at(-1)!;
  parts.push([along(chest, sub(pose.crown, chest), 16), mass.head]);
  parts.push([scale(add(pose.spine[0], chest), .5), mass.trunk]);
  for (const { arm, leg, foot: toe } of pose.halves) {
    const lerp = (a: Vec, b: Vec, t: number) => add(a, scale(sub(b, a), t));
    parts.push([lerp(arm[0], arm[1], .436), mass.upper], [lerp(arm[1], arm[2], .68), mass.fore],
      [lerp(leg[0], leg[1], .433), mass.thigh], [lerp(leg[1], leg[2], .433), mass.shank],
      [lerp(leg[2], toe, .45), mass.foot]);
  }
  if (pose.held) parts.push([pose.held.center, propMass]);
  const total = parts.reduce((sum, [, m]) => sum + m, 0);
  return scale(parts.reduce((sum, [p, m]) => add(sum, scale(p, m)), [0, 0, 0] as Vec), 1 / total);
}

/** Heel and toe corners of a planted foot's sole, projected on the floor as [x, z]. */
export function soleCorners(ankle: Vec, toe: Vec): [number, number][] {
  const heading = unit([toe[0] - ankle[0], 0, toe[2] - ankle[2]]);
  const side: Vec = [heading[2], 0, -heading[0]];
  const corners: [number, number][] = [];
  for (const along of [-5.5, 16]) for (const out of [-4.3, 4.3]) {
    corners.push([ankle[0] + heading[0] * along + side[0] * out, ankle[2] + heading[2] * along + side[2] * out]);
  }
  return corners;
}

/** Signed distance (cm, positive inside) from a floor point to the convex hull of `points`. */
export function insideHull(point: [number, number], points: [number, number][]): number {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const hull: [number, number][] = [];
    for (const p of list) {
      while (hull.length >= 2 && turn(hull.at(-2)!, hull.at(-1)!, p) <= 0) hull.pop();
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  let inside = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const [a, b] = [hull[i], hull[(i + 1) % hull.length]];
    const edge = Math.hypot(b[0] - a[0], b[1] - a[1]);
    inside = Math.min(inside, turn(a, b, point) / edge);
  }
  return inside;
}
