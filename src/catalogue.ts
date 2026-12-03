import { bridgeDefinition } from './bridge/definition';

export const categories = [
  { name: 'Neck & shoulders', range: [1, 8], description: 'Gentle movement for the neck and shoulder girdle.' },
  { name: 'Upper body & spine', range: [9, 12], description: 'Explore shoulder-blade control and spinal motion.' },
  { name: 'Hips & legs', range: [13, 19], description: 'Explore hip, knee and ankle movement.' },
  { name: 'Floor strength', range: [20, 22], description: 'Build control through grounded movements.' },
];

const titles = [
  'Wall or Lying Cervical Decompressions',
  'Neck Up and Down',
  'Neck Side-to-Side Rotation',
  'Forward Shoulder Circles',
  'Reverse Shoulder Circles',
  'Wand Rotation',
  'Hip Hold Wall Slides',
  'Wall Shoulder Mobility Drill',
  'Prone I/Y/T/W Raise',
  'Scapula Push-Up or Modified',
  'Kneeling Thoracic Rotation',
  'Cat and Camel',
  'Floor Multi Hips',
  'Scorpion',
  'Leg Front and Back Swing',
  'Standing Side-to-Side Leg Swing',
  'Knee Raise Lateral',
  'Ankle Circle (Clockwise and Anticlockwise)',
  'Standing Toes-to-Heels Rocks',
  'CNTL Limb Raise',
  'Floor Superman with External Rotation',
  'Floor Pelvic Thrusts',
];

const instructions = new Map([[22, bridgeDefinition]]);

const needsConfirmation = new Set([1, 6, 7, 8, 13, 17, 20, 21]);
export const exercises = titles.map((title, index) => {
  const id = index + 1;
  const instruction = instructions.get(id);
  const interpretation = needsConfirmation.has(id) ? 'needs confirmation' : 'interpreted';
  const status = instruction ? 'Prototype' : interpretation === 'needs confirmation' ? 'Interpretation pending' : 'Demo pending';
  return { id, title, status, interpretation, instruction, number: String(id).padStart(2, '0') };
});
