import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

export const sectionResolution = 24;
const resolution = sectionResolution;

export interface Section {
  center: Vector3;
  side: Vector3;
  top: Vector3;
  width: number;
  depth: number;
  backSupport?: number;
  // The direction of the first vertex around the ring, when it is not `side`. It keeps neighbouring
  // rings from twisting against each other; the ellipse itself stays the same.
  start?: Vector3;
  // Moves the skin beside the shoulders by `minus` (on the -side half) and `plus`, leaving the middle in place.
  shoulders?: { minus: Vector3; plus: Vector3 };
}

// Half-widths (metres) between which the skin starts to follow the shoulders and follows them fully.
const neckline = .055;
const shoulderPoint = .11;

// The same indexed elliptical loft makes seamless clothing across joints and
// tapered limbs. Cross-sections include the exact upper and lower extents.
export function loftGeometry(rings: number) {
  const indices = [];
  for (let ring = 0; ring < rings - 1; ring++) {
    for (let i = 0; i < resolution; i++) {
      const a = ring * resolution + i;
      const b = ring * resolution + (i + 1) % resolution;
      indices.push(a, a + resolution, b, b, a + resolution, b + resolution);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(rings * resolution * 3), 3));
  return geometry;
}

// Vertices are clamped onto the floor and wall planes so soft tissue can flatten
// against a support. The deepest clamp is kept in `userData.clampDepth` (metres)
// so tests can bound how much penetration the clamp hides.
export function writeSections(geometry: BufferGeometry, sections: Section[], ground?: number, wall?: number) {
  const position = geometry.getAttribute('position');
  const point = new Vector3();
  let clampDepth = 0;
  sections.forEach(({ center, side, top, width, depth, backSupport, start, shoulders }, ring) => {
    const phase = start ? Math.atan2(start.dot(top), start.dot(side)) : 0;
    for (let i = 0; i < resolution; i++) {
      const angle = phase + i * Math.PI * 2 / resolution;
      const sine = Math.sin(angle);
      const sectionHeight = backSupport && sine < 0 ? Math.max(-1, sine / backSupport) : sine;
      point.copy(center).addScaledVector(side, Math.cos(angle) * width).addScaledVector(top, sectionHeight * depth);
      if (shoulders) {
        const across = Math.cos(angle) * width;
        const share = Math.min(1, Math.max(0, (Math.abs(across) - neckline) / (shoulderPoint - neckline)));
        point.addScaledVector(across < 0 ? shoulders.minus : shoulders.plus, share * share * (3 - 2 * share));
      }
      if (ground !== undefined) clampDepth = Math.max(clampDepth, ground - point.y);
      if (wall !== undefined) clampDepth = Math.max(clampDepth, point.z - wall);
      position.setXYZ(ring * resolution + i, point.x, ground === undefined ? point.y : Math.max(ground, point.y),
        wall === undefined ? point.z : Math.min(wall, point.z));
    }
  });
  position.needsUpdate = true;
  geometry.userData.clampDepth = clampDepth;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return clampDepth;
}

export type Profile = readonly [offset: number, width: number, depth: number][];

export function sagittalSections(profile: Profile, origin: Vector3, angle: number) {
  const axis = new Vector3(Math.cos(angle), Math.sin(angle), 0);
  const side = new Vector3(0, 0, 1);
  const top = new Vector3(-axis.y, axis.x, 0);
  return profile.map(([offset, width, depth]) => ({
    center: origin.clone().addScaledVector(axis, offset), width, depth, side, top,
  }));
}

// A shirt sleeve whose shoulder end is a rounded cap rather than a cone, so the shoulder does not look squared off.
// `tip` is the inner end as a fraction of the upper arm; the cap reaches full size at -0.04.
export function sleeveProfile(tip: number): [number, number, number][] {
  const full = -.04;
  const round = [.15, .4, .7].map((share) => [tip + (full - tip) * share, Math.sqrt(1 - (1 - share) ** 2)] as [number, number]);
  return [[tip, 0, 0], ...round.map(([offset, scale]) => [offset, .050 * scale, .052 * scale] as [number, number, number]),
    [full, .050, .052], [.17, .049, .048], [.32, .045, .043], [.34, .037, .037]];
}

export function limbSections(profile: Profile, from: Vector3, to: Vector3) {
  const delta = to.clone().sub(from);
  const direction = delta.clone().normalize();
  const reference = Math.abs(direction.z) > .96 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
  const top = new Vector3().crossVectors(reference, delta).normalize();
  const side = new Vector3().crossVectors(delta, top).normalize();
  return profile.map(([fraction, width, depth]) => ({
    center: from.clone().addScaledVector(delta, fraction), width, depth, side, top,
  }));
}

/** Rings swept about a joint, from square to the first bone to square to the second, so a bent joint stays round and closed. */
export const jointRings = 7;

/**
 * A two-bone limb: the first bone's profile, a rounded joint and the second bone's profile.
 * The vertices run straight along the limb through the joint, however the bones point.
 */
export function jointedLimb(first: Section[], second: Section[], joint: Vector3, width: number, depth: number): Section[] {
  const before = first[first.length - 1], after = second[0];
  const from = before.side.clone().cross(before.top).normalize();
  const to = after.side.clone().cross(after.top).normalize();
  const axis = from.clone().cross(to);
  const angle = Math.atan2(axis.length(), from.dot(to));
  if (axis.lengthSq() < 1e-10) axis.copy(before.side);
  axis.normalize();
  const rings = Array.from({ length: jointRings }, (_, k): Section => {
    const turn = angle * k / (jointRings - 1);
    return { center: joint.clone(), side: before.side.clone().applyAxisAngle(axis, turn), top: before.top.clone().applyAxisAngle(axis, turn), width, depth };
  });
  const start = before.side.clone().applyAxisAngle(axis, angle);
  return [...first, ...rings, ...second.map((section) => ({ ...section, start }))];
}
export const jointedRings = (first: number, second: number) => first + jointRings + second;
