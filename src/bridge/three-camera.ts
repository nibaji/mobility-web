import { Vector3 } from 'three';
import { createCameraFit } from '../three/camera.ts';

export const bridgeMat = { minX: -.405, maxX: 1.205, halfWidth: .345, thickness: .016 };
const { minX, maxX, halfWidth, thickness } = bridgeMat;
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

export const fitBridgeCamera = createCameraFit(matCenter, fittingCorners);
