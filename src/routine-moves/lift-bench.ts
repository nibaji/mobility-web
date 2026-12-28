// The bench tab's lifts and accessories on /powerlifting. See registry.ts and src/three/gym.ts.
// The poses are in lift-bench-press.ts (barbell presses) and lift-bench-arms.ts (accessories).
import { routineViews } from './common.ts';
import { cableTricepsPushdown, dumbbellLateralRaise, reversePecFly, weightedDip } from './lift-bench-arms.ts';
import { pausedBenchPress, standingOverheadPress } from './lift-bench-press.ts';
import type { RoutineMove } from './registry.ts';

const { side, front, oblique, rearOblique } = routineViews;

export const benchLifts: readonly RoutineMove[] = [
  { key: 'paused-bench-press', duration: 6500, pose: pausedBenchPress, still: .5,
    views: [oblique, { ...side, elevation: 45 }, { ...front, id: 'from-feet', label: 'View from the feet', elevation: 30 }] },
  { key: 'standing-overhead-press', duration: 5000, pose: standingOverheadPress, still: .45, views: [oblique, side, front] },
  { key: 'weighted-dip', duration: 5000, pose: weightedDip, still: .5, views: [oblique, side, front] },
  { key: 'dumbbell-lateral-raise', duration: 4500, pose: dumbbellLateralRaise, still: .45, views: [front, oblique, side] },
  { key: 'reverse-pec-fly', duration: 5000, pose: reversePecFly, still: .45, views: [rearOblique, { ...side, elevation: 20 }, { ...oblique, id: 'high', label: 'High view', yaw: 150, elevation: 60 }] },
  { key: 'cable-triceps-pushdown', duration: 4000, pose: cableTricepsPushdown, still: .42, views: [side, rearOblique, { ...rearOblique, id: 'high', label: 'High view', yaw: 115, elevation: 50 }] },
];
