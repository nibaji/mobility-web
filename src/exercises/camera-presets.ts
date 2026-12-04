import type { ViewPreset } from '../three/view.ts';
import type { MovementId, View } from './movement.ts';
import { content } from './content.ts';

const views = {
  side: { id: 'side', label: 'Side view', yaw: 0, elevation: 14 },
  front: { id: 'front', label: 'Front view', yaw: 90, elevation: 13 },
  rear: { id: 'rear', label: 'Rear-oblique view', yaw: 234, elevation: 44 },
  overhead: { id: 'overhead', label: 'Overhead view', yaw: 0, elevation: 72 },
} satisfies Record<View, ViewPreset>;

const oblique = { id: 'oblique', label: 'Oblique view', yaw: 44, elevation: 27 };

export const presetsFor = (id: MovementId): readonly [ViewPreset, ...ViewPreset[]] => {
  const [first, ...alternates] = content[id].views;
  const wall = id === 7 || id === 8;
  const front = wall ? { ...views.front, label: 'Wall-side oblique', yaw: 32 } : views.front;
  const map = { ...views, front };
  return [map[first], ...alternates.map((angle) => map[angle]), ...(wall ? [] : [oblique])];
};
