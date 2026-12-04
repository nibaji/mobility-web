export interface GuidedStep {
  label: string;
  start: number;
  pose: number;
  cues: readonly string[];
}

export interface GuidedInstruction {
  conventionalName: string;
  purpose: string;
  equipment: string;
  safety: string;
  reviewStatus: 'provisional' | 'professionally reviewed';
  duration: number;
  steps: readonly GuidedStep[];
  checkpoints: readonly { label: string; time: number }[];
  details: readonly { label: string; text: string }[];
  dosage: string;
  references: readonly { title: string; url: string }[];
}

export function activeStep(instruction: GuidedInstruction, progress: number) {
  const elapsed = progress * instruction.duration;
  return Math.max(0, instruction.steps.findLastIndex(({ start }) => elapsed >= start));
}
