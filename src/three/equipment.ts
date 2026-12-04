import { BoxGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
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
  const floor = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ color: 0xc8d9d2, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = height;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}
