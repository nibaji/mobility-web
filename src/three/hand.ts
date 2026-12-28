import { BufferAttribute, BufferGeometry, Quaternion, Vector3 } from 'three';
import type { Mesh } from 'three';
import type { HandAim, HandShape, Vec } from '../exercises/rig.ts';

// Hand space, metres: +x along the fingers, +y out of the back of the hand, and the palm's surface
// at y = 0. The thumb is at -z on a right hand and +z on a left one. Sizes follow an adult about
// 167 cm tall: 18 cm from the wrist joint to the tip of the middle finger, half of it finger.
const wristHeight = .018;
const knuckles = { at: .090, spread: .010 }, middleJoints = { at: .134, spread: .009 };
const tip = .180;
/** Height of the fingers' centreline over the palm's surface. */
const middle = .012;

/** The palm's and thumb's ellipsoids; z is on the thumb's side of the hand. */
export const palmShape = { center: [.048, .018, 0], scale: [.064, .018, .041] } as const;
export const thumbShape = { center: [.063, .014, .039], scale: [.042, .012, .0135] } as const;
const thumbRoot = [.036, .014, .032] as const;
/** The ellipsoid that stands in for the four fingers together: the fingers mesh is stored in its unit space. */
export const fingersShape = { center: [.121, middle, 0], scale: [.059, .010, .037] } as const;
// Each finger: where it lies across the hand (toward the thumb), its tip and its radius.
const digits = [[.0275, .170, .0096], [.0092, tip, .0100], [-.0092, .171, .0096], [-.0268, .151, .0084]] as const;

/** Distances from the wrist joint in centimetres, for posing: along the fingers, toward the palm and toward the back of the hand. */
export const handSize = { palmCentre: 4.8, knuckles: 9, fingertip: 18, palmFace: 1.8, backFace: 1.8 } as const;

const ease = (t: number) => { const p = Math.min(1, Math.max(0, t)); return p * p * (3 - 2 * p); };

const rings = 22, around = 8;
/** Vertices around a finger and rings along it, for checks that read the fingers back. */
export const fingerMesh = { around, rings: rings + 1 } as const;
const straight = new Map<number, BufferGeometry>();

