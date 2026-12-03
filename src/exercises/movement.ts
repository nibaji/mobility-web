import { floorPose } from './floor.ts';
import { quadruped } from './quadruped.ts';
import { upright } from './upright.ts';
import type { Pose } from './rig.ts';

export type View = 'side' | 'front' | 'overhead' | 'rear';
export type Example = 'standard' | 'mistake' | 'partial';
export type MovementId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21;

export function exercisePose(id: MovementId, progress: number, variant: Example): Pose {
  if (id === 10 || id === 11 || id === 12 || id === 20) return quadruped(id,progress,variant);
  if (id === 1 || id === 9 || id === 13 || id === 14 || id === 21) return floorPose(id,progress,variant);
  return upright(id,progress,variant);
}
