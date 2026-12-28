// Routine-move registry: the 3D demonstrations for the written moves on the hidden
// routine page (src/routine.ts) and powerlifting page (src/powerlifting.ts). The gallery (src/routine-items.ts) gives a written
// move 3D, a preview image and a play button as soon as a move with its key is registered here.
//
// How to add a move
// 1. Find the move's key: its name in src/routine.ts, lowercased, with every run of
//    characters other than a-z and 0-9 replaced by '-' ("Windshield wipers, bent knees" ->
//    'windshield-wipers-bent-knees'). The harness fails on a key that matches no written move.
// 2. Write a pose function `(progress: number) => Pose` in the section file for the move's
//    group: standing-dynamic.ts, standing-stretches.ts or mat.ts. Large moves may live in their
//    own helper file under src/routine-moves/ that the section file imports (use explicit .ts
//    extensions for value imports, since node tests load these files directly).
//    - Units are centimetres, y is up, the standing figure faces +z, `halves[0]` is at -x.
//      Use `lengths` from rig.ts and `reach`/`linked`/`bendJoint` so limb lengths stay fixed.
//    - Every frame must set `hands` and `feet` hints (HandMode / FootMode in rig.ts), and
//      `floor: true` for a move on the mat. Hold a prop with `held` (kettlebell or plate).
//    - pose(0) must equal pose(1): the gallery loops the move.
// 3. Append `{ key, duration, pose, views, still? }` to the section file's exported array.
//    `views` are camera presets from `routineViews` in common.ts; the first is the default.
//    `still` is the progress shown in the static preview (default .25).
// 4. Run `pnpm test` (src/routine-moves/moves.test.ts checks every registered move) and
//    `pnpm previews` to render public/previews/routine-<key>.png, then look at the move.
//    The update to src/exercises/routine.test.ts's list of moves with 3D is the only shared edit.
import type { Pose } from '../exercises/rig.ts';
import type { ViewPreset } from '../three/view.ts';
import { benchLifts } from './lift-bench.ts';
import { deadliftLifts } from './lift-deadlift.ts';
import { squatLifts } from './lift-squat.ts';
import { mat } from './mat.ts';
import { standingDynamic } from './standing-dynamic.ts';
import { standingStretches } from './standing-stretches.ts';

export interface RoutineMove {
  /** The gallery key of the written move in src/routine.ts, e.g. 'arm-circles'. */
  key: string;
  /** Milliseconds for one loop. */
  duration: number;
  pose(progress: number): Pose;
  views: readonly [ViewPreset, ...ViewPreset[]];
  /** Equipment drawn for every frame, when the pose itself does not set `prop`. */
  prop?: Pose['prop'];
  /** Progress shown in the static preview image. Defaults to 0.25. */
  still?: number;
}

/** Scene id used for routine moves: ids of 100 or more select the instructor's generic, hint-driven path. */
export const routineSceneId = 100;

function register(list: readonly RoutineMove[]) {
  const registry: Record<string, RoutineMove> = {};
  for (const move of list) {
    if (registry[move.key]) throw new Error(`Routine move ${move.key} is registered twice`);
    registry[move.key] = move;
  }
  return registry;
}

export const moves: Readonly<Record<string, RoutineMove>> = register([...standingDynamic, ...standingStretches, ...mat,
  ...squatLifts, ...benchLifts, ...deadliftLifts]);

/** The move's pose with its equipment applied. */
export function routinePose(move: RoutineMove, progress: number): Pose {
  const pose = move.pose(progress);
  return move.prop && !pose.prop ? { ...pose, prop: move.prop } : pose;
}
