import type { MovementId, View } from './movement.ts';

type Source = { title: string; url: string };
const source = (title: string, url: string): Source => ({ title, url });

const neck = source('Calderdale and Huddersfield NHS · Mobilising the neck', 'https://plr.cht.nhs.uk/download/902/Neck%20Exercises%20-%20Mobilising%20Exercises');
const chin = source('Norfolk and Norwich University Hospitals · Neck pain exercises', 'https://www.nnuh.nhs.uk/publication/download/physiotherapy-department-advice-for-neck-pain-v10/');
const rolls = source('Memorial Sloan Kettering · Shoulder rolls', 'https://www.mskcc.org/pdf/cancer-care/patient-education/stretching-exercises-gvhd#page=8');
const wand = source('AAOS · Shoulder Surgery Exercise Guide (assisted elevation and stick rotation)', 'https://orthoinfo.aaos.org/en/recovery/shoulder-surgery-exercise-guide');
const wall = source('NHS Bexley · Wall slides', 'https://msk-bexley.nhs.uk/conditions/shoulder-pain/sub-acromial-shoulder-pain');
const wallPhysio = source('NHS Scotland · The painful shoulder, wall slides', 'https://www.rightdecisions.scot.nhs.uk/media/23plobge/the-painful-shoulder.pdf#page=4');
const prone = source('ACE · Prone shoulder stabilization series', 'https://www.acefitness.org/resources/everyone/exercise-library/249/prone-scapular-shoulder-stabilization-series-i-y-t-w-o-formation/');
const scap = source('UCSF Sports Medicine · Scapular stabilization', 'https://sportsrehab.ucsf.edu/sites/g/files/tkssra10961/files/Scapular%20Stabilization%20Protocol.pdf#page=3');
const thoracic = source('US Navy Fitness · Quadruped thoracic rotation', 'https://www.navyfitness.org/modules/media/?__cb=636307946256800000&do=download&id=cd04b178-26f4-48c8-931f-ec7649030146#page=82');
const cat = source('Leicestershire Partnership NHS · Physiotherapy Pilates, cat and camel', 'https://www.leicspart.nhs.uk/wp-content/uploads/2024/08/608-Physio-based-pilates.pdf#page=14');
const fallout = source('Wirral University Teaching Hospital · Bent knee fall-out', 'https://www.wuth.nhs.uk/media/30877/physiotherapy-pilates-patient-information-leaflet-on-completion.pdf#page=4');
const scorpion = source('Ron Jones, exercise physiology and coaching · Scorpion movement preparation', 'https://www.ronjones.org/Coach%26Train/BodyXerciseLibrary/WarmUps/MovementPrep/Scorpion.html');
const swings = source('Sport Singapore · Supported leg swings', 'https://www.inclusivesport.gov.sg/learning-opportunities/resources/warm-up-cool-down-exercises/');
const sideSwing = source('Special Olympics · Forward and lateral leg swings', 'https://resources.specialolympics.org/sports-essentials/sports-and-coaching/warm-up-and-cool-down-videos/dynamic-warm-up-forward-and-lateral-leg-swings');
const gate = source('Johns Hopkins Medicine · Open gates', 'https://www.hopkinsmedicine.org/health/expert-qa/soccer-warmups-to-prepare-for-your-game');
const circles = source('Frimley Health NHS · Ankle exercises', 'https://www.fhft.nhs.uk/patients-and-visitors/patient-information-library/ankle-exercises');
const rocks = source('NHS HowFit · Mobility level 1', 'https://wellbeinginfo.org/wp-content/uploads/2022/09/NHS-HowFit-Guide-2021.pdf#page=5');
const bird = source('Mayo Clinic · Quadruped or bird dog', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851');

type Beat = readonly [label: string, cue: string, pose: number];
export interface Content {
  name: string;
  alternative?: string;
  staticReason?: string;
  purpose: string;
  equipment: string;
  setup: readonly [string,string];
  beats: readonly [Beat, ...Beat[]];
  alignment: string;
  sensation: string;
  mistake: readonly [label: string, correction: string, pose: number, view?: View];
  easier: string;
  views: readonly [View, ...View[]];
  sources: readonly [Source, ...Source[]];
  safety?: string;
}

const neckSafety = 'Stay in a small, comfortable range. Stop if you feel dizzy or the movement causes pain or symptoms into an arm.';
const balanceSafety = 'Use fixed support. Keep the movement small enough to stay balanced, and stop if it causes pain.';

export const content: Record<MovementId, Content> = {
  1: {
    name: 'Supported chin nod', alternative: 'A gentle lying chin nod is shown. The chart term could refer to a different exercise or manual traction.',
    purpose: 'Practise a small nod with your head supported.', equipment: 'Mat and optional thin folded towel.',
    setup: ['Lie on your back with knees bent and feet flat.', 'Rest the back of your head on the mat or a thin towel, with arms resting comfortably by your sides.'],
    beats: [['Make a small nod','Tip your chin slightly toward your throat. Keep your head resting down.',.5],['Release','Let your chin return to its usual position.',.93]],
    alignment: 'Keep the back of your head supported, shoulders loose and mouth relaxed. The movement comes from a small nod near the top of your neck.',
    sensation: 'You may feel mild work at the front of the neck. Keep the effort light and your jaw loose.',
    mistake: ['Lifting the head','Keep the back of your head supported. Think of a small nod rather than a crunch.',.5],
    easier: 'Look a little lower with your eyes and follow with a very small nod.',
    views: ['side','overhead'], sources: [chin], safety: neckSafety,
  },
  2: {
    name: 'Seated neck flexion and extension', purpose: 'Explore bending your neck forward and back.', equipment: 'Stable chair.',
    setup: ['Sit with both feet flat and hands on your thighs.', 'Face forward with your shoulders relaxed.'],
    beats: [['Look down','Lower your chin toward your chest as far as is comfortable, then return to the middle.',.25],['Look up slightly','Tip your chin up a little. Return to face forward.',.75]],
    alignment: 'Keep your head above your chest at the start. Let your neck move while your chest, shoulders and feet stay quiet.',
    sensation: 'A mild stretch at the back of the neck on the way down can be normal. Keep your jaw and shoulders relaxed.',
    mistake: ['Leaning with the torso','Keep your chest upright. Make the movement smaller so your head can move on its own.',.25],
    easier: 'Move only a short distance from the middle in each direction.', views: ['side','front'], sources: [neck], safety: neckSafety,
  },
  3: {
    name: 'Seated neck turns', purpose: 'Practise turning your head while your shoulders face forward.', equipment: 'Stable chair.',
    setup: ['Sit tall with feet flat.', 'Face forward and rest your hands on your thighs.'],
    beats: [['Turn to one side','Turn your nose to one side. Keep your chin level and return to centre.',.25],['Turn the other way','Repeat to the other side at an easy pace.',.75]],
    alignment: 'Your nose moves left or right. Keep your chest facing front and avoid bringing your ear toward your shoulder.',
    sensation: 'You may feel an easy stretch along one side of your neck. Let the shoulders and jaw relax.',
    mistake: ['Turning the shoulders','Keep both shoulders facing forward. Stop the head turn before the chest follows.',.25],
    easier: 'Turn only far enough to look just past the edge of your centre view.', views: ['front','overhead'], sources: [neck], safety: neckSafety,
  },
  4: {
    name: 'Forward shoulder rolls', purpose: 'Move the shoulder blades gently while the arms hang loose.', equipment: 'None.',
    setup: ['Stand with feet comfortably apart.', 'Let both arms hang by your sides.'],
    beats: [['Roll up and forward','Lift your shoulders slightly and roll them forward.',.26],['Finish the circle','Let your shoulders come down and back to the start.',.74]],
    alignment: 'Keep your head over your chest. The shoulders circle together and your arms follow loosely.',
    sensation: 'Feel light movement around the tops of your shoulders and shoulder blades. Keep your neck and hands relaxed.',
    mistake: ['Holding a high shrug','Let the shoulders drop during the bottom of the circle.',.27],
    easier: 'Make a smaller, slower circle.', views: ['side','front'], sources: [rolls],
  },
  5: {
    name: 'Backward shoulder rolls', purpose: 'Explore the opposite direction of shoulder-blade motion.', equipment: 'None.',
    setup: ['Stand tall with feet flat.', 'Let your hands hang naturally.'],
    beats: [['Roll up and back','Gently lift and roll your shoulders backward.',.26],['Release down','Let them roll down and forward to the start.',.74]],
    alignment: 'Keep the head and chest facing forward. The shoulders circle without swinging the arms or leaning back.',
    sensation: 'A light motion around the upper back and shoulder blades is enough. Keep the neck relaxed.',
    mistake: ['Holding a high shrug','Soften the top and let both shoulders settle as the circle comes down.',.27],
    easier: 'Reduce the height of the roll.', views: ['side','front'], sources: [rolls],
  },
  6: {
    name: 'Stick-assisted shoulder raise', alternative: 'A common assisted shoulder-flexion drill. The chart does not specify a wand path or an overhead pass-through; AAOS teaches clasped-hand flexion and stick-assisted external rotation.',
    purpose: 'Guide both arms up in front with a light stick.', equipment: 'Light dowel or broom handle with clear space.',
    setup: ['Stand with both hands holding the stick across your thighs.', 'Keep your hands about shoulder-width apart.'],
    beats: [['Guide the stick upward','Raise the stick forward and up only as high as you can comfortably reach.',.5],['Lower together','Lower slowly with both hands moving together.',.87]],
    alignment: 'Keep a soft bend in your elbows if needed. Your hands move together, feet stay flat and your chest stays over your hips.',
    sensation: 'Expect light shoulder effort or a mild stretch. Let the comfortable arm share the work and avoid tensing your neck.',
    mistake: ['Leaning to raise the stick','Stop the lift before your ribs or chest tip. Use less height.',.5],
    easier: 'Stop at or below shoulder height.', views: ['side','front'], sources: [wand,wallPhysio],
  },
  7: {
    name: 'One-arm wall slide', alternative: 'A conventional single-arm slide with the free hand resting near the hip. The original hold and slide pattern needs confirmation.',
    purpose: 'Learn to slide one arm upward with the wall for support.', equipment: 'Clear wall and optional cloth.',
    setup: ['Stand facing a wall about a forearm’s length away, feet flat.', 'Rest one hand on the wall and the other lightly at your hip.'],
    beats: [['Slide one hand','Let your hand travel up the wall. Stop before your trunk leans or twists.',.25],['Change sides','Slide back down. Swap hands and repeat with the other arm.',.75]],
    alignment: 'Maintain easy hand contact with the wall. Keep hips and chest facing it. Your shoulder blade can move naturally as your arm rises.',
    sensation: 'You may feel mild shoulder effort. Relax the free arm and keep your neck easy.',
    mistake: ['Leaning sideways','Keep your chest above your hips and shorten the slide.',.25],
    easier: 'Slide only a little above the starting point or use a smooth cloth.', views: ['side','front'], sources: [wall,wallPhysio],
  },
  8: {
    name: 'Forearm wall slide', alternative: 'The chart name is broad. This module teaches a two-arm wall slide.',
    purpose: 'Explore a supported two-arm overhead reach.', equipment: 'Clear wall.',
    setup: ['Stand a short step back facing a wall with feet flat.', 'Put both forearms vertically against it about shoulder-width apart, hands above elbows.'],
    beats: [['Slide both arms','Guide both forearms up. Stop while you can keep your trunk steady.',.5],['Slide down','Return slowly and let your shoulders settle.',.87]],
    alignment: 'Let the shoulder blades turn as the arms rise. Keep the forearms in comfortable contact and the ribs above the pelvis.',
    sensation: 'Expect gentle effort around the shoulders and upper back. Avoid straining the neck.',
    mistake: ['Leaning to reach higher','Keep your ribs over your hips. Use a shorter slide.',.5],
    easier: 'Use a low, short slide and keep both hands supported.', views: ['side','front'], sources: [wallPhysio,wall],
  },
  9: {
    name: 'Prone I, Y, T and W raises', purpose: 'Practise gentle shoulder-blade control in four arm positions.', equipment: 'Mat and optional thin towel under the forehead.',
    setup: ['Lie face down with legs resting on the mat.', 'Keep your forehead comfortably supported and start with arms overhead.'],
    beats: [
      ['I raise','Reach overhead in an I with thumbs pointing up and lift the hands a little.',.125],
      ['Y raise','Move smoothly into a wide Y with thumbs pointing up and lift a little.',.375],
      ['T raise','Place the arms straight out to the sides in a T with palms forward or thumbs up, and lift a little.',.625],
      ['W raise','Bend your elbows into a W with palms facing inward. Lift gently, then lower and relax.',.875],
    ],
    alignment: 'Keep the hips and chest resting. The arms and shoulder blades move while the head stays supported.',
    sensation: 'You may feel light work across your upper back and behind your shoulders. Let your neck and legs rest.',
    mistake: ['Shrugging the shoulders','Keep the shoulders comfortably away from the ears. Lift the hands only a little.',.625],
    easier: 'Learn one letter at a time and use a very small lift.', views: ['overhead','side'], sources: [prone],
  },
  10: {
    name: 'Modified scapular push-up', staticReason: 'The rear drawings show relative blade positions. A continuous SVG shoulder-blade glide is pending specialist review.',
    purpose: 'Learn how the shoulder blades move with straight arms.', equipment: 'Mat. Supported hands-and-knees progression.',
    setup: ['Start on hands and knees, hands roughly below shoulders.', 'Keep elbows comfortably straight, waist quiet, and gaze down between your hands.'],
    beats: [['Push the floor away','Let your upper back rise a little as the shoulder blades spread apart.',.5],['Ease back','Let the shoulder blades come a little closer while your elbows stay straight.',.9]],
    alignment: 'Your hands and knees stay planted. The shoulder blades glide around your rib cage. Keep the waist and neck quiet.',
    sensation: 'Light effort along the sides of the ribs is common. Keep breathing and avoid shrugging.',
    mistake: ['Blade position close together','Compare the inward and outward blade positions. Keep elbows comfortably straight while you push the floor away.',.5],
    easier: 'Use a tiny change between the two positions, or learn the action against a wall.', views: ['rear','side'], sources: [scap],
  },
  11: {
    name: 'Hands-and-knees upper-back rotation', purpose: 'Practise turning your upper back while your hips stay quiet.', equipment: 'Mat.',
    setup: ['Start on hands and knees.', 'Keep your thighs under your hips and shoulders above your hands.'],
    beats: [['Open one elbow','Bring one hand lightly near the side of your head. Turn your chest, head and elbow gently upward.',.25],['Switch sides','Return the hand to the floor and repeat on the other side.',.75]],
    alignment: 'One palm and both knees stay planted. Turn your upper chest as a unit, with your eyes following the elbow comfortably.',
    sensation: 'Expect gentle movement through the middle of your back. Keep the neck and jaw relaxed.',
    mistake: ['Over-turning the chest','Turn only as far as you can without leaning into the neck or shifting the hips.',.25],
    easier: 'Use a smaller turn and keep the elbow closer to the floor.', views: ['rear','side'], sources: [thoracic],
  },
  12: {
    name: 'Cat and Camel', purpose: 'Explore slow, comfortable movement in both directions through the spine.', equipment: 'Mat.',
    setup: ['Place hands under shoulders and knees under hips.', 'Start with your back midway between rounding and arching.'],
    beats: [['Round your back','Gently tuck your tail and let your back lift. Let your gaze drop.',.25],['Make a small arch','Let the belly and chest soften down slightly. Return to the middle after the arch.',.75]],
    alignment: 'Keep hands and knees planted. Let the pelvis, spine and head follow the curve together. The camera is a side view of a simplified spine.',
    sensation: 'You may feel a mild stretch across the back in the round position. Keep your arms steady and breathe easily.',
    mistake: ['Forcing the bend','Shrink the movement until you can breathe normally without pinching.',.75],
    easier: 'Try a tiny round and a tiny arch on either side of your starting shape.', views: ['side','rear'], sources: [cat],
  },
  13: {
    name: 'Bent-knee fall-out', alternative: 'A source-backed floor hip mobility option. “Multi Hips” does not identify a specific sequence.',
    purpose: 'Practise moving one hip while keeping your pelvis still.', equipment: 'Mat.',
    setup: ['Lie on your back with knees bent and both feet on the mat.', 'Rest both arms by your sides.'],
    beats: [['Open one knee','Let one knee drift toward that side without rolling your pelvis.',.25],['Return and switch','Bring it back to the middle and open the other knee.',.75]],
    alignment: 'Keep the other knee pointing up and the pelvis level. Allow the working foot to pivot gently where it rests if needed.',
    sensation: 'A mild inner-thigh stretch or gentle abdominal effort may be felt. Keep your shoulders relaxed.',
    mistake: ['Dropping too far','Open the knee only as far as you can keep the hips still.',.25],
    easier: 'Open the knee a few centimetres or support it with a cushion.', views: ['overhead','side'], sources: [fallout],
  },
  14: {
    name: 'Prone scorpion preparation', staticReason: 'The drawings show a conservative setup and bent-leg preparation. Full cross-body reach is withheld pending review of pelvis and spine rotation.',
    purpose: 'Learn the starting position and an easy preparation for the scorpion.', equipment: 'Mat with space beside you.',
    setup: ['Lie face down and reach both arms out at shoulder height.', 'Keep the chest supported and let your gaze rest toward the mat.'],
    beats: [['Bend one knee','Bend a knee and try a small lift of that foot. Keep the movement comfortable.',.25],['Reset and change sides','Lower the leg to rest before trying the other side.',.75]],
    alignment: 'Keep both arms and the upper chest supported during the preparation. A full scorpion adds a cross-body reach and rotation.',
    sensation: 'You may feel light effort behind the thigh. Use an easy range and avoid pinching in the back.',
    mistake: ['Forcing the lift','Use less bend and keep the chest comfortably supported.',.25],
    easier: 'Bend the knee gently with the thigh resting on the mat.', views: ['overhead','side'], sources: [scorpion],
  },
  15: {
    name: 'Supported forward and backward leg swing', purpose: 'Explore a comfortable front-and-back hip swing.', equipment: 'Fixed rail, wall, or sturdy counter.',
    setup: ['Hold fixed support and stand on one leg.', 'Keep a soft bend in the standing knee.'],
    beats: [['Swing one leg','Let the free leg swing forward and back in a small, smooth arc.',.16],['Switch legs','Set the foot down, then stand on the other leg and repeat.',.66]],
    alignment: 'The supporting foot stays down. Face the same way as your chest as the free leg swings from the hip.',
    sensation: 'Feel light movement at the free hip and balance effort in the standing leg. Let the free leg stay loose.',
    mistake: ['Leaning to swing higher','Make the arc smaller and keep your trunk upright.',.16],
    easier: 'Start with a very short arc and hold a sturdy surface.', views: ['side','front'], sources: [swings,sideSwing], safety: balanceSafety,
  },
  16: {
    name: 'Supported side-to-side leg swing', purpose: 'Explore moving the free leg across and away from your body.', equipment: 'Fixed support.',
    setup: ['Stand upright holding fixed support beside your standing leg.', 'Balance with one foot planted on a soft knee and the other just clear.'],
    beats: [['Swing across and out','Move the free leg gently across the front, then away to the side.',.16],['Switch legs','Let the foot settle, then repeat on the other side.',.66]],
    alignment: 'Keep your trunk upright and hips facing forward. The free foot passes slightly in front of the standing leg.',
    sensation: 'Expect light movement around the side of the hip. Relax your shoulders and avoid using momentum.',
    mistake: ['Leaning away from the leg','Keep your shoulders over your hips. Control a smaller swing.',.16],
    easier: 'Swing within a narrow arc and hold solid support.', views: ['front','side'], sources: [swings,sideSwing], safety: balanceSafety,
  },
  17: {
    name: 'Supported open-the-gate march', alternative: 'A bent-knee hip opener is shown. The chart does not identify the intended path.',
    purpose: 'Practise lifting and opening the bent knee while balancing.', equipment: 'Fixed rail, counter, or wall.',
    setup: ['Stand tall and steady yourself on a fixed surface.', 'Leave one foot planted as you prepare to lift the other.'],
    beats: [['Lift and open','Lift a bent knee forward and guide it gently to the side.',.25],['Lower and switch','Set the foot down under you, then repeat on the other side.',.75]],
    alignment: 'Keep your standing foot flat and your chest facing forward. Open from the hip without twisting your whole body.',
    sensation: 'Expect light work at the front and side of your hips. Grip the support only as much as needed.',
    mistake: ['Tilting to lift higher','Keep your trunk upright and lift the knee less.',.25],
    easier: 'Lift your foot only slightly and open the knee a little.', views: ['front','side'], sources: [gate], safety: balanceSafety,
  },
  18: {
    name: 'Seated ankle circles', purpose: 'Explore ankle movement in both directions.', equipment: 'Stable chair.',
    setup: ['Sit tall with hands resting on your thighs and both feet on the floor.', 'Keep your shoulders relaxed and thighs steady.'],
    beats: [['Circle both ways','Lift one foot just clear of the floor, draw a slow circle with your toes, then reverse it.',.17],['Switch feet','Set that foot down, lift the other foot slightly, and circle in both directions.',.67]],
    alignment: 'Keep the thigh and knee still while the foot makes the circle. Keep your chest relaxed and steady.',
    sensation: 'The ankle should move easily. Keep the toes loose and avoid gripping.',
    mistake: ['Moving the lower leg','Keep the knee and shin quiet so the movement stays at the ankle.',.18],
    easier: 'Trace a smaller circle, and support the thigh if that helps.', views: ['front','side'], sources: [circles],
  },
  19: {
    name: 'Supported heel and toe raises', purpose: 'Practise lifting your heels and then your toes while supported.', equipment: 'Fixed rail, wall, or counter.',
    setup: ['Stand with both feet flat and about hip-width apart.', 'Rest a hand on a fixed surface.'],
    beats: [['Raise the heels','Press through the fronts of your feet to lift the heels, then lower.',.25],['Raise the toes','Keep your heels down and lift the front of each foot. Lower softly.',.75]],
    alignment: 'Lift both sides together. Keep the knees soft and the chest upright, with neither foot rolling onto its edge.',
    sensation: 'Feel the calves when the heels rise and the fronts of the shins when the toes rise. Keep your shoulders relaxed.',
    mistake: ['Leaning to rock farther','Stay upright and use a smaller lift instead of shifting your chest.',.25],
    easier: 'Lift only a little and lean lightly on your support for balance.', views: ['side','front'], sources: [rocks,circles], safety: balanceSafety,
  },
  20: {
    name: 'Opposite arm and leg reach', alternative: 'Bird dog is shown as a conventional opposite-limb exercise. The abbreviation CNTL is unconfirmed.',
    purpose: 'Learn to hold the trunk steady while opposite limbs move.', equipment: 'Mat.',
    setup: ['Start on hands and knees with your gaze down between your hands.', 'Put your hands beneath your shoulders and knees beneath your hips.'],
    beats: [['Reach opposite limbs','Reach one arm forward and the opposite leg back. Stop when you can keep your hips level.',.25],['Return and switch','Place your hand and knee down, then reach with the other pair.',.75]],
    alignment: 'One hand and the opposite knee stay planted. Lengthen through the moving arm and leg without dropping or twisting your waist.',
    sensation: 'Expect light abdominal and buttock effort. Keep your neck relaxed and continue breathing.',
    mistake: ['Raising the leg too high','Reach the foot back. Use only as much height as you can control without arching.',.25],
    easier: 'Use a short reach or practise one limb at a time.', views: ['side','rear'], sources: [bird],
  },
  21: {
    name: 'Prone W raise', alternative: 'The example teaches the shoulder external-rotation component with a supported torso. The chart’s “superman” combination is unconfirmed.',
    purpose: 'Feel gentle shoulder-blade and shoulder rotation effort with the chest supported.', equipment: 'Mat and optional thin forehead towel.',
    setup: ['Lie face down and rest your forehead comfortably.', 'Bend your elbows with your upper arms angled out to make a W.'],
    beats: [['Lift the W','Gently lift your forearms and hands a little, keeping the W shape.',.5],['Return','Lower slowly and let the arms rest.',.87]],
    alignment: 'Keep your chest, hips and legs supported. The shoulders and arms move together while your neck stays quiet.',
    sensation: 'Feel light work behind the shoulders or between the shoulder blades. Your lower back can stay relaxed.',
    mistake: ['Lifting the head','Keep your forehead supported. Lower the hands if you feel neck tension.',.5,'side'],
    easier: 'Lift the hands a tiny amount while keeping the upper arms close to the mat.', views: ['overhead','side'], sources: [prone],
  },
};
