import { exercises } from './catalogue.ts';
import { cameraPresets as bridgePresets } from './bridge/three-view.ts';
import type { Overlay } from './instruction/definition';
import type { GuidedInstruction } from './instruction/guided-definition';
import type { ViewportLoader } from './instruction/GuidedViewport';
import { presetsFor } from './exercises/camera-presets.ts';
import { routine } from './routine.ts';
import type { ViewPreset } from './three/view';

// What the gallery needs to show a movement in 3D.
export interface RoutineThree {
  instruction: GuidedInstruction;
  presets: readonly [ViewPreset, ...ViewPreset[]];
  guides: readonly Overlay[];
  load: ViewportLoader;
}

export interface RoutineEntry {
  key: string;
  name: string;
  purpose: string;
  targets: string;
  steps: readonly string[];
  caution?: string;
  lesson?: number;
  preview?: string;
  three?: RoutineThree;
}

export interface RoutineGroup { name: string; entries: readonly RoutineEntry[] }

const guides = ['contacts', 'alignment', 'effort'] as const satisfies readonly Overlay[];
const threeCache = new Map<number, RoutineThree>();

function lessonThree(id: number): RoutineThree {
  const cached = threeCache.get(id);
  if (cached) return cached;
  const exercise = exercises.find((entry) => entry.id === id);
  if (!exercise) throw new Error(`Routine refers to missing exercise ${id}`);
  const three: RoutineThree = exercise.kind === 'bridge'
    ? { instruction: exercise.instruction, presets: bridgePresets, guides,
      load: async () => (await import('./bridge/three-scene')).openBridgeScene }
    : { instruction: exercise.instruction, presets: presetsFor(exercise.movement), guides,
      load: async () => {
        const { openExerciseScene } = await import('./exercises/three-scene');
        return (canvas, fail) => openExerciseScene(exercise.movement, canvas, fail);
      } };
  threeCache.set(id, three);
  return three;
}

export const routineGroups: readonly RoutineGroup[] = routine.map(({ name, items }) => ({
  name,
  entries: items.map((item): RoutineEntry => {
    if ('lesson' in item) {
      const exercise = exercises.find((entry) => entry.id === item.lesson)!;
      const three = lessonThree(item.lesson);
      return {
        key: `lesson-${item.lesson}`, name: three.instruction.conventionalName, purpose: three.instruction.purpose,
        targets: item.targets, lesson: item.lesson, preview: `/previews/${exercise.number}.png`, three,
        steps: three.instruction.steps.flatMap(({ label, cues }) => cues.map((cue, index) => index === 0 ? `${label}. ${cue}` : cue)),
        caution: three.instruction.safety,
      };
    }
    return { key: item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: item.name, purpose: item.purpose,
      targets: item.targets, steps: item.cues, caution: item.caution };
  }),
}));
