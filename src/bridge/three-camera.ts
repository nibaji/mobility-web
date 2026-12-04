import { Vector3 } from 'three';
import type { OrthographicCamera } from 'three';
import { body } from '../three/proportions.ts';
import { cameraPresets } from './three-view.ts';
import type { BridgeView, CameraAdjustment } from './three-view.ts';

const radians = Math.PI / 180;
const { minX, maxX, halfWidth, thickness } = body.mat;
export const matCenter = new Vector3((minX + maxX) / 2, .205, 0);
// Fit the swept movement envelope and the full mat. Keep framing stable during playback.
const envelopes = [
  [[minX, maxX], [-thickness, 0], halfWidth],
  [[-.28, -.06], [0, .20], .086],
  [[-.07, .58], [0, .40], .185],
  [[0, .56], [0, .15], .303],
  [[.32, .96], [0, .53], .212],
  [[.85, 1.08], [0, .09], .183],
] as const;
const fittingCorners = envelopes.flatMap(([xs, ys, width]) =>
  xs.flatMap((x) => ys.flatMap((y) => [-width, width].map((z) => new Vector3(x, y, z)))));

export function fitBridgeCamera(camera: OrthographicCamera, aspect: number, view: BridgeView, adjustment: CameraAdjustment) {
  const preset = cameraPresets[view];
  const yaw = (preset.yaw + adjustment.orbit) * radians;
  const pitch = Math.max(7, Math.min(70, preset.elevation + adjustment.elevation)) * radians;
  const horizontal = Math.cos(pitch) * 3;
  camera.position.set(Math.sin(yaw) * horizontal, Math.sin(pitch) * 3, Math.cos(yaw) * horizontal).add(matCenter);
  camera.lookAt(matCenter);
  camera.updateMatrixWorld();

  let minY = Infinity;
  let maxY = -Infinity;
  let maxSide = 0;
  const projected = new Vector3();
  for (const corner of fittingCorners) {
    projected.copy(corner).applyMatrix4(camera.matrixWorldInverse);
    minY = Math.min(minY, projected.y);
    maxY = Math.max(maxY, projected.y);
    maxSide = Math.max(maxSide, Math.abs(projected.x));
  }
  const halfHeight = Math.max((maxY - minY) / 2, maxSide / Math.max(.1, aspect)) * 1.15 / adjustment.zoom;
  const shift = (minY + maxY) / 2 + halfHeight * .07;
  camera.top = shift + halfHeight;
  camera.bottom = shift - halfHeight;
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.updateProjectionMatrix();
}
