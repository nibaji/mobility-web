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
}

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
  sections.forEach(({ center, side, top, width, depth, backSupport }, ring) => {
    for (let i = 0; i < resolution; i++) {
      const angle = i * Math.PI * 2 / resolution;
      const sine = Math.sin(angle);
      const sectionHeight = backSupport && sine < 0 ? Math.max(-1, sine / backSupport) : sine;
      point.copy(center).addScaledVector(side, Math.cos(angle) * width).addScaledVector(top, sectionHeight * depth);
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
