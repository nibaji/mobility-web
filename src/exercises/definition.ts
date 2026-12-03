import type { Instruction, InstructionStep } from '../instruction/definition.ts';
import { content } from './content.ts';
import type { Example, MovementId, View } from './movement.ts';

const viewLabels: Record<View,string> = { front: 'Front view', side: 'Side view', overhead: 'Overhead view', rear: 'Rear-oblique view' };

export function definitionFor(id: MovementId): Instruction<View,Example> {
  const item = content[id];
  const { beats, name, setup, purpose, equipment, views, easier, sources, alignment, sensation, mistake, staticReason } = item;
  const duration = 2500*beats.length;
  const span = duration / beats.length;
  const steps: InstructionStep[] = [
    { label: 'Set up', from: 0, to: 0, pose: 0, cues: setup, spoken: setup.join(' '), highlight: 'contacts' },
    ...beats.map(([label,cue,pose], index): InstructionStep => ({
      label, from: index*span, to: (index+1)*span, pose: pose*duration,
      cues: [cue], spoken: cue, highlight: 'alignment',
    })),
  ];
  return {
    conventionalName: name, equipment, purpose,
    safety: item.safety ?? 'Stay in a comfortable range. Stop if you feel pain.',
    reviewStatus: 'provisional', duration,
    steps,
    checkpoints: [
      { label: 'Starting position', time: 0 },
      ...beats.flatMap(([label,,pose],index) => {
        const from = index * span;
        const main = pose*duration;
        return staticReason ? [{ label, time: main }] : [
          { label: `${label} · early`, time: from + (main-from)/2 },
          { label, time: main },
          ...((index+1)*span > main ? [{ label: `${label} · late`, time: main + ((index+1)*span-main)/2 }] : []),
        ];
      }),
      { label: 'Finish', time: duration },
    ],
    phases: beats.map(([label,cue],index) => ({ label, cue, spoken: label + '.', start: index*span })),
    angles: views.map(id => ({ id, label: viewLabels[id] })),
    defaultAngle: views[0], defaultVariant: 'standard',
    examples: [
      { id: 'standard', label: 'Standard', explanation: alignment },
      { id: 'mistake', label: mistake[0], explanation: mistake[1], comparison: { angle: mistake[3] ?? views[0], time: mistake[2]*duration } },
      { id: 'partial', label: 'Smaller range', explanation: easier },
    ],
    modification: { id: 'partial', label: 'Smaller range', cue: easier },
    details: [
      { label: 'Starting position', text: setup.join(' ') },
      { label: 'What moves and what stays still', text: alignment },
      { label: 'Effort and relaxation', text: sensation },
      { label: 'Breathing', text: 'Breathe normally throughout. Slow down if you find yourself holding your breath.' },
      { label: 'Common mistake and correction', text: mistake[1] },
      ...(item.alternative ? [{ label: 'Chart interpretation', text: item.alternative }] : []),
    ],
    dosage: 'Learn the positions first. Then try one short set of a few slow, comfortable repetitions on each applicable side. The playback pace is for instruction.',
    references: sources,
    rendererCapabilities: { kind: 'svg', overlays: ['contacts','alignment'], staticReason },
  };
}
