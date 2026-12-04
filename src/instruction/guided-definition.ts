import type { Instruction } from './definition.ts';

export interface GuidedStep {
  label: string;
  start: number;
  pose: number;
  cues: readonly string[];
}

export interface GuidedInstruction extends Pick<Instruction<string, string>,
  'conventionalName' | 'purpose' | 'equipment' | 'safety' | 'reviewStatus' |
  'duration' | 'checkpoints' | 'details' | 'dosage' | 'references'> {
  steps: readonly GuidedStep[];
}

export function activeStep(instruction: GuidedInstruction, progress: number) {
  const elapsed = progress * instruction.duration;
  return Math.max(0, instruction.steps.findLastIndex(({ start }) => elapsed >= start));
}
