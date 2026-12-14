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
export interface Pose {
  halves: [Half, Half];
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
