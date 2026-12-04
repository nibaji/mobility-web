import { Vector3 } from 'three';
import type { OrthographicCamera } from 'three';
import type { CameraView } from './view.ts';

const radians = Math.PI / 180;

export function createCameraFit(target: Vector3, corners: readonly Vector3[]) {
  const projected = new Vector3();
  return (camera: OrthographicCamera, aspect: number, view: CameraView) => {
    const yaw = view.yaw * radians;
    const pitch = view.elevation * radians;
    const horizontal = Math.cos(pitch) * 3;
    camera.position.set(Math.sin(yaw) * horizontal, Math.sin(pitch) * 3, Math.cos(yaw) * horizontal).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    let minY = Infinity;
    let maxY = -Infinity;
    let maxSide = 0;
    for (const corner of corners) {
      projected.copy(corner).applyMatrix4(camera.matrixWorldInverse);
      minY = Math.min(minY, projected.y);
      maxY = Math.max(maxY, projected.y);
      maxSide = Math.max(maxSide, Math.abs(projected.x));
    }

    const halfHeight = Math.max((maxY - minY) / 2, maxSide / Math.max(.1, aspect)) * 1.15 / view.zoom;
    const shift = (minY + maxY) / 2 + halfHeight * .035;
    camera.top = shift + halfHeight;
    camera.bottom = shift - halfHeight;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.updateProjectionMatrix();
  };
}
