export type Vec = readonly [number, number, number];
export type Side = -1 | 1;
export const sides = [-1, 1] as const;

export const add = (a: Vec, b: Vec): Vec => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const scale = (a: Vec, s: number): Vec => [a[0]*s, a[1]*s, a[2]*s];
const dot = (a: Vec, b: Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const distance = (a: Vec, b: Vec) => Math.hypot(...sub(a,b));
export const midpoint = (a: Vec, b: Vec): Vec => scale(add(a,b), .5);
export const unit = (a: Vec) => scale(a, 1/(Math.hypot(...a) || 1));
export const along = (a: Vec, direction: Vec, length: number) => add(a, scale(unit(direction), length));
export const mix = (a: Vec, b: Vec, t: number) => alongLinear(a, sub(b,a), t);
export const alongLinear = (a: Vec, direction: Vec, t: number) => add(a, scale(direction,t));

// Centimetres. Shoulder-to-wrist length follows adult proportions for a 167 cm
// figure (upper arm about 0.18 and forearm about 0.15 of stature).
export const lengths = { upper: 30, fore: 25, thigh: 43, shin: 41, trunk: 51 };
export const armReach = lengths.upper + lengths.fore;
export type Limb = [Vec, Vec, Vec];
export interface Half {
  arm: Limb;
  leg: Limb;
  foot: Vec;
}
// Optional hints for the generic instructor path (routine moves, scene ids >= 100).
// One entry per half, in `halves` order. See src/routine-moves/registry.ts.
//   hang:  palm toward the thigh (back of the hand outward), fingers along the forearm.
//   floor: palm flat on the floor with the fingers forward; seated on the floor when within 3 cm.
//   wrap:  palm toward the held prop's centre (or toward the body), for gripping a bell or plate.
//   open:  flat hand in line with the forearm, palm turned down as for arms out to the sides.
export type HandMode = 'hang' | 'floor' | 'wrap' | 'open';
//   flat:  sole level, heading toward `foot`; the ankle joint belongs 6 cm above the floor.
//   kneel: top of the foot on the mat in plantar flexion, relaxing toward a right angle as the ankle lifts.
//   free:  foot off the floor, at right angles to the shin and pointed 15 degrees, heading toward `foot`.
//   toes:  ball of the foot down, heel lifted; `foot` is the toe point on the floor.
export type FootMode = 'flat' | 'kneel' | 'free' | 'toes';
// A prop held in the hands. `normal` is the plate's face direction, or the kettlebell's body-to-handle direction.
// `radius` (cm) draws a smaller or larger plate than the default; it stays the same for the whole move.
export interface HeldProp { kind: 'kettlebell' | 'plate'; center: Vec; normal: Vec; radius?: number }
// Optional explicit hand orientation for one half on the generic path: the direction the fingers
// point and the direction the palm faces. It replaces the HandMode orientation (wrist circles,
// palms turned up, hands on the hips); the mode still seats a 'floor' hand.
export interface HandAim { fingers: Vec; palm: Vec }
// Optional shape of one hand, in radians. Everything is 0 for the flat hand the figure has without it.
//   knuckles: the four fingers bend toward the palm at the knuckles (up to about 1.5).
//   fingers:  they bend further at the middle joints (up to about 1.7).
//   thumbOut: the thumb swings away from the index finger in the plane of the palm (up to about 1.2).
//   thumbIn:  the thumb closes over the palm toward the little finger (up to about .9).
// The hand is 18 cm long from the wrist joint. `fingertipAt`, `thumbTipAt` and `handSize` in
// src/three/hand.ts give the resulting tip positions and the distances to the palm and knuckles.
export interface HandShape { knuckles?: number; fingers?: number; thumbOut?: number; thumbIn?: number }
// Gym equipment (see src/three/gym.ts). `role` tells the checker how the body may touch a piece:
//   support: carries the body on its top (a bench, seat or pad; only an unpitched box carries weight).
//   grip:    held in the hands; the trunk and thighs may rest against it.
//   hang:    a fixed bar the body's weight goes through (pull-up and dip bars).
//   solid:   nothing may pass into it.
//   drawn:   scenery such as cables, not checked.
export type GymPiece = { name: string; role: 'support' | 'grip' | 'hang' | 'solid' | 'drawn'; tone: 'steel' | 'iron' | 'pad' | 'frame' | 'cable' } & (
  | { shape: 'box'; center: Vec; size: Vec; pitch?: number }
  | { shape: 'rod'; from: Vec; to: Vec; radius: number }
  | { shape: 'disc'; center: Vec; axis: Vec; radius: number; thickness: number });
export interface Pose {
  gym?: readonly GymPiece[];
  // Weight carried from outside the body, for the balance check.
  loads?: readonly { kg: number; center: Vec }[];
  // Outside forces on the body, such as a band or cable: `newtons` at the point `at`, toward `toward`.
  pulls?: readonly { newtons: number; at: Vec; toward: Vec }[];
  halves: [Half, Half];
  hands?: [HandMode, HandMode];
  feet?: [FootMode, FootMode];
  held?: HeldProp;
  handAims?: [HandAim | undefined, HandAim | undefined];
  handShapes?: [HandShape | undefined, HandShape | undefined];
  // For a 'free' foot: the ankle-to-toe direction, replacing the right angle to the shin (ankle circles).
  // For a 'kneel' foot: the horizontal direction the knees point, replacing the face-and-crown estimate.
  footAims?: [Vec | undefined, Vec | undefined];
  // For a 'free' foot: the direction the sole faces, replacing the shin direction (soles together, a foot on its edge).
  soleAims?: [Vec | undefined, Vec | undefined];
  spine: readonly Vec[];
  // The direction of the pelvis's long axis, from the tail toward the lower back, when it tilts
  // independently of the first spine segment. The lower back bends to join it to the trunk.
  pelvis?: Vec;
  crown: Vec;
  face: Vec;
  contacts: readonly Vec[];
  effort: Vec;
  prop?: 'wall' | 'chair' | 'rail' | 'frontRail';
  wand?: [Vec, Vec];
  blades?: readonly [Vec, Vec];
  floor?: boolean;
}

export function bendJoint(first: Vec, last: Vec, direction: Vec, proximal: number, distal: number) {
  const axis = unit(sub(last,first));
  const d = distance(first,last);
  const projection = (proximal*proximal-distal*distal+d*d)/(2*d);
  const radial = unit(sub(direction,scale(axis,dot(direction,axis))));
  return add(alongLinear(first,axis,projection),scale(radial,Math.sqrt(Math.max(0,proximal*proximal-projection*projection))));
}

export function linked(start: Vec, proximal: Vec, distal: Vec, a: number, b: number): Limb {
  const joint = along(start,proximal,a);
  return [start,joint,along(joint,distal,b)];
}

export function reach(start: Vec, end: Vec, bend: Vec, a: number, b: number): Limb {
  const delta = sub(end,start);
  const limit = Math.min(a+b, Math.max(Math.abs(a-b)+.01, Math.hypot(...delta)));
  const target = along(start,delta,limit);
  return [start,bendJoint(start,target,bend,a,b),target];
}

export function body(make: (side: Side) => Half, spine: readonly Vec[], up: Vec, forward: Vec, contacts: readonly Vec[], effort: Vec): Pose {
  const chest = spine.at(-1)!;
  return { halves: [make(-1),make(1)], spine, crown: along(chest,up,21), face: unit(forward), contacts, effort };
}

export const down: Vec = [0,-1,0];
export const up: Vec = [0,1,0];
export const forward: Vec = [0,0,1];

export function smooth(t: number) {
  return t*t*(3-2*t);
}

export function pulse(t: number) {
  const p = Math.min(1,Math.max(0,t));
  return smooth(1-Math.abs(2*p-1));
}

export function bilateral(t: number) {
  const p = Math.min(1,Math.max(0,t));
  return { sign: (p < .5 ? -1 : 1) as Side, amount: pulse(p < .5 ? p*2 : (p-.5)*2) };
}

const cross = (a: Vec, b: Vec): Vec => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];

