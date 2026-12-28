import { BoxGeometry, CurvePath, CylinderGeometry, Group, LineCurve3, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, QuadraticBezierCurve3, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import type { Scene } from 'three';
import { palette } from './proportions.ts';

export function addMat(scene: Scene, { minX, maxX, thickness, halfWidth }: {
  minX: number; maxX: number; thickness: number; halfWidth: number;
}) {
  const center = (minX + maxX) / 2;
  const floor = addFloor(scene, -thickness);
  const mat = new Mesh(new BoxGeometry(maxX - minX, thickness, 2 * halfWidth),
    new MeshStandardMaterial({ color: palette.mat, roughness: .98 }));
  mat.position.set(center, -thickness / 2, 0);
  mat.receiveShadow = true;
  scene.add(mat);
  const edge = new MeshBasicMaterial({ color: palette.matEdge });
  const edgeGeometry = new BoxGeometry(maxX - minX - .044, .0004, .0025);
  for (const z of [-halfWidth + .022, halfWidth - .022]) {
    const stripe = new Mesh(edgeGeometry, edge);
    stripe.position.set(center, .0003, z);
    scene.add(stripe);
  }
  return floor;
}

export function addFloor(scene: Scene, height = 0) {
  const floor = new Mesh(new PlaneGeometry(90, 90), new MeshStandardMaterial({ color: 0xc8d9d2, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = height;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

// A prop held in the hands (see HeldProp in src/exercises/rig.ts), in metres. The kettlebell
// handle rises from the bell along `normal`; the plate's faces point along `normal`.
// `grip` is the height of the handle's bar over the centre of the bell: 4 cm of finger space, as on a
// 16 kg bell. `bar` is half the width of the bar and `rod` its radius.
const kettlebell = { radius: .1, grip: .152, bar: .095, rod: .012 };
export const heldSize = { kettlebell: { ...kettlebell, reach: kettlebell.grip + kettlebell.rod }, plate: { radius: .225, thickness: .025 } };

/** The handle's centreline in the bell's x-y plane: a straight bar on two legs that slant in and end inside the bell. */
function handlePath() {
  const { grip, bar } = heldSize.kettlebell;
  const right = [[bar - .018, grip], [bar, grip], [bar - .003, grip - .022], [bar - .012, grip - .075], [.052, .055]]
    .map(([x, y]) => new Vector3(x, y, 0));
  const left = right.map(({ x, y }) => new Vector3(-x, y, 0));
  const path = new CurvePath<Vector3>();
  path.add(new QuadraticBezierCurve3(left[4], left[3], left[2]));
  path.add(new QuadraticBezierCurve3(left[2], left[1], left[0]));
  path.add(new LineCurve3(left[0], right[0]));
  path.add(new QuadraticBezierCurve3(right[0], right[1], right[2]));
  path.add(new QuadraticBezierCurve3(right[2], right[3], right[4]));
  return path;
}

export function addHeldProp(scene: Scene, kind: 'kettlebell' | 'plate', plateRadius = heldSize.plate.radius) {
  const metal = new MeshStandardMaterial({ color: kind === 'plate' ? 0x3b4247 : 0x2f3538, roughness: .55, metalness: .25 });
  const group = new Group();
  group.name = `held ${kind}`;
  if (kind === 'kettlebell') {
    const { radius, rod } = heldSize.kettlebell;
    const bell = new Mesh(new SphereGeometry(radius, 28, 18), metal);
    bell.name = 'kettlebell body';
    const handle = new Mesh(new TubeGeometry(handlePath(), 64, rod, 12), metal);
    handle.name = 'kettlebell handle';
    group.add(bell, handle);
  } else {
    const { thickness } = heldSize.plate;
    const plate = new Mesh(new CylinderGeometry(plateRadius, plateRadius, thickness, 48), metal);
    plate.name = 'weight plate';
    group.add(plate);
  }
  group.traverse((object) => {
    if (object instanceof Mesh) { object.castShadow = true; object.receiveShadow = true; }
  });
  scene.add(group);
  return group;
}
