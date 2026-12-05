import type { GuidedInstruction } from '../instruction/guided-definition.ts';
import { duration, tempo } from './movement.ts';

const holdStart = tempo.lift;
const lowerStart = holdStart + tempo.hold;
const resetStart = lowerStart + tempo.lower;

export const bridgeDefinition: GuidedInstruction = {
  conventionalName: 'Glute Bridge',
  purpose: 'Learn to lift your hips using your buttock muscles while your feet and upper body stay supported.',
  equipment: 'A firm floor. A mat is optional.',
  safety: 'Use a comfortable range. Stop if the movement causes pain.',
  reviewStatus: 'provisional',
  duration,
  steps: [
    { label: 'Set up', start: 0, pose: 0,
      cues: ['Lie on your back. Bend your knees and put both feet flat.', 'Rest your head and shoulders. Put your palms down beside your hips.'],
    },
    { label: 'Lift your hips', start: Number.EPSILON, pose: 1000,
      cues: ['Gently squeeze your buttocks, then press through both feet to lift your hips.'],
    },
    { label: 'Hold briefly', start: holdStart, pose: 2300,
      cues: ['Keep a gentle squeeze in your buttocks and breathe normally.', 'At a comfortable height, your shoulders, hips and knees are roughly in line.'],
    },
    { label: 'Lower and settle', start: lowerStart, pose: resetStart,
      cues: ['Lower slowly until your hips touch down. Take a moment to reset.'],
    },
  ],
  checkpoints: [
    { time: 0, label: 'Start' }, { time: 500, label: 'Early lift' },
    { time: 1000, label: 'Halfway up' }, { time: 2300, label: 'Top hold' },
    { time: 4000, label: 'Halfway down' }, { time: 5400, label: 'Return to mat' },
  ],
  details: [
    { label: 'Starting position and contacts', text: 'Keep your head, backs of your shoulders, arms and feet supported. Let your arms rest comfortably straight alongside you, with hands outside your hips. Adjust your feet until both soles can stay flat.' },
    { label: 'What moves and what stays still', text: 'Your hips and lower trunk rise as your knees straighten slightly. Your feet, head and shoulder support stay in place. Keep your knees tracking with your feet and your hips level.' },
    { label: 'What you may feel', text: 'Expect effort around your buttocks. The backs of your thighs and your abdomen may also help. Let your neck and shoulders rest. Use the Effort guide to see where to direct your effort.' },
    { label: 'Breathing and resetting', text: 'Keep breathing comfortably. You can breathe out as you lift and in as you lower. During slow learning reps, ease the squeeze briefly once your hips are back on the mat.' },
  ],
  dosage: 'Try 1 set of 5 slow repetitions as a starting point. The demo uses 2 seconds to lift, 1 to hold, 2 to lower and 1 to reset.',
  references: [
    { title: 'North Tees and Hartlepool NHS · Glute bridge', url: 'https://www.nth.nhs.uk/resources/lower-limb-exercise-and-education/' },
    { title: 'NASM · Floor bridge', url: 'https://www.nasm.org/resource-center/exercise-library/floor-bridge' },
    { title: 'Mayo Clinic · Bridge', url: 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851' },
    { title: 'UC Irvine · Back exercises', url: 'https://ehs.uci.edu/safety/ergo-program/_pdf/stretching-guides/back-stretches.pdf#page=3' },
    { title: 'Ascension · The bridge exercise', url: 'https://phl.ascension.org/orthopedics/management/bridge-exercise' },
  ],
};