export interface PelvisFrame { centre: Vec; up: Vec; lateral: Vec; front: Vec }

/**
 * The pelvis as the figure draws it: `up` along its long axis toward the lower back, `lateral` from
 * halves[0]'s hip joint toward halves[1]'s and `front` out of the belly. Measure hip angles against
 * this frame, not against the whole trunk.
 */
export function pelvisFrame(pose: Pose): PelvisFrame {
  const [start, next] = pose.spine;
  const across = unit(sub(pose.halves[1].leg[0], pose.halves[0].leg[0]));
  const axis = unit(pose.pelvis ?? sub(next, start));
  const up = unit(sub(axis, scale(across, dot(axis, across))));
  // The front is on the face's side of the chest; the shoulder line and the hip line run the same way.
  const shoulders = sub(pose.halves[1].arm[0], pose.halves[0].arm[0]);
  const chestFront = cross(shoulders, sub(pose.crown, pose.spine[pose.spine.length - 1]));
  const sign = dot(chestFront, pose.face) < 0 ? -1 : 1;
  return { centre: start, up, lateral: across, front: scale(cross(across, up), sign) };
}

// The stiff pelvis below the lower back, and the part of the spine that bends when it tilts (cm).
const pelvisLength = 10;
const lumbarLength = 18;

export interface TiltedTrunk { spine: Vec[]; pelvis: Vec; hip: Vec; joint: (side: Side) => Vec }

/**
 * A trunk whose chest stays at `chest` while the pelvis tilts `tilt` radians: positive tucks the
 * tail toward `front` (posterior tilt, the lower back rounds), negative arches the lower back.
 * `toHips` points from the chest to the hips of the untilted trunk. Spread the result into the
 * pose: `spine` and `pelvis`, with each leg starting at `joint(side)`, `halfHips` cm along `lateral`.
 */
export function tiltedTrunk(chest: Vec, toHips: Vec, front: Vec, tilt: number, lateral: Vec = [1,0,0], halfHips = 10): TiltedTrunk {
  const tail = unit(toHips);
  const ahead = unit(sub(front, scale(tail, dot(front, tail))));
  const at = (angle: number) => add(scale(tail, Math.cos(angle)), scale(ahead, Math.sin(angle)));
  const segments = 8;
  const chord = lengths.trunk / segments;
  const bendStart = lengths.trunk - pelvisLength - lumbarLength;
  const points: Vec[] = [chest];
  for (let k = 0; k < segments; k++) {
    const share = Math.min(1, Math.max(0, ((k + .5) * chord - bendStart) / lumbarLength));
    points.push(along(points[k], at(tilt * share), chord));
  }
  const hip = points[segments];
  return { spine: points.reverse(), pelvis: scale(at(tilt), -1), hip, joint: (side) => add(hip, scale(unit(lateral), side * halfHips)) };
}
