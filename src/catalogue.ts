import { bridgeDefinition } from './bridge/definition.ts';
import { definitionFor } from './exercises/definition.ts';
import { content } from './exercises/content.ts';
import type { MovementId } from './exercises/movement.ts';

export const categories = [
  { name: 'Neck mobility', ids: [1, 2, 3] },
  { name: 'Shoulder mobility', ids: [4, 5, 6, 7, 8, 9, 10, 21] },
  { name: 'Spine and hip mobility', ids: [11, 12, 13, 14] },
  { name: 'Leg and ankle mobility', ids: [15, 16, 17, 18, 19] },
  { name: 'Core and glutes', ids: [20, 22] },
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

const catalogue = titles.map((title, index) => {
  const id = index + 1;
  const module = id === 22 ? { kind: 'bridge', instruction: bridgeDefinition } as const
    : { kind: 'catalogue', movement: id as MovementId, instruction: definitionFor(id as MovementId) } as const;
  const alternative = module.kind === 'catalogue' ? content[module.movement].alternative : undefined;
  return {
    id, title, ...module, alternative,
    availability: 'animated',
    interpretation: alternative ? 'needs confirmation' : 'interpreted',
    number: String(id).padStart(2, '0'),
  };
});

export const exerciseGroups = categories.map(({ name, ids }) => ({
  name,
  entries: catalogue.filter(({ id }) => ids.includes(id)),
}));

// Previous and Next follow the chart numbers, which can differ from the library grouping.
export const exercises = catalogue;

export type Exercise = typeof exercises[number];
