import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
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
export const heldSize = { kettlebell: { radius: .09, handle: .055, reach: .09 * .65 + .055 }, plate: { radius: .225, thickness: .025 } };

export function addHeldProp(scene: Scene, kind: 'kettlebell' | 'plate', plateRadius = heldSize.plate.radius) {
  const metal = new MeshStandardMaterial({ color: kind === 'plate' ? 0x3b4247 : 0x2f3538, roughness: .55, metalness: .25 });
  const group = new Group();
  group.name = `held ${kind}`;
  if (kind === 'kettlebell') {
    const { radius, handle } = heldSize.kettlebell;
    const bell = new Mesh(new SphereGeometry(radius, 28, 18), metal);
    bell.name = 'kettlebell body';
    // The handle is a half ring in the local x-y plane whose ends sink into the top of the bell.
    const ring = new Mesh(new TorusGeometry(handle, .011, 10, 24, Math.PI), metal);
    ring.name = 'kettlebell handle';
    ring.position.y = radius * .65;
    group.add(bell, ring);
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
