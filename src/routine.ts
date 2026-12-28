// A movement written for this routine, or a lesson the app already teaches.
export type RoutineItem =
  | { name: string; purpose: string; targets: string; cues: readonly [string] | readonly [string, string] | readonly [string, string, string]; caution?: string }
  | { lesson: number; targets: string };

export type RoutineSection = { name: string; items: readonly RoutineItem[] };

const neck = 'Keep the movement small and comfortable. Stop if you feel dizzy or have pain, or symptoms in an arm.';

export const routine: readonly RoutineSection[] = [
  {
    name: 'Standing dynamic',
    items: [
      { name: 'Wrist circles', purpose: 'Warm up the wrists before gripping, pressing or hanging.', targets: 'Wrist joints and the muscles of the forearm.', cues: ['Hold your arms out in front with your hands relaxed.', 'Make slow circles with your hands, then reverse.'] },
      { name: 'Elbow circles', purpose: 'Loosen the shoulders before pressing or overhead work.', targets: 'Shoulder joints and the muscles around the shoulder blades.', cues: ['Place your fingertips on your shoulders.', 'Draw big, slow circles with your elbows, forward and then backward.'] },
      { name: 'Arm circles', purpose: 'Warm up the shoulders through a wide, easy range.', targets: 'Shoulder joints, chest and upper-back muscles.', cues: ['Stand tall with your arms out to the sides.', 'Swing your arms in slow circles, starting small, then reverse the direction.'] },
      { name: 'Opposite arm circles', purpose: 'Warm up both shoulders while each arm moves in its own direction.', targets: 'Shoulder joints, upper back and chest, and coordination between the two sides.', cues: ['Stand tall with your arms long by your sides.', 'Circle one arm forwards while the other circles backwards, beside your body.', 'Swap the directions.'] },
      { name: 'Hip circles', purpose: 'Loosen the hips and lower back before squatting or hinging.', targets: 'Hip joints, glutes and the muscles around the pelvis and lower back.', cues: ['Stand with your feet shoulder-width apart and your hands on your hips.', 'Circle your hips as if spinning a hoop, then reverse.'] },
      { name: 'Neck circles', purpose: 'Ease the neck through a small, full circle.', targets: 'Muscles on all sides of the neck.', cues: ['Stand tall with your shoulders relaxed.', 'Slowly draw a small circle with your head, then reverse.'], caution: neck },
      { name: 'Standing ankle circles', purpose: 'Warm up the ankles before squatting and lunging.', targets: 'Ankle joints and the muscles of the lower leg.', cues: ['Balance on one leg, with a hand on a wall if you need it.', 'Lift the other foot and circle your ankle both ways.'] },
      { lesson: 15, targets: 'Hip joint, hip flexors and glutes.' },
      { lesson: 16, targets: 'Hip joint, inner thighs and outer hip muscles.' },
      { name: 'Kettlebell swing', purpose: 'Practise the hip hinge with a light, quick rhythm to warm up for hinging and squatting.', targets: 'Glutes, hamstrings and the muscles along the back.', cues: ['Stand with your feet wider than your hips and the kettlebell on the floor just in front of you.', 'Hinge at your hips to hike the bell back, then drive your hips forward so it swings to chest height.', 'Let it fall back and hinge again, keeping your back flat.'] },
      { name: 'Deep squat hip rotation', purpose: 'Work inward hip rotation one side at a time in a deep squat.', targets: 'Hip joints, glutes and inner thighs.', cues: ['Sink into a deep squat with your feet wide and turned slightly out.', 'Turn one hip inward until that knee touches the floor, then bring it back up.', 'Repeat with the other leg.'] },
      { name: 'Prying squat with weight shifts', purpose: 'Open the hips in a deep squat and practise shifting weight from side to side.', targets: 'Hips, inner thighs, glutes and ankles.', cues: ['Sink into a deep squat and press your elbows against the inside of your knees.', 'Push your knees gently outward, then shift your weight from one leg to the other.'] },
      { name: 'Plate around the world', purpose: 'Warm up the shoulders, upper back and trunk with a light weight.', targets: 'Shoulders, upper back and the trunk muscles that resist leaning.', cues: ['Hold a weight plate in front of your face with both hands.', 'Circle it slowly around your head, passing behind your neck, with your hips and feet still.', 'Reverse the direction.'] },
    ],
  },
  {
    name: 'Standing stretches and lunges',
    items: [
      { name: 'Wrist stretches, three ways', purpose: 'Ease tightness in the wrists and forearms after gripping.', targets: 'Forearm muscles that bend and straighten the wrist, and the thumb side of the wrist.', cues: ['Arm out with the palm up: gently pull the fingers down with your other hand.', 'Palm down: gently pull the back of the hand and fingers down.', 'Palm facing in, thumb up: hook your fingers over the thumb and gently draw it back toward you.'] },
      { name: 'Cross-body shoulder stretch', purpose: 'Stretch the back of the shoulder.', targets: 'The back of the shoulder and the muscles around the shoulder blade.', cues: ['Bring one arm across your chest.', 'Hold it with your other hand and draw it gently toward you.'] },
      { name: 'Overhead triceps stretch', purpose: 'Stretch the back of the upper arm and the side of the upper back.', targets: 'Triceps and the muscles at the side of the upper back.', cues: ['Raise one elbow beside your head and let your hand rest behind your neck.', 'Cup the elbow with your other hand and ease it gently back.'] },
      { name: 'Neck stretches in four directions', purpose: 'Stretch the neck muscles at the sides, front and back.', targets: 'Muscles on all sides of the neck.', cues: ['Tip one ear toward its shoulder, then the other ear.', 'Lower your chin toward your chest, then look up slightly.'], caution: neck },
      { name: 'Low lunge hip flexor stretch', purpose: 'Stretch the front of the hip.', targets: 'Hip flexors and the front of the thigh.', cues: ['Step one foot well back into a long lunge, front shin upright and back knee off the floor.', 'Tuck your pelvis slightly and move your hips gently down and forward.', 'Repeat on the other side.'] },
      { name: 'Half-kneeling ankle stretch', purpose: 'Practise the ankle bend that squat depth relies on.', targets: 'Ankle joint and the calf muscles.', cues: ['Kneel on one knee with the other foot flat in front of you.', 'Keep that heel down and move the knee forward over your toes.', 'Repeat on the other side.'] },
      { name: 'World’s greatest stretch', purpose: 'Combine a hip stretch, a hamstring stretch and an upper-back twist in one movement.', targets: 'Hips, hamstrings, inner thighs and the upper back.', cues: ['Step one foot well back into a long, deep lunge and place both hands on the floor inside your front foot.', 'Turn your chest toward the front knee and reach that arm up.', 'Return and repeat on the other side.'] },
      { name: 'Standing forward fold', purpose: 'Stretch the backs of the legs and the lower back.', targets: 'Hamstrings, calves and the muscles along the lower back.', cues: ['Stand with your feet hip-width apart and your knees straight.', 'Hinge at your hips and reach toward the floor as far as is comfortable, letting your head hang.'] },
      { name: 'Toes-in hamstring hinge', purpose: 'Stretch the hamstrings with the hips turned slightly inward.', targets: 'Hamstrings and the outer hips.', cues: ['Stand with your toes turned slightly inward and push your hips back.', 'Hinge forward with a flat back until you feel a stretch behind your thighs.'] },
      { name: 'Single-leg airplane', purpose: 'Practise balance and hip control while hinging and opening the hip.', targets: 'Glutes and hamstrings of the standing leg, hip stabilisers and the trunk.', cues: ['Balance on one leg and hinge forward with the other leg behind you and your arms out like wings.', 'Turn your hips and chest together to open toward the lifted leg, then turn them back down.', 'Repeat on the other leg.'] },
    ],
  },
  {
    name: 'Mat',
    items: [
      { name: 'Lying leg raise, knee pull and cross-over', purpose: 'Stretch the back of the leg, then the hip, glutes and lower back.', targets: 'Hamstrings, glutes and the outer hip.', cues: ['Lie on your back and raise one straight leg.', 'Bend it and pull the knee toward your chest with your hands.', 'Guide the knee across to the opposite side with your shoulders down, then return.'] },
      { name: 'Figure-four stretch', purpose: 'Stretch the glutes and the deep muscles at the back of the hip.', targets: 'Glutes and the deep hip rotators.', cues: ['Lie on your back with your knees bent and cross one ankle over the opposite knee.', 'Pull the lower thigh toward your chest.'] },
      { name: 'Figure-four hip rotation', purpose: 'Work inward rotation of the hip from the figure-four setup.', targets: 'The hip of the leg underneath.', cues: ['Keep the figure-four setup, with that lower foot resting on the floor.', 'Use the top ankle to press the other knee inward, letting that foot roll onto its inner edge, then let it return.', 'Repeat on the other side.'] },
      { lesson: 22, targets: 'Glutes, hamstrings and the muscles that straighten the hips.' },
      { name: 'Windshield wipers, bent knees', purpose: 'Gently rotate the hips and lower back.', targets: 'Hip rotators and the muscles around the lower back.', cues: ['Lie on your back with your hips and knees bent at right angles and your thighs upright.', 'Slowly drop both knees to one side, then the other, keeping your shoulders down.'] },
      { name: 'Windshield wipers, straight legs', purpose: 'Rotate the hips and lower back with straight legs, a harder version of the bent-knee drill.', targets: 'Hips, side trunk muscles and the lower back.', cues: ['Lie on your back with both legs straight and pointing up.', 'Slowly lower them a small way to one side, then the other.'] },
      { name: 'Butterfly stretch', purpose: 'Stretch the inner thighs and open the hips.', targets: 'Inner thigh muscles and the hips.', cues: ['Sit with the soles of your feet together and your knees out to the sides.', 'Sit tall and let your knees sink, or gently flap them up and down.'] },
      { name: '90/90 hip switch', purpose: 'Move the hips between turning in and turning out.', targets: 'Hip joints and the muscles that turn the thigh in and out.', cues: ['Sit with both knees bent at right angles, one leg in front and one to the side.', 'Rotate your knees over to switch the legs, staying tall.'] },
      { name: '90/90 hip lift-off', purpose: 'Build active control at the end of hip rotation.', targets: 'The muscles that turn the thigh in and out.', cues: ['Sit in the 90/90 position with your hands on the floor.', 'Lift one shin slightly off the mat using your hip, then lower it.'] },
      { lesson: 20, targets: 'Trunk muscles, glutes and the muscles along the spine.' },
      { lesson: 12, targets: 'The spine and the muscles along it.' },
      { name: 'Kneeling side bend', purpose: 'Stretch the side of the trunk.', targets: 'The side of the trunk, the lats and the muscles between the ribs.', cues: ['Sit on your calves with your hips shifted to one side.', 'Raise the arm on the opposite side and lean sideways.'] },
      { name: 'Reclined hero pose', purpose: 'Stretch the front of the thighs.', targets: 'Quadriceps, the front of the hips and the ankles.', cues: ['Kneel and sit back onto your calves.', 'Lean back slowly onto your hands or forearms as far as is comfortable.'], caution: 'Come out of the position if your knees or lower back hurt.' },
      { name: 'Child’s pose to cobra flow', purpose: 'Move the spine from rounded to extended and back.', targets: 'Spine, hips and the muscles along the back and front of the trunk.', cues: ['Sit back on your calves with your arms stretched forward.', 'Glide your chest forward and low, then lift it into a gentle cobra.', 'Push your hips back to return to the start.'] },
      { name: 'Wide-knee hip rocks', purpose: 'Move the hips through a hinge with the knees wide, for mobility more than a held stretch.', targets: 'Hip joints and inner thighs.', cues: ['Start in a child’s pose with your knees wide apart and your arms forward.', 'Move your hips forward over your knees, then back toward your heels.', 'Keep it rhythmic and stop short of pinching in the groin.'] },
      { lesson: 9, targets: 'Upper back, shoulder blades and the small muscles that rotate the shoulder.' },
    ],
  },
];
