// Shared building blocks for routine-move pose functions. Centimetres, y up, the standing figure faces +z.
import { along, lengths, smooth, unit } from '../exercises/rig.ts';
import type { Side, Vec } from '../exercises/rig.ts';
import { oblique, views } from '../exercises/camera-presets.ts';
import type { ViewPreset } from '../three/view.ts';

/** Camera presets for routine moves. The first preset in a move's `views` is its default. */
export const routineViews = {
  ...views,
  oblique,
  rearOblique: { id: 'rear-oblique', label: 'Rear-oblique view', yaw: 136, elevation: 24 },
  /** For a figure lying with its head toward +z: looks along the body from beyond the feet. */
  fromFeet: { id: 'from-feet', label: 'View from the feet', yaw: 160, elevation: 40 },
} satisfies Record<string, ViewPreset>;

/** Standing stance used by the catalogue (src/exercises/upright.ts): ankle joints 6 cm above the floor. */
export const stance = {
  ankleHeight: 6,
  /** Hip joint to ankle joint with soft knees (about 11 degrees of knee bend). */
  legSpan: 83.6,
  hipHalfWidth: 10,
  shoulderHalfWidth: 13,
  /** Ankle joint to toe point for a level foot. */
  footLength: 15,
} as const;

/** Hip-centre height of the standing figure. */
export const standingHip = stance.ankleHeight + stance.legSpan;

/** A planted ankle and the toe point of a level foot, for the given side. */
export function plantedFoot(side: Side, z = 0, toeOut = 0): { ankle: Vec; foot: Vec } {
  const ankle: Vec = [stance.hipHalfWidth * side, stance.ankleHeight, z];
  return { ankle, foot: along(ankle, [side * Math.sin(toeOut), -.17, Math.cos(toeOut)], stance.footLength) };
}

/** Smoothly eased 0..1 progress of `p` through [start, end]. */
export function span(p: number, start: number, end: number) {
  return smooth(Math.min(1, Math.max(0, (p - start) / (end - start))));
}

/** Spherical interpolation between two directions (need not be unit length). */
export function slerp(a: Vec, b: Vec, t: number): Vec {
  const [u, v] = [unit(a), unit(b)];
  const cos = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
  const angle = Math.acos(cos);
  if (angle < 1e-6) return u;
  const [wa, wb] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  return [u[0] * wa + v[0] * wb, u[1] * wa + v[1] * wb, u[2] * wa + v[2] * wb];
}

/** Rotates `v` about the z axis (the long axis of a figure lying on its back) by `angle` radians. */
export function rotateZ(v: Vec, angle: number): Vec {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

/**
 * Equal chords (total `lengths.trunk`) along a circular arc in the sagittal (y-z) plane: a spine of `lengths.trunk`
 * from `pelvis`, starting `from` radians forward of vertical and bending forward through `bend` radians.
 */
export function sagittalSpine(pelvis: Vec, from: number, bend: number, segments = 8): Vec[] {
  const chord = lengths.trunk / segments;
  const points: Vec[] = [pelvis];
  for (let k = 0; k < segments; k++) {
    const angle = from + bend * (k + .5) / segments;
    const last = points[k];
    // Each chord keeps the same length, as in the catalogue's cat-camel spine.
    points.push([last[0], last[1] + chord * Math.cos(angle), last[2] + chord * Math.sin(angle)]);
  }
  return points;
}
