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
export interface Pose {
  halves: [Half, Half];
  hands?: [HandMode, HandMode];
  feet?: [FootMode, FootMode];
  held?: HeldProp;
  handAims?: [HandAim | undefined, HandAim | undefined];
  // For a 'free' foot: the ankle-to-toe direction, replacing the right angle to the shin (ankle circles).
  // For a 'kneel' foot: the horizontal direction the knees point, replacing the face-and-crown estimate.
  footAims?: [Vec | undefined, Vec | undefined];
  // For a 'free' foot: the direction the sole faces, replacing the shin direction (soles together, a foot on its edge).
  soleAims?: [Vec | undefined, Vec | undefined];
  spine: readonly Vec[];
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
