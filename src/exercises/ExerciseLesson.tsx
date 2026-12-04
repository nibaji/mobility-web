import { useMemo } from 'react';
import type { GuidedInstruction } from '../instruction/guided-definition';
import { GuidedStudio } from '../instruction/GuidedStudio';
import type { Overlay } from '../instruction/definition';
import { presetsFor } from './camera-presets';
import type { MovementId } from './movement';

const guides = ['contacts', 'alignment', 'effort'] as const satisfies readonly Overlay[];

export function ExerciseLesson({ id, instruction }: { id: MovementId; instruction: GuidedInstruction }) {
  const presets = useMemo(() => presetsFor(id), [id]);
  const load = useMemo(() => async () => {
    const { openExerciseScene } = await import('./three-scene');
    return (canvas: HTMLCanvasElement, fail: () => void) => openExerciseScene(id, canvas, fail);
  }, [id]);
  return <GuidedStudio instruction={instruction} presets={presets} guides={guides} load={load} />;
}
