import type { GuidedInstruction } from '../instruction/guided-definition.ts';
import { content } from './content.ts';
import type { MovementId } from './movement.ts';

export function definitionFor(id: MovementId): GuidedInstruction {
  const item = content[id];
  const { beats, name, setup, purpose, equipment, sources, alignment, sensation } = item;
  const duration = 1000 * (item.pace ?? 2.5) * beats.length;
  const span = duration / beats.length;
  const checkpoints = [{ label: 'Starting position', time: 0 }];
  for (const [index, [label, , pose]] of beats.entries()) {
    const time = pose * duration;
    const previous = (beats[index - 1]?.[2] ?? 0) * duration;
    const next = (beats[index + 1]?.[2] ?? 1) * duration;
    const early = Math.max(index * span, time - (time - previous) * .4);
    const late = Math.min((index + 1) * span, time + (next - time) * .4);
    if (early < time) checkpoints.push({ label: `${label} · early`, time: early });
    checkpoints.push({ label, time });
    if (late > time) checkpoints.push({ label: `${label} · return`, time: late });
  }
  checkpoints.push({ label: 'Finish', time: duration });
  return {
    conventionalName: name, equipment, purpose,
    safety: item.safety ?? 'Stay in a comfortable range. Stop if you feel pain.',
    reviewStatus: 'provisional', duration,
    steps: [
      { label: 'Set up', start: 0, pose: 0, cues: setup },
      ...beats.map(([label, cue, pose], index) => ({
        label, start: index ? Math.max(index * span, beats[index - 1][2] * duration + 10) : Number.EPSILON, pose: pose * duration, cues: [cue],
      })),
    ],
    checkpoints,
    details: [
      { label: 'Starting position', text: setup.join(' ') },
      { label: 'What moves and what stays still', text: alignment },
      { label: 'Effort and relaxation', text: sensation },
      { label: 'Breathing', text: 'Breathe normally throughout. Slow down if you find yourself holding your breath.' },
    ],
    dosage: 'Learn the positions first. Then try one short set of a few slow, comfortable repetitions on each applicable side. The playback pace is for instruction.',
    references: sources,
  };
}
