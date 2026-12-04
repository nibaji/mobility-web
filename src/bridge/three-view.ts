import type { ViewPreset } from '../three/view.ts';

export const cameraPresets = [
  { id: 'side', label: 'Side view', yaw: 0, elevation: 12 },
  { id: 'feet', label: 'Foot-end view', yaw: 90, elevation: 26 },
  { id: 'oblique', label: 'Oblique view', yaw: 44, elevation: 32 },
] as const satisfies readonly ViewPreset[];
