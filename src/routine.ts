// A movement written for this routine, or a lesson the app already teaches.
export type RoutineItem =
  | { name: string; cues: readonly [string] | readonly [string, string] | readonly [string, string, string]; caution?: string }
  | { lesson: number };

export type RoutineSection = { name: string; items: readonly RoutineItem[] };

const neck = 'Keep the movement small and comfortable. Stop if you feel dizzy or have pain, or symptoms in an arm.';

export const routine: readonly RoutineSection[] = [
  {
    name: 'Standing dynamic',
    items: [
      { name: 'Wrist circles', cues: ['Hold your arms out in front with your hands relaxed.', 'Make slow circles with your hands, then reverse.'] },
      { name: 'Elbow circles', cues: ['Place your fingertips on your shoulders.', 'Draw big, slow circles with your elbows, forward and then backward.'] },
      { name: 'Arm circles', cues: ['Stand tall with your arms out to the sides.', 'Swing your arms in slow circles, starting small, then reverse the direction.'] },
      { name: 'Arms-out rotations, one palm up and one down', cues: ['Hold both arms out to the sides.', 'Turn one palm up and the other down, then swap, rotating from the shoulders.'] },
      { name: 'Hip circles', cues: ['Stand with your feet shoulder-width apart and your hands on your hips.', 'Circle your hips as if spinning a hoop, then reverse.'] },
      { name: 'Neck circles', cues: ['Stand tall with your shoulders relaxed.', 'Slowly draw a small circle with your head, then reverse.'], caution: neck },
      { name: 'Standing ankle circles', cues: ['Balance on one leg, with a hand on a wall if you need it.', 'Lift the other foot and circle your ankle both ways.'] },
      { lesson: 15 },
      { lesson: 16 },
      { name: 'Kettlebell swing', cues: ['Stand with your feet wider than your hips and the kettlebell on the floor just in front of you.', 'Hinge at your hips to hike the bell back, then drive your hips forward so it swings to chest height.', 'Let it fall back and hinge again, keeping your back flat.'] },
      { name: 'Deep squat hip rotation', cues: ['Sink into a deep squat with your feet turned slightly out.', 'Let your knees tip gently toward each other and back, using a support for balance if you need it.'] },
      { name: 'Prying squat with weight shifts', cues: ['Sink into a deep squat and press your elbows against the inside of your knees.', 'Push your knees gently outward, then shift your weight from one leg to the other.'] },
      { name: 'Plate around the world', cues: ['Hold a weight plate in front of your chest with both hands.', 'Circle it slowly around your body, keeping your hips and feet still.', 'Reverse the direction.'] },
    ],
  },
  {
    name: 'Standing stretches and lunges',
    items: [
      { name: 'Wrist stretches, three ways', cues: ['Arm out with the palm up: gently pull the fingers down with your other hand.', 'Palm down: gently pull the back of the hand and fingers down.', 'Palm facing in: gently draw the thumb back toward you.'] },
      { name: 'Cross-body shoulder stretch', cues: ['Bring one arm across your chest.', 'Hold it with your other hand and draw it gently toward you.'] },
      { name: 'Overhead triceps stretch', cues: ['Raise one elbow beside your head and let your hand rest behind your neck.', 'Use your other hand to ease the elbow gently back.'] },
      { name: 'Neck stretches in four directions', cues: ['Tip one ear toward its shoulder, then the other ear.', 'Lower your chin toward your chest, then look up slightly.'], caution: neck },
      { name: 'Low lunge hip flexor stretch', cues: ['Step one foot forward into a long lunge. Your back knee can stay lifted or rest on the mat.', 'Tuck your pelvis slightly and move your hips gently forward.', 'Repeat on the other side.'] },
      { name: 'Half-kneeling ankle stretch', cues: ['Kneel on one knee with the other foot flat in front of you.', 'Keep that heel down and move the knee forward over your toes.', 'Repeat on the other side.'] },
      { name: 'World’s greatest stretch', cues: ['Step into a deep lunge and place both hands on the floor inside your front foot.', 'Turn your chest toward the front knee and reach that arm up.', 'Return and repeat on the other side.'] },
      { name: 'Standing forward fold', cues: ['Stand with your feet hip-width apart and your knees straight.', 'Hinge at your hips and reach toward the floor as far as is comfortable, letting your head hang.'] },
      { name: 'Toes-in hamstring hinge', cues: ['Stand with your toes turned slightly inward and push your hips back.', 'Hinge forward with a flat back until you feel a stretch behind your thighs.'] },
      { name: 'Single-leg airplane', cues: ['Balance on one leg and hinge forward, lifting the other leg behind you.', 'Turn your chest to one side with your arms out like wings, then return.'] },
    ],
  },
  {
    name: 'Mat',
    items: [
      { name: 'Lying leg raise and knee-to-chest pull', cues: ['Lie on your back and raise one straight leg.', 'Bend it, pull the knee toward your chest, then lower the leg.'] },
      { name: 'Lying cross-body knee pull', cues: ['From the knee-to-chest position, draw the knee across your body toward the opposite side.', 'Keep both shoulders resting on the mat.'] },
      { name: 'Figure-four stretch', cues: ['Lie on your back with your knees bent and cross one ankle over the opposite knee.', 'Pull the lower thigh toward your chest.'] },
      { lesson: 22 },
      { name: 'Windshield wipers, bent knees', cues: ['Lie on your back with your hips and knees bent at right angles and your thighs upright.', 'Slowly drop both knees to one side, then the other, keeping your shoulders down.'] },
      { name: 'Windshield wipers, straight legs', cues: ['Lie on your back with both legs straight and pointing up.', 'Slowly lower them a small way to one side, then the other.'] },
      { name: 'Butterfly stretch', cues: ['Sit with the soles of your feet together and your knees out to the sides.', 'Sit tall and let your knees sink, or gently flap them up and down.'] },
      { name: '90/90 hip switch', cues: ['Sit with both knees bent at right angles, one leg in front and one to the side.', 'Rotate your knees over to switch the legs, staying tall.'] },
      { name: '90/90 hip lift-off', cues: ['Sit in the 90/90 position with your hands on the floor.', 'Lift one shin slightly off the mat using your hip, then lower it.'] },
      { lesson: 20 },
      { lesson: 12 },
      { name: 'Kneeling side bend', cues: ['Sit on your calves with your hips shifted to one side.', 'Raise the arm on the opposite side and lean sideways.'] },
      { name: 'Reclined hero pose', cues: ['Kneel and sit back onto your calves.', 'Lean back slowly onto your hands or forearms as far as is comfortable.'], caution: 'Come out of the position if your knees or lower back hurt.' },
      { name: 'Child’s pose to cobra flow', cues: ['Sit back on your calves with your arms stretched forward.', 'Glide your chest forward and low, then lift it into a gentle cobra.', 'Push your hips back to return to the start.'] },
      { lesson: 9 },
    ],
  },
];
