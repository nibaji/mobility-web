// The /powerlifting page: each tab's main lift first, then its accessories. Exercise names and
// general technique only; no loads, targets or personal notes belong here.
import type { RoutineSection } from './routine.ts';

export const powerlifting: readonly RoutineSection[] = [
  {
    name: 'Squat',
    items: [
      { name: 'Back squat', purpose: 'The squat: the first competition lift.', targets: 'Thighs, buttocks and the muscles that hold the trunk rigid.', cues: ['Set the bar high on the upper back, grip it and stand tall with your feet about shoulder width, toes turned slightly out.', 'Breathe in and brace, then bend hips and knees together, keeping the bar over the middle of your feet, until your hips are just below your knees.', 'Drive the floor away to stand up, knees following your toes.'] },
      { name: 'Seated leg curl', purpose: 'Strengthen the back of the thigh to support the squat.', targets: 'Hamstrings.', cues: ['Sit with your knees in line with the machine’s pivot and the pad behind your ankles.', 'Curl your heels down and back as far as is comfortable.', 'Let the pad return slowly.'] },
      { name: 'Standing calf raise and hold', purpose: 'Build the calves and ankle tendons.', targets: 'Calf muscles and Achilles tendons.', cues: ['Stand tall with your feet hip width apart.', 'Rise onto the balls of your feet and hold at the top.', 'Lower your heels slowly.'] },
      { name: 'Spanish squat hold', purpose: 'Load the front of the knee with an isometric hold.', targets: 'Front thigh muscles and the tendon below the kneecap.', cues: ['Loop a thick band around a post and behind your knees, then step back until it is tight.', 'Sit back with your shins upright and your trunk tall.', 'Hold, then stand up.'] },
      { name: 'Seated hip adduction', purpose: 'Strengthen the inner thighs for the bottom of the squat.', targets: 'Inner-thigh muscles.', cues: ['Sit with your back supported and the pads on the insides of your knees.', 'Squeeze your knees together.', 'Let them open slowly.'] },
      { name: 'Seated hip abduction', purpose: 'Strengthen the muscles that keep the knees tracking over the feet.', targets: 'Outer hip muscles.', cues: ['Sit with your back supported and the pads on the outsides of your knees.', 'Push your knees apart.', 'Bring them back slowly.'] },
    ],
  },
  {
    name: 'Bench',
    items: [
      { name: 'Paused bench press', purpose: 'The bench press as it is judged in competition, with the bar still on the chest.', targets: 'Chest, front of the shoulders and triceps.', cues: ['Lie with your eyes under the bar, shoulder blades back and down, and feet flat on the floor.', 'Lower the bar under control to your lower chest and hold it still for a moment.', 'Press it back up until your elbows are straight.'], caution: 'Use a spotter or safety supports.' },
      { name: 'Standing overhead press', purpose: 'Build shoulder strength that carries over to the bench.', targets: 'Shoulders, triceps and upper back.', cues: ['Hold the bar at your upper chest with your forearms upright.', 'Brace and press it overhead, moving your face out of the way and then under the bar.', 'Lower it back to your upper chest.'] },
      { name: 'Weighted dip', purpose: 'A heavy press for the lower chest and triceps.', targets: 'Chest, triceps and front of the shoulders.', cues: ['Support yourself on straight arms between the bars.', 'Bend your elbows and lower until your upper arms are about level.', 'Press back up.'], caution: 'Stop short of any depth that hurts the front of the shoulder.' },
      { name: 'Dumbbell lateral raise', purpose: 'Strengthen the sides of the shoulders.', targets: 'Side shoulder muscles.', cues: ['Stand tall with a dumbbell in each hand by your sides.', 'Raise your arms out to about shoulder height with soft elbows.', 'Lower them slowly.'] },
      { name: 'Reverse pec fly', purpose: 'Balance pressing with work for the back of the shoulders.', targets: 'Rear shoulder and upper-back muscles.', cues: ['Sit facing the pad and hold the handles with your arms in front at shoulder height.', 'Open your arms out to the sides.', 'Return slowly.'] },
      { name: 'Cable triceps pushdown', purpose: 'Strengthen the elbow extension that finishes a press.', targets: 'Triceps.', cues: ['Hold the bar with your elbows bent and close to your sides.', 'Straighten your elbows.', 'Let the bar rise slowly without moving your upper arms.'] },
    ],
  },
  {
    name: 'Deadlift',
    items: [
      { name: 'Conventional deadlift', purpose: 'The deadlift: the third competition lift.', targets: 'Buttocks, hamstrings and the whole back, with grip.', cues: ['Stand with the bar over the middle of your feet, hinge down and grip it just outside your legs.', 'Bring your shins to the bar, set your back flat, brace and push the floor away, keeping the bar close.', 'Stand tall, then lower the bar by sending your hips back first.'] },
      { name: 'Straight-arm pulldown', purpose: 'Practise keeping the lats tight, as they must be to hold the bar close.', targets: 'Lats.', cues: ['Hinge slightly and hold the cable bar with straight arms at about head height.', 'Sweep the bar down to your thighs without bending your elbows.', 'Let it rise slowly.'] },
      { name: 'Landmine row', purpose: 'Build the upper back for the pull.', targets: 'Lats, upper back and biceps.', cues: ['Straddle the bar, hinge with a flat back and grip the handle under the loaded end.', 'Row it toward your lower ribs.', 'Lower it until your arms are straight.'] },
      { name: 'Lat pulldown', purpose: 'Strengthen the pull from overhead.', targets: 'Lats and biceps.', cues: ['Sit with your thighs under the pads and grip the bar wider than your shoulders.', 'Pull the bar to your upper chest, elbows toward your sides.', 'Let it rise until your arms are straight.'] },
      { name: 'Pull-up', purpose: 'Pull your own weight from a dead hang.', targets: 'Lats, biceps and grip.', cues: ['Hang from the bar with your palms facing away.', 'Pull until your chin passes the bar.', 'Lower until your arms are straight.'] },
      { name: 'Dumbbell biceps curl', purpose: 'Strengthen the elbow flexors that protect the arms in heavy pulls.', targets: 'Biceps and forearms.', cues: ['Stand with a dumbbell in each hand, palms forward.', 'Curl them up with your elbows by your sides.', 'Lower them slowly.'] },
      { name: 'Dead hang', purpose: 'Build grip and let the shoulders open.', targets: 'Grip, forearms and shoulders.', cues: ['Grip the bar about shoulder width apart.', 'Hang with straight arms and relaxed, steady breathing.', 'Step down.'] },
    ],
  },
];