/** Four straight fingers for the hand whose thumb lies toward `radial` (the sign of z), in `fingersShape`'s unit space. */
function straightFingers(radial: number) {
  const known = straight.get(radial);
  if (known) return known;
  const positions: number[] = [], indices: number[] = [];
  const { center, scale } = fingersShape;
  const start = center[0] - scale[0];
  for (const [across, end, radius] of digits) {
    const base = positions.length / 3;
    for (let ring = 0; ring <= rings; ring++) {
      // Closely spaced toward the tip, which is a half ball; the finger narrows by a fifth along its length.
      const x = start + (end - start) * Math.sin(ring / rings * Math.PI / 2) ** .8;
      const width = radius * (1 - .2 * (x - start) / (end - start));
      const beyond = Math.max(0, x - (end - width)) / width;
      const size = width * Math.sqrt(Math.max(0, 1 - beyond * beyond));
      for (let k = 0; k < around; k++) {
        const angle = k * 2 * Math.PI / around;
        positions.push((x - center[0]) / scale[0], size * Math.sin(angle) / scale[1], (across * radial + size * Math.cos(angle)) / scale[2]);
      }
    }
    for (let ring = 0; ring < rings; ring++) for (let k = 0; k < around; k++) {
      const a = base + ring * around + k, b = base + ring * around + (k + 1) % around;
      indices.push(a, a + around, b, b, a + around, b + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  straight.set(radial, geometry);
  return geometry;
}

/** How far (radians) the fingers have turned toward the palm at `x` along the straight hand. */
function turned(x: number, { knuckles: atKnuckles = 0, fingers = 0 }: HandShape) {
  const share = (joint: typeof knuckles) => ease((x - joint.at) / (2 * joint.spread) + .5);
  return atKnuckles * share(knuckles) + fingers * share(middleJoints);
}

const step = .001;
const first = knuckles.at - knuckles.spread;

/** The centreline of bent fingers, sampled every millimetre from the start of the knuckles: x, y and turn. */
function centreline(shape: HandShape) {
  const points: [number, number, number][] = [[first, middle, 0]];
  while (points.length <= Math.ceil((tip - first) / step)) {
    const [x, y] = points[points.length - 1];
    const angle = turned(first + (points.length - .5) * step, shape);
    points.push([x + step * Math.cos(angle), y - step * Math.sin(angle), turned(first + points.length * step, shape)]);
  }
  return points;
}

/** Moves a point of the straight fingers to its place on bent fingers. */
function bendPoint(point: Vector3, line: readonly [number, number, number][]) {
  if (point.x <= first) return point;
  const index = Math.min(line.length - 1.001, (point.x - first) / step);
  const k = Math.floor(index), t = index - k;
  const [x, y, angle] = line[k].map((value, i) => value + (line[k + 1][i] - value) * t);
  const height = point.y - middle;
  return point.set(x + height * Math.sin(angle), y + height * Math.cos(angle), point.z);
}

/** Shapes the fingers mesh for the hand whose thumb lies toward `radial`. The mesh owns its geometry. */
export function shapeFingers(mesh: Mesh, radial: number, shape: HandShape = {}) {
  const { knuckles: atKnuckles = 0, fingers = 0 } = shape;
  const key = `${radial} ${atKnuckles} ${fingers}`;
  if (mesh.geometry.userData.shape === key) return;
  const source = straightFingers(radial);
  if (mesh.geometry.getAttribute('position')?.count !== source.getAttribute('position').count) {
    mesh.geometry.dispose();
    mesh.geometry = new BufferGeometry().copy(source);
    mesh.position.set(...fingersShape.center);
    mesh.scale.set(...fingersShape.scale);
  }
  mesh.geometry.userData = { shape: key, straight: source };
  const from = source.getAttribute('position'), to = mesh.geometry.getAttribute('position');
  const line = atKnuckles || fingers ? centreline(shape) : undefined;
  const point = new Vector3();
  for (let i = 0; i < from.count; i++) {
    point.fromBufferAttribute(from, i);
    if (line) bendPoint(point.multiply(mesh.scale).add(mesh.position), line).sub(mesh.position).divide(mesh.scale);
    to.setXYZ(i, point.x, point.y, point.z);
  }
  to.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}

/** The thumb's turn about its root. `radial` is the sign of z on the thumb's side of the hand. */
function thumbTurn(radial: number, { thumbOut = 0, thumbIn = 0 }: HandShape) {
  // Opening swings the thumb away from the fingers in the plane of the palm; closing brings it over the palm.
  const open = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -radial * thumbOut);
  const over = new Quaternion().setFromAxisAngle(new Vector3(0, radial * .6, -.8), thumbIn);
  return over.multiply(open);
}

/** Turns a point of the resting thumb about the thumb's root. */
function turnThumb(point: Vector3, radial: number, shape: HandShape) {
  const root = new Vector3(thumbRoot[0], thumbRoot[1], thumbRoot[2] * radial);
  return point.sub(root).applyQuaternion(thumbTurn(radial, shape)).add(root);
}

export function placeThumb(mesh: Mesh, radial: number, shape: HandShape = {}) {
  const [x, y, z] = thumbShape.center;
  turnThumb(mesh.position.set(x, y, z * radial), radial, shape);
  mesh.quaternion.copy(thumbTurn(radial, shape));
}

/** A point of hand space (metres) in the pose's centimetres, for a hand with this wrist and aim. */
function fromHand(wrist: Vec, aim: HandAim, point: Vector3): Vec {
  const x = new Vector3(...aim.fingers).normalize();
  const z = x.clone().cross(new Vector3(...aim.palm).negate()).normalize();
  const y = z.clone().cross(x);
  return new Vector3(...wrist).addScaledVector(x, point.x * 100).addScaledVector(y, (point.y - wristHeight) * 100)
    .addScaledVector(z, point.z * 100).toArray();
}

/** Where the middle fingertip is (centimetres) for a wrist position, an explicit aim and an optional shape. */
export function fingertipAt(wrist: Vec, aim: HandAim, shape: HandShape = {}): Vec {
  return fromHand(wrist, aim, bendPoint(new Vector3(tip, middle, 0), centreline(shape)));
}

/** Where the thumb's tip is (centimetres). `right` is the figure's anatomical right hand. */
export function thumbTipAt(wrist: Vec, aim: HandAim, right: boolean, shape: HandShape = {}): Vec {
  const radial = right ? -1 : 1;
  const [x, y, z] = thumbShape.center;
  return fromHand(wrist, aim, turnThumb(new Vector3(x + thumbShape.scale[0], y, z * radial), radial, shape));
}
