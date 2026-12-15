import { createPoseScene } from '../exercises/three-scene.ts';
import { openViewport } from '../three/viewport.ts';
import { routinePose, routineSceneId } from './registry.ts';
import type { RoutineMove } from './registry.ts';

export function createRoutineScene(move: RoutineMove) {
  return createPoseScene((progress) => routinePose(move, progress), routineSceneId);
}

export function openRoutineScene(move: RoutineMove, canvas: HTMLCanvasElement, onFailure: () => void) {
  return openViewport(canvas, () => createRoutineScene(move), onFailure);
}
