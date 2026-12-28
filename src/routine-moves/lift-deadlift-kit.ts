// Shared geometry for the deadlift tab: a hand closed around a bar, a leaning trunk, the cable
// tower and the pull-up frame. Centimetres, y up, the figure faces +z, `halves[0]` (side -1) is its right.
import { add, along, forward, lengths, midpoint, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { GymPiece, HandAim, HandShape, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { centreOfMass, cross, dot, frame, rotate } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';

export const deg = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A hand closed around a bar about 3 cm thick, and where that bar lies: along the fingers and toward the palm from the wrist. */
export const fist: HandShape = { knuckles: 1.35, fingers: 1.5, thumbIn: .7 };
const barInHand = { fingers: 8.2, palm: 3.2 };

/** Shoulder to wrist with the elbow all but straight. */
export const straightArm = 54.7;

export interface Grip { arm: Limb; aim: HandAim }

/**
 * An arm whose closed hand holds the bar at `point`. The bar runs along `axis`; `turn` picks the side of
 * the palm: for a bar along +x, -1 is overhand and +1 underhand. The hand follows the forearm as far as the bar allows.
 */
export function gripBar(shoulder: Vec, point: Vec, axis: Vec, turn: number, elbow: Vec): Grip {
  const bar = unit(axis);
  let arm: Limb = [shoulder, shoulder, point];
  let fingers = unit(sub(point, shoulder)), palm = fingers;
  for (let i = 0; i < 14; i++) {
    const fore = i ? sub(arm[2], arm[1]) : sub(point, shoulder);
    fingers = unit(sub(fore, scale(bar, dot(fore, bar))));
    palm = scale(cross(fingers, bar), turn);
    const wrist = sub(point, add(scale(fingers, barInHand.fingers), scale(palm, barInHand.palm)));
    arm = reach(shoulder, wrist, elbow, lengths.upper, lengths.fore);
  }
  return { arm, aim: { fingers, palm } };
}

/** The largest `x` in [low, high] at which `fits` still holds, for a condition that fails above it. */
export function last(low: number, high: number, fits: (x: number) => boolean) {
  for (let i = 0; i < 26; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle; else high = middle;
  }
  return low;
}

/** Distance from the shoulder that a hand on the bar at `point` needs. */
export function armNeeded(shoulder: Vec, point: Vec, axis: Vec, turn: number) {
  let wrist = point;
  const bar = unit(axis);
  for (let i = 0; i < 14; i++) {
    const fore = sub(wrist, shoulder);
    const fingers = unit(sub(fore, scale(bar, dot(fore, bar))));
    wrist = sub(point, add(scale(fingers, barInHand.fingers), scale(cross(fingers, bar), turn * barInHand.palm)));
  }
  return Math.hypot(...sub(wrist, shoulder));
}

export interface Trunk { spine: Vec[]; chest: Vec; frame: Frame }

/** A flat back from the hip centre, leaning forward `lean` radians (negative leans back). */
export function flatBack(hip: Vec, lean: number): Trunk {
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const chest = along(hip, axis, lengths.trunk);
  return { spine: [hip, midpoint(hip, chest), chest], chest, frame: frame(axis, forward) };
}

/** The same back placed by its chest point. */
export const flatBackFrom = (chest: Vec, lean: number) => flatBack(sub(chest, scale([0, Math.cos(lean), Math.sin(lean)], lengths.trunk)), lean);

/** The head on a trunk, tipped back `lift` radians. */
export const headOn = (f: Frame, lift: number) => rotate(f.up, f.lat, -lift);

/** The pose moved forward or back until its centre of mass is at `z`: a hanging body settles under its bar. */
export function settleAt(z: number, make: (shift: number) => Pose): Pose {
  let shift = 0, pose = make(shift);
  for (let i = 0; i < 8; i++) {
    shift += z - centreOfMass(pose)[2];
    pose = make(shift);
  }
  return pose;
}

const box = (name: string, center: Vec, size: Vec, tone: GymPiece['tone'] = 'frame', role: GymPiece['role'] = 'solid'): GymPiece =>
  ({ name, shape: 'box', center, size, tone, role });
export const rod = (name: string, from: Vec, to: Vec, radius: number, tone: GymPiece['tone'] = 'frame', role: GymPiece['role'] = 'solid'): GymPiece =>
  ({ name, shape: 'rod', from, to, radius, tone, role });

/**
 * A cable tower standing in front of the figure: two guide posts at depth `z`, a weight stack between them whose top
 * plates rise with the pull, a beam to the pulley at `pulley` and the cable from there to `end`. `rest` is the cable length at rest.
 */
export function cableTower(z: number, pulley: Vec, end: Vec, rest: number): GymPiece[] {
  const [, top, front] = pulley;
  const beam = top + 7;
  const raised = Math.max(0, Math.hypot(...sub(end, pulley)) - rest);
  return [
    box('tower base', [0, 2, z], [62, 4, 44]),
    ...([-1, 1] as const).map((side) => box('tower post', [side * 22, beam / 2, z], [6, beam, 7])),
    box('tower beam', [0, beam + 3, z], [50, 6, 9]),
    box('pulley arm', [0, beam + 3, (front - 5 + z - 4.5) / 2], [9, 6, z + .5 - front]),
    box('weight stack', [0, 25, z], [32, 40, 16], 'iron'),
    box('lifted weights', [0, 56 + raised, z], [32, 18, 16], 'iron'),
    rod('stack cable', [0, 65 + raised, z], [0, beam, z], .6, 'cable', 'drawn'),
    { name: 'pulley', shape: 'disc', center: pulley, axis: [1, 0, 0], radius: 5, thickness: 3, tone: 'steel', role: 'solid' },
    rod('cable', pulley, end, .6, 'cable', 'drawn'),
  ];
}

export const highBar = { y: 220, halfWidth: 62 };

/** A fixed bar across two posts on long feet. */
export function pullUpFrame(): GymPiece[] {
  const { y, halfWidth } = highBar;
  return [
    rod('pull-up bar', [-halfWidth, y, 0], [halfWidth, y, 0], 1.5, 'steel', 'hang'),
    ...([-1, 1] as const).flatMap((side) => [
      box('frame post', [side * (halfWidth + 3), (y + 4) / 2, 0], [6, y + 4, 6]),
      box('frame foot', [side * (halfWidth + 3), 2.5, 0], [8, 5, 90]),
    ]),
  ];
}

/** The seat, pads and other boxes of a machine. */
export const slab = box;

export const both = <T>(make: (side: Side) => T): [T, T] => [make(-1), make(1)];
