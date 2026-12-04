export interface InstructionStep {
  label: string;
  from: number;
  to: number;
  pose: number;
  cues: readonly string[];
  spoken: string;
  playSpoken?: string;
  highlight?: 'contacts' | 'effort' | 'alignment';
}

export interface TechniqueCheckpoint {
  label: string;
  time: number;
}

interface TechniqueExample<Angle, Variant> {
  id: Variant;
  label: string;
  explanation: string;
  comparison?: { angle: Angle; time: number };
}

export interface Instruction<Angle extends string, Variant extends string> {
  conventionalName: string;
  purpose: string;
  equipment: string;
  safety: string;
  reviewStatus: 'provisional' | 'professionally reviewed';
  duration: number;
  steps: readonly InstructionStep[];
  checkpoints: readonly TechniqueCheckpoint[];
  phases: readonly { label: string; start: number; cue: string; spoken?: string }[];
  angles: readonly { id: Angle; label: string }[];
  examples: readonly TechniqueExample<Angle, Variant>[];
  defaultAngle: Angle;
  defaultVariant: Variant;
  modification: { id: Variant; label: string; cue: string };
  details: readonly { label: string; text: string }[];
  dosage: string;
  references: readonly { title: string; url: string }[];
  rendererCapabilities: { kind: 'svg' | '3d' | 'media'; overlays: readonly Overlay[]; staticReason?: string };
}

export type Overlay = 'contacts' | 'alignment' | 'effort';
export interface RenderInstruction<Angle, Variant> {
  progress: number;
  angle: Angle;
  variant: Variant;
  overlay?: Overlay;
}

export function phaseAt<Phase extends { start: number }>(phases: readonly Phase[], time: number): Phase {
  return phases.findLast((phase) => time + 1e-8 >= phase.start) ?? phases[0];
}
