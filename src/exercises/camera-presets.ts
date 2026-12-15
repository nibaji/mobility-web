import type { ViewPreset } from '../three/view.ts';
import type { MovementId, View } from './movement.ts';
import { content } from './content.ts';

export const views = {
  side: { id: 'side', label: 'Side view', yaw: 90, elevation: 14 },
  front: { id: 'front', label: 'Front view', yaw: 0, elevation: 13 },
  rear: { id: 'rear', label: 'Rear-oblique view', yaw: 234, elevation: 44 },
  overhead: { id: 'overhead', label: 'High view', yaw: 90, elevation: 72 },
} satisfies Record<View, ViewPreset>;

export const oblique = { id: 'oblique', label: 'Oblique view', yaw: 44, elevation: 27 };

export const presetsFor = (id: MovementId): readonly [ViewPreset, ...ViewPreset[]] => {
  const [first, ...alternates] = content[id].views;
  const wall = id === 7 || id === 8;
  const front = wall ? { ...views.front, label: 'Wall-side oblique', yaw: 133 } : views.front;
  const side = wall ? { ...views.side, yaw: 106 } : views.side;
  const map = { ...views, front, side };
  if (id === 7) return [side, front, { ...front, id: 'opposite', label: 'Opposite wall-side view', yaw: 227 }];
  return [map[first], ...alternates.map((angle) => map[angle]), ...(wall ? [] : [oblique])];
};
