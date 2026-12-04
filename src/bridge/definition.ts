import type { Instruction } from '../instruction/definition.ts';
import { duration, tempo } from './movement.ts';
import type { Angle, Variant } from './movement.ts';

const holdStart = tempo.lift;
const lowerStart = holdStart + tempo.hold;
const resetStart = lowerStart + tempo.lower;

export const bridgeDefinition: Instruction<Angle, Variant> = {
  conventionalName: 'Glute Bridge',
  purpose: 'Learn to lift your hips using your buttock muscles while your feet and upper body stay supported.',
  equipment: 'A firm floor. A mat is optional.',
  safety: 'Use a comfortable range. Stop if the movement causes pain.',
  reviewStatus: 'provisional',
  duration,
  defaultAngle: 'side',
  defaultVariant: 'standard',
  rendererCapabilities: { kind: 'svg', overlays: ['contacts', 'alignment', 'effort'] },
  angles: [{ id: 'side', label: 'Side view' }, { id: 'feet', label: 'Foot-end view' }],
  steps: [
    { label: 'Set up', from: 0, to: 0, pose: 0,
      cues: ['Lie on your back. Bend your knees and put both feet flat.', 'Rest your head and shoulders. Put your palms down beside your hips.'],
      spoken: 'Bend your knees and put both feet flat. Rest your head and shoulders, with palms beside your hips.',
      highlight: 'contacts' },
    { label: 'Lift your hips', from: 0, to: holdStart, pose: 1000,
      cues: ['Gently squeeze your buttocks, then press through both feet to lift your hips.'],
      spoken: 'Gently squeeze your buttocks and press through both feet to lift your hips.',
      playSpoken: 'Lift gently.',
      highlight: 'effort' },
    { label: 'Hold briefly', from: holdStart, to: lowerStart, pose: 2300,
      cues: ['Keep a gentle squeeze in your buttocks and breathe normally.', 'At a comfortable height, your shoulders, hips and knees are roughly in line.'],
      spoken: 'Hold a gentle squeeze and keep breathing.',
      playSpoken: 'Hold.',
      highlight: 'alignment' },
    { label: 'Lower and settle', from: lowerStart, to: duration, pose: resetStart,
      cues: ['Lower slowly until your hips touch down. Take a moment to reset.'],
      spoken: 'Lower your hips slowly. Let them settle on the mat.',
      playSpoken: 'Lower slowly.',
      highlight: 'contacts' },
  ],
  phases: [
    { start: 0, label: 'Lift', cue: 'Squeeze gently and lift your hips.', spoken: 'Lift gently.' },
    { start: holdStart, label: 'Hold', cue: 'Hold briefly and keep breathing.' },
    { start: lowerStart, label: 'Lower', cue: 'Lower your hips slowly.', spoken: 'Lower slowly.' },
    { start: resetStart, label: 'Reset', cue: 'Let your hips settle.' },
  ],
  checkpoints: [
    { time: 0, label: 'Start' }, { time: 500, label: 'Early lift' },
    { time: 1000, label: 'Halfway up' }, { time: 2300, label: 'Top hold' },
    { time: 4000, label: 'Halfway down' }, { time: 5400, label: 'Return to mat' },
  ],
  examples: [
    { id: 'standard', label: 'Standard', explanation: 'Keep both feet planted. Stop at a comfortable height with your hips, shoulders and knees roughly in line.' },
    { id: 'arch', label: 'Low-back arch', explanation: 'Try a smaller lift if your ribs flare or your lower back arches as you rise.', comparison: { angle: 'side', time: 2300 } },
    { id: 'knee-drift', label: 'Knees inward', explanation: 'Let each knee follow the direction of its foot. The foot-end view shows what inward drift looks like.', comparison: { angle: 'feet', time: 2300 } },
    { id: 'partial', label: 'Smaller lift', explanation: 'Lift just a little off the mat and lower slowly. Increase the height when you can do so comfortably.' },
  ],
  modification: { id: 'partial', label: 'Smaller lift', cue: 'Lift a little off the mat. A comfortable, controlled lift is enough.' },
  details: [
    { label: 'Starting position and contacts', text: 'Keep your head, backs of your shoulders, arms and feet supported. Let your arms rest comfortably straight alongside you, with hands outside your hips. Adjust your feet until both soles can stay flat.' },
    { label: 'What moves and what stays still', text: 'Your hips and lower trunk rise as your knees gradually open. Your feet, head and shoulder support stay in place. Keep your knees tracking with your feet and your hips level.' },
    { label: 'What you may feel', text: 'Expect effort around your buttocks. The backs of your thighs and your abdomen may also help. Let your neck and shoulders rest. The highlight shows where to direct your effort.' },
    { label: 'Breathing and resetting', text: 'Keep breathing comfortably. You can breathe out as you lift and in as you lower. During slow learning reps, ease the squeeze briefly once your hips are back on the mat.' },
  ],
  dosage: 'Try 1 set of 5 slow repetitions as a starting point. The demo uses 2 seconds to lift, 1 to hold, 2 to lower and 1 to reset.',
  references: [
    { title: 'North Tees and Hartlepool NHS · Glute bridge', url: 'https://www.nth.nhs.uk/resources/lower-limb-exercise-and-education/' },
    { title: 'NASM · Floor bridge', url: 'https://www.nasm.org/resource-center/exercise-library/floor-bridge' },
    { title: 'Mayo Clinic · Bridge', url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851' },
    { title: 'UC Irvine · Back exercises', url: 'https://dev.ehs.uci.edu/safety/ergo-program/_pdf/stretching-guides/back-stretches.pdf#page=3' },
    { title: 'Ascension · The bridge exercise', url: 'https://phl.ascension.org/orthopedics/management/bridge-exercise' },
  ],
};
