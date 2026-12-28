// The 55 movements as one list the checker can walk: 21 lessons, the bridge (lesson 22) and the routine moves.
import type { Group, Object3D, Scene } from 'three';
import { duration as bridgeDuration } from '../bridge/movement.ts';
import { bridgeSpacePose } from '../bridge/space-pose.ts';
import { createBridgeScene } from '../bridge/three-scene.ts';
import { cameraPresets } from '../bridge/three-view.ts';
import { exercisePose } from '../exercises/movement.ts';
import type { MovementId } from '../exercises/movement.ts';
import { presetsFor } from '../exercises/camera-presets.ts';
import { definitionFor } from '../exercises/definition.ts';
import type { Half, Pose, Vec } from '../exercises/rig.ts';
import { createCatalogueScene, createPoseScene } from '../exercises/three-scene.ts';
import { moves, routinePose, routineSceneId } from '../routine-moves/registry.ts';
import { createRoutineScene } from '../routine-moves/three-scene.ts';
import type { ViewPreset } from '../three/view.ts';
import { presetView } from '../three/view.ts';
import type { SceneFrame } from '../three/viewport.ts';

interface Model {
  scene: Scene;
  light: Parameters<typeof import('../three/viewport.ts').disposeScene>[1];
  update(frame: SceneFrame): unknown;
}

export interface Subject {
  key: string;
  name: string;
  /** Seconds for one loop. */
  duration: number;
  pose(progress: number): Pose;
  open(): { model: Model; root: Object3D; show(progress: number): void };
  /** The bridge's rig draws its own neck, hands and lengths. */
  bones: { upper: number; fore: number; thigh: number; shin: number; trunk: number } | undefined;
}

function opener(create: () => Model, preset: ViewPreset) {
  return () => {
    const model = create();
    const view = presetView(preset);
    let root: Object3D | undefined;
    for (const child of model.scene.children) if (child.children.some((mesh) => mesh.name === 'torso')) root = child as Group;
    if (!root) throw new Error('no instructor in the scene');
    return { model, root, show(progress: number) { model.update({ progress, view }); model.scene.updateMatrixWorld(true); } };
  };
}

const catalogueBones = { upper: 30, fore: 25, thigh: 43, shin: 41, trunk: 51 };

/** Any pose function as a subject (used by the tests with deliberately good and bad poses). */
export function poseSubject(key: string, seconds: number, pose: (p: number) => Pose, sceneId = routineSceneId): Subject {
  return { key, name: key, duration: seconds, pose, open: opener(() => createPoseScene(pose, sceneId), presetsFor(15)[0]), bones: catalogueBones };
}

// The bridge draws from its own metre-scale pose: head toward -x, face up, z across.
function bridgePose(p: number): Pose {
  const pose = bridgeSpacePose(p);
  const cm = ({ x, y, z }: { x: number; y: number; z: number }): Vec => [x * 100, y * 100, z * 100];
  const halves = pose.sides.map((side): Half => {
    const ankle = cm(side.ankle);
    return { arm: [cm(side.shoulder), cm(side.elbow), cm(side.wrist)], leg: [cm(side.hip), cm(side.knee), ankle], foot: [ankle[0] + 15, ankle[1] - 3, ankle[2]] };
  }) as [Half, Half];
  const shoulder = cm(pose.shoulder);
  return {
    halves, spine: [cm(pose.pelvis), cm(pose.waist), shoulder], crown: [shoulder[0] - 21, shoulder[1], 0], face: [0, 1, 0], floor: true,
    contacts: [[shoulder[0], 0, 0], ...halves.map(({ leg }): Vec => [leg[2][0], 0, leg[2][2]]), ...pose.lift === 0 ? [[pose.pelvis.x * 100, 0, 0] as Vec] : []],
    effort: cm(pose.pelvis),
  };
}

const lessons = Array.from({ length: 21 }, (_, i): Subject => {
  const id = i + 1 as MovementId, definition = definitionFor(id);
  return {
    key: String(id), name: `${id} ${definition.conventionalName}`, duration: definition.duration / 1000, pose: (p) => exercisePose(id, p),
    open: opener(() => createCatalogueScene(id), presetsFor(id)[0]), bones: catalogueBones,
  };
});

const bridge: Subject = {
  key: '22', name: '22 Glute Bridge', duration: bridgeDuration / 1000, pose: bridgePose,
  open: opener(createBridgeScene, cameraPresets[0]), bones: undefined,
};

const routine = Object.values(moves).map((move): Subject => ({
  key: move.key, name: move.key, duration: move.duration / 1000, pose: (p) => routinePose(move, p),
  open: opener(() => createRoutineScene(move), move.views[0]), bones: catalogueBones,
}));

export const subjects: readonly Subject[] = [...lessons, bridge, ...routine];
