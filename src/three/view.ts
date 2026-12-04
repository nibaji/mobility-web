export interface CameraView {
  yaw: number;
  elevation: number;
  zoom: number;
}

export interface ViewPreset {
  id: string;
  label: string;
  yaw: number;
  elevation: number;
}

export const cameraLimits = { minElevation: 7, maxElevation: 72, minZoom: .65, maxZoom: 1.08 };

export function presetView({ yaw, elevation }: ViewPreset): CameraView {
  return { yaw, elevation, zoom: 1 };
}

export function adjustCamera(view: CameraView, yaw: number, pitch: number, scale: number): CameraView {
  const elevation = Math.max(cameraLimits.minElevation, Math.min(cameraLimits.maxElevation, view.elevation + pitch));
  const zoom = Math.max(cameraLimits.minZoom, Math.min(cameraLimits.maxZoom, view.zoom * scale));
  return { yaw: ((view.yaw + yaw) % 360 + 360) % 360, elevation, zoom };
}
