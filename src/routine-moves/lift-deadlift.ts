// The deadlift tab's lifts and accessories on /powerlifting. See registry.ts and src/three/gym.ts.
import { routineViews } from './common.ts';
import { deadHang, deadHangSeconds, pullUp } from './lift-deadlift-hangs.ts';
import { conventionalDeadlift, dumbbellCurl, landmineRow, latPulldown, straightArmPulldown } from './lift-deadlift-pulls.ts';
import type { RoutineMove } from './registry.ts';

const { side, front, oblique, rearOblique } = routineViews;

export const deadliftLifts: readonly RoutineMove[] = [
  { key: 'conventional-deadlift', duration: 6500, pose: conventionalDeadlift, views: [oblique, side, front], still: .2 },
  { key: 'straight-arm-pulldown', duration: 5000, pose: straightArmPulldown, views: [side, oblique, rearOblique], still: .2 },
  { key: 'landmine-row', duration: 4500, pose: landmineRow, views: [oblique, side, rearOblique], still: .42 },
  { key: 'lat-pulldown', duration: 5000, pose: latPulldown, views: [rearOblique, side, oblique], still: .2 },
  { key: 'pull-up', duration: 5000, pose: pullUp, views: [front, rearOblique, oblique], still: .42 },
  { key: 'dumbbell-biceps-curl', duration: 4500, pose: dumbbellCurl, views: [oblique, front, side], still: .24 },
  { key: 'dead-hang', duration: deadHangSeconds * 1000, pose: deadHang, views: [oblique, front, rearOblique], still: .45 },
];
