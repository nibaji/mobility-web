import type { Angle } from './movement';

export type BridgeView = Angle | 'oblique';

export interface CameraAdjustment {
  orbit: number;
  elevation: number;
  zoom: number;
}

export const defaultCamera: CameraAdjustment = { orbit: 0, elevation: 0, zoom: 1 };

export const cameraPresets: Record<BridgeView, { yaw: number; elevation: number }> = {
  side: { yaw: 0, elevation: 12 },
  feet: { yaw: 90, elevation: 26 },
  oblique: { yaw: 44, elevation: 32 },
};
