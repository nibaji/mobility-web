import { exercises } from './catalogue.ts';
import { videoReferences } from './video-references.ts';
import { routineVideos } from './routine-videos.ts';
import type { RoutineVideo } from './routine-videos.ts';
import { cameraPresets as bridgePresets } from './bridge/three-view.ts';
import type { Overlay } from './instruction/definition';
import type { GuidedInstruction } from './instruction/guided-definition';
import type { ViewportLoader } from './instruction/GuidedViewport';
import { presetsFor } from './exercises/camera-presets.ts';
import { routine } from './routine.ts';
import { powerlifting } from './powerlifting.ts';
import type { RoutineItem, RoutineSection } from './routine.ts';
import { moves, routinePose } from './routine-moves/registry.ts';
import type { RoutineMove } from './routine-moves/registry.ts';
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
  video?: RoutineVideo;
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

// A written move with a registered pose plays its steps evenly through one loop of the move.
function moveThree(item: Extract<RoutineItem, { name: string }>, move: RoutineMove): RoutineThree {
  const { duration } = move;
  const span = duration / item.cues.length;
  const steps = item.cues.map((cue, index) => ({
    label: `Step ${index + 1}`, start: index ? index * span : 0, pose: index * span + span / 2, cues: [cue],
  }));
  const setup = routinePose(move, 0);
  const equipment = [setup.floor && 'Mat', setup.held && (setup.held.kind === 'plate' ? 'Weight plate' : 'Kettlebell')]
    .filter(Boolean).join(', ') || 'None';
  const instruction: GuidedInstruction = {
    conventionalName: item.name, purpose: item.purpose, equipment,
    safety: item.caution ?? 'Stay in a comfortable range. Stop if you feel pain.',
    reviewStatus: 'provisional', duration, steps,
    checkpoints: [{ label: 'Starting position', time: 0 }, ...steps.map(({ label, pose }) => ({ label, time: pose })),
      { label: 'Finish', time: duration }],
    details: [{ label: 'What it targets', text: item.targets }],
    dosage: 'The playback pace is for instruction. Keep every repetition slow and comfortable.',
    references: [],
  };
  return { instruction, presets: move.views, guides, load: async () => {
    const { openRoutineScene } = await import('./routine-moves/three-scene');
    return (canvas, fail) => openRoutineScene(move, canvas, fail);
  } };
}

function withVideo(entry: RoutineEntry): RoutineEntry {
  const lesson = entry.lesson === undefined ? undefined : videoReferences[entry.lesson];
  return { ...entry, video: lesson
    ? { url: lesson.url, title: lesson.title, source: lesson.publisher, note: lesson.note }
    : routineVideos[entry.key] };
}

const galleryGroups = (sections: readonly RoutineSection[]): readonly RoutineGroup[] => sections.map(({ name, items }) => ({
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
    const key = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const move = moves[key];
    return { key, name: item.name, purpose: item.purpose, targets: item.targets, steps: item.cues, caution: item.caution,
      ...move && { preview: `/previews/routine-${key}.png`, three: moveThree(item, move) } };
  }).map(withVideo),
}));

export const routineGroups = galleryGroups(routine);
/** One group per tab, in the order of `liftTabs`. */
export const powerliftingGroups = galleryGroups(powerlifting);
