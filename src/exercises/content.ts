import type { MovementId, View } from './movement.ts';

type Source = { title: string; url: string };
const source = (title: string, url: string): Source => ({ title, url });

const neck = source('Calderdale and Huddersfield NHS · Mobilising the neck', 'https://plr.cht.nhs.uk/download/902/Neck%20Exercises%20-%20Mobilising%20Exercises');
const chin = source('South Tees NHS · Deep neck flexion in supine', 'https://www.southtees.nhs.uk/resources/deep-neck-flexion-in-supine/');
const rolls = source('Memorial Sloan Kettering · Shoulder rolls', 'https://www.mskcc.org/pdf/cancer-care/patient-education/stretching-exercises-gvhd#page=8');
const wall = source('NHS Bexley · Wall slides', 'https://msk-bexley.nhs.uk/conditions/shoulder-pain/sub-acromial-shoulder-pain');
const wallSingle = source('Physitrack · Single arm wall slide', 'https://ca.physitrack.com/home-exercise-video/single-arm-wall-slide');
const wallPhysio = source('BMJ Open Sport & Exercise Medicine · Forearm wall slide', 'https://bmjopensem.bmj.com/content/bmjosem/8/1/e001270/DC1/embed/inline-supplementary-material-1.pdf#page=13');
const prone = source('ACE · Prone shoulder stabilization series', 'https://www.acefitness.org/resources/everyone/exercise-library/249/prone-scapular-shoulder-stabilization-series-i-y-t-w-o-formation/');
const scap = source('UCSF Sports Medicine · Scapular stabilization', 'https://sportsrehab.ucsf.edu/sites/g/files/tkssra10961/files/Scapular%20Stabilization%20Protocol.pdf#page=3');
const thoracic = source('US Navy Fitness · Quadruped thoracic rotation', 'https://www.navyfitness.org/modules/media/?__cb=636307946256800000&do=download&id=cd04b178-26f4-48c8-931f-ec7649030146#page=82');
const cat = source('Mayo Clinic · Cat and cow', 'https://sharedfiles.mayoclinic.org/bedside/ope/GNT-20421908.html');
const fallout = source('Wirral University Teaching Hospital · Bent knee fall-out', 'https://www.wuth.nhs.uk/media/30877/physiotherapy-pilates-patient-information-leaflet-on-completion.pdf#page=4');
const swings = source('Sport Singapore · Supported leg swings', 'https://www.inclusivesport.gov.sg/learning-opportunities/resources/warm-up-cool-down-exercises/');
const sideSwing = source('Special Olympics · Forward and lateral leg swings', 'https://resources.specialolympics.org/sports-essentials/sports-and-coaching/warm-up-and-cool-down-videos/dynamic-warm-up-forward-and-lateral-leg-swings');
const gate = source('Johns Hopkins Medicine · Open gates', 'https://www.hopkinsmedicine.org/health/expert-qa/soccer-warmups-to-prepare-for-your-game');
const circles = source('East Lancashire Hospitals NHS · Ankle exercises', 'https://elht.nhs.uk/application/files/3117/3824/6751/Ankle_Pain_PDF.pdf#page=4');
const rocks = source('Shrewsbury and Telford Hospital NHS · Standing heel and toe raises', 'https://www.sath.nhs.uk/wp-content/uploads/2019/07/Get-up-and-Go-A-guide-to-going-steady.pdf#page=9');
const bird = source('Mayo Clinic · Quadruped or bird dog', 'https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851');

type Beat = readonly [label: string, cue: string, pose: number];
export interface Content {
  name: string;
  alternative?: string;
  purpose: string;
  equipment: string;
  setup: readonly [string,string] | readonly [string,string,string];
  beats: readonly [Beat, ...Beat[]];
  alignment: string;
  sensation: string;
  views: readonly [View, ...View[]];
  sources: readonly Source[];
  safety?: string;
  /** Seconds of playback per beat, for drills that need more time than the default 2.5. */
  pace?: number;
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
    views: ['side','overhead'], sources: [chin], safety: neckSafety,
  },
  2: {
    name: 'Seated neck flexion and extension', purpose: 'Explore bending your neck forward and back.', equipment: 'Stable chair.',
    setup: ['Sit with both feet flat and hands on your thighs.', 'Face forward with your shoulders relaxed.'],
    beats: [['Look down','Lower your chin toward your chest as far as is comfortable, then return to the middle.',.25],['Look up slightly','Tip your chin up a little. Return to face forward.',.75]],
    alignment: 'Keep your head above your chest at the start. Let your neck move while your chest, shoulders and feet stay quiet.',
    sensation: 'A mild stretch at the back of the neck on the way down can be normal. Keep your jaw and shoulders relaxed.',
    views: ['side','front'], pace: 3.5, sources: [neck], safety: neckSafety,
  },
  3: {
    name: 'Seated neck turns', purpose: 'Practise turning your head while your shoulders face forward.', equipment: 'Stable chair.',
    setup: ['Sit tall with feet flat.', 'Face forward and rest your hands on your thighs.'],
    beats: [['Turn to one side','Turn your nose to one side. Keep your chin level and return to centre.',.25],['Turn the other way','Repeat to the other side at an easy pace.',.75]],
    alignment: 'Your nose moves left or right. Keep your chest facing front and avoid bringing your ear toward your shoulder.',
    sensation: 'You may feel an easy stretch along one side of your neck. Let the shoulders and jaw relax.',
    views: ['front','overhead'], pace: 3.5, sources: [neck], safety: neckSafety,
  },
  4: {
    name: 'Forward shoulder rolls', purpose: 'Move the shoulder blades gently while the arms hang loose.', equipment: 'None.',
    setup: ['Stand with feet comfortably apart.', 'Let both arms hang by your sides.'],
    beats: [['Roll up and forward','Lift your shoulders toward your ears and roll them forward.',.26],['Finish the circle','Let your shoulders come down and back to the start.',.74]],
    alignment: 'Keep your head over your chest. The shoulders circle together and your arms follow loosely.',
    sensation: 'Feel light movement around the tops of your shoulders and shoulder blades. Keep your neck and hands relaxed.',
    views: ['side','front'], sources: [rolls],
  },
  5: {
    name: 'Backward shoulder rolls', purpose: 'Explore the opposite direction of shoulder-blade motion.', equipment: 'None.',
    setup: ['Stand tall with feet flat.', 'Let your hands hang naturally.'],
    beats: [['Roll up and back','Gently lift and roll your shoulders backward.',.26],['Release down','Let them roll down and forward to the start.',.74]],
    alignment: 'Keep the head and chest facing forward. The shoulders circle without swinging the arms or leaning back.',
    sensation: 'A light motion around the upper back and shoulder blades is enough. Keep the neck relaxed.',
    views: ['side','front'], sources: [rolls],
  },
  6: {
    name: 'Stick-assisted shoulder outward rotation', alternative: 'A conventional stick-assisted outward rotation is shown. The chart name “Wand Rotation” does not say which movement was intended.',
    purpose: 'Use a stick so one hand helps the other forearm turn outward.', equipment: 'Walking stick, broom handle or light dowel.',
    setup: ['Stand or sit tall and hold the stick across your body in both hands.', 'Keep your elbows at your sides, bent to a right angle.'],
    beats: [['Guide one arm out','Push the stick sideways so one forearm turns out. Keep that elbow at your side.',.25],['Change sides','Return to the middle, then guide the other forearm out.',.75]],
    alignment: 'Your upper arms stay by your sides and the elbows stay bent. The forearms swing like gates while your chest faces forward.',
    sensation: 'You may feel a mild stretch or light effort at the front of the turning shoulder. Let the helping arm do the work.',
    views: ['front','overhead'], sources: [source('Wrightington, Wigan and Leigh NHS · Assisted external rotation', 'https://www.wwl.nhs.uk/pdfreader/accessiblePDF/cnv-wwl-68ca8bcea649c6.21821427#page=9')],
    safety: 'Move only as far as is comfortable and keep each elbow by your side. Stop if you feel sharp pain, and ask a physiotherapist if discomfort lasts more than two hours.',
  },
  7: {
    name: 'One-arm wall slide', alternative: 'A conventional single-arm slide with the free hand resting near the hip. The original hold and slide pattern needs confirmation.',
    purpose: 'Learn to slide one arm upward with the wall for support.', equipment: 'Clear wall and optional cloth.',
    setup: ['Stand facing a wall, close enough to start with a bent elbow, with both feet flat.', 'Rest one hand on the wall at shoulder height and the other lightly at your hip.'],
    beats: [['Slide one hand','Let your hand travel up the wall until your elbow is almost straight. Stop sooner if your trunk leans or twists.',.25],['Change sides','Slide back down. Swap hands and repeat with the other arm.',.75]],
    alignment: 'Maintain easy hand contact with the wall. Keep hips and chest facing it. Your shoulder blade can move naturally as your arm rises.',
    sensation: 'You may feel mild shoulder effort. Relax the free arm and keep your neck easy.',
    views: ['side','front'], pace: 3.5, sources: [wallSingle,wall,wallPhysio],
  },
  8: {
    name: 'Forearm wall slide', alternative: 'The chart name is broad. This module teaches a two-arm wall slide.',
    purpose: 'Explore a supported two-arm overhead reach.', equipment: 'Clear wall.',
    setup: ['Stand a short step back facing a wall with feet flat.', 'Put both forearms vertically against it about shoulder-width apart, hands above elbows.'],
    beats: [['Slide both arms','Guide both forearms up. Stop while you can keep your trunk steady.',.5],['Slide down','Return slowly and let your shoulders settle.',.87]],
    alignment: 'Let the shoulder blades turn as the arms rise. Keep the forearms in comfortable contact and the ribs above the pelvis.',
    sensation: 'Expect gentle effort around the shoulders and upper back. Avoid straining the neck.',
    views: ['side','front'], sources: [wallPhysio,wall],
  },
  9: {
    name: 'Prone I, Y, T and W raises', purpose: 'Practise gentle shoulder-blade control in four arm positions.', equipment: 'Mat and a thin folded towel under the forehead.',
    setup: ['Lie face down with legs resting on the mat.', 'Keep your forehead comfortably supported and start with arms overhead.', 'If your lower back strains, try a pillow under your hips.'],
    beats: [
      ['I raise','Reach overhead in an I with thumbs toward the ceiling. Lift your arms a little.',.125],
      ['Y raise','Lower your arms to the mat as you open into a wide Y. Lift a little, thumbs toward the ceiling.',.375],
      ['T raise','Lower to the mat as you move your arms straight out into a T. Lift a little, thumbs toward the ceiling.',.625],
      ['W raise','Lower as you bend your elbows into a W. Lift gently, thumbs toward the ceiling, then lower and relax.',.875],
    ],
    alignment: 'Keep the hips and chest resting. The arms lower to the mat between shapes, and the head stays supported.',
    sensation: 'You may feel light work across your upper back and behind your shoulders. Let your neck and legs rest.',
    views: ['overhead','side'], sources: [prone],
  },
  10: {
    name: 'Modified scapular push-up',
    purpose: 'Learn how the shoulder blades move with straight arms.', equipment: 'Mat. Supported hands-and-knees progression.',
    setup: ['Start on hands and knees, hands roughly below shoulders.', 'Keep elbows comfortably straight, waist quiet, and gaze down between your hands.', 'Pad your knees with a folded towel if needed. Stop if your wrists or knees hurt.'],
    beats: [['Push the floor away','Press gently into the mat so your shoulder blades spread. Keep your spine still, without rounding or sagging.',.5],['Ease back','Let the shoulder blades come a little closer while your elbows stay straight.',.9]],
    alignment: 'Your hands and knees stay planted. The shoulder blades glide around your rib cage. Keep the waist and neck quiet.',
    sensation: 'Light effort along the sides of the ribs is common. Keep breathing and avoid shrugging.',
    views: ['rear','side'], sources: [scap],
  },
  11: {
    name: 'Hands-and-knees upper-back rotation', purpose: 'Practise turning your upper back while your hips stay quiet.', equipment: 'Mat.',
    setup: ['Start on hands and knees.', 'Keep your knees under your hips and shoulders above your hands.', 'Pad your knees with a folded towel if needed. Stop if your wrists or knees hurt.'],
    beats: [['Open one elbow','Rest the fingertips of one hand lightly just behind your ear, elbow out. Turn your chest, head and elbow gently upward.',.25],['Switch sides','Return the hand to the floor and repeat on the other side.',.75]],
    alignment: 'One palm and both knees stay planted. Turn your upper chest as a unit, with your eyes following the elbow comfortably.',
    sensation: 'Expect gentle movement through the middle of your back. Keep the neck and jaw relaxed.',
    views: ['rear','side'], pace: 4.5, sources: [thoracic],
  },
  12: {
    name: 'Cat and Camel', purpose: 'Explore slow, comfortable movement in both directions through the spine.', equipment: 'Mat.',
    setup: ['Place hands under shoulders and knees under hips.', 'Start with your back midway between rounding and arching.', 'Pad your knees with a folded towel if needed. Stop if your wrists or knees hurt.'],
    beats: [['Round your back','Gently tuck your tail and let your back lift. Let your gaze drop.',.25],['Make a small arch','Let the belly and chest soften down slightly. Return to the middle after the arch.',.75]],
    alignment: 'Keep hands and knees planted. Let the pelvis, spine and head follow the curve together.',
    sensation: 'You may feel a mild stretch across the back in the round position. Keep your arms steady and breathe easily.',
    views: ['side','rear'], sources: [cat],
  },
  13: {
    name: 'Bent-knee fall-out', alternative: 'A source-backed floor hip mobility option. “Multi Hips” does not identify a specific sequence.',
    purpose: 'Practise moving one hip while keeping your pelvis still.', equipment: 'Mat.',
    setup: ['Lie on your back with knees bent and both feet on the mat.', 'Rest both arms by your sides.'],
    beats: [['Open one knee','Let one knee drift out to the side without rolling your pelvis.',.25],['Return and switch','Bring it back to the middle and open the other knee.',.75]],
    alignment: 'Keep the other knee pointing up and the pelvis level. Allow the working foot to pivot gently where it rests if needed.',
    sensation: 'A mild inner-thigh stretch or gentle abdominal effort may be felt. Keep your shoulders relaxed.',
    views: ['overhead','side'], pace: 3, sources: [fallout],
  },
  14: {
    name: 'Prone scorpion preparation', alternative: 'Only a prone knee-bend preparation is shown. The full scorpion reaches a leg across the body and rotates the lower back; it is not taught here.',
    purpose: 'Learn the starting position and an easy preparation for the scorpion.', equipment: 'Mat and a thin folded towel, with space beside you.',
    setup: ['Lie face down and reach both arms out at shoulder height.', 'Rest your chest on the mat and your forehead on a thin folded towel.', 'If your lower back strains, try a pillow under your hips.'],
    beats: [['Bend one knee','Bend one knee until your shin points up, or as far as is comfortable. Do not reach the leg across your body.',.25],['Reset and change sides','Lower the leg to rest before trying the other side.',.75]],
    alignment: 'Keep both arms, your chest and your hips supported while the lower leg moves.',
    sensation: 'You may feel light effort behind the thigh. Stop where your hips would start to lift.',
    views: ['overhead','side'], pace: 3.5, sources: [source('St George’s NHS · Prone knee flexion (component only)', 'https://www.stgeorges.nhs.uk/wp-content/uploads/2023/02/AMR_TTA.pdf#page=17')],
    safety: 'Keep your hips and chest down and do not reach your leg across your body. Stop if you feel pinching or pain in your back.',
  },
  15: {
    name: 'Supported forward and backward leg swing', purpose: 'Explore a comfortable front-and-back hip swing.', equipment: 'Fixed rail, wall, or sturdy counter.',
    setup: ['Stand side-on to a fixed support and hold it with the nearer hand.', 'Start with both feet down and your knees soft.'],
    beats: [['Swing one leg','Shift your weight onto one leg. Lift the other foot and swing it straight forward and back in a small, smooth arc.',.16],['Switch legs','Set the foot down, shift your weight across and repeat with the other leg.',.66]],
    alignment: 'Keep your hips and chest facing forward as the free leg swings from the hip. Swing straight so your leg stays clear of the support.',
    sensation: 'Feel light movement at the free hip and balance effort in the standing leg. Let the free leg stay loose.',
    views: ['side','front'], pace: 3.5, sources: [swings,sideSwing], safety: balanceSafety,
  },
  16: {
    name: 'Supported side-to-side leg swing', purpose: 'Explore moving the free leg across and away from your body.', equipment: 'Fixed rail or counter at about waist height.',
    setup: ['Face a fixed rail or counter and hold it with both hands.', 'Start with both feet down, knees soft, with room for your foot to swing in front of you.'],
    beats: [['Swing across and out','Shift your weight onto one leg. Swing the other leg gently across the front of it, then out to the side.',.16],['Switch legs','Let the foot settle, shift your weight across and repeat with the other leg.',.66]],
    alignment: 'Keep your trunk upright and hips facing the support. The free foot passes in front of the standing leg.',
    sensation: 'Expect light movement around the side of the hip. Relax your shoulders and keep the swing small and controlled.',
    views: ['front','side'], pace: 3.5, sources: [swings,sideSwing], safety: balanceSafety,
  },
  17: {
    name: 'Supported open-the-gate march', alternative: 'A bent-knee hip opener is shown. The chart does not identify the intended path.',
    purpose: 'Practise lifting and opening the bent knee while balancing.', equipment: 'Fixed rail or counter at about waist height.',
    setup: ['Face a fixed rail or counter and hold it with both hands, about an arm’s length away.', 'Start with both feet down and clear space for your knee in front and to each side.'],
    beats: [['Lift and open','Shift your weight onto one leg. Lift the other knee toward hip height, then guide it gently out to the side.',.25],['Lower and switch','Set the foot down under you, shift your weight across and repeat with the other leg.',.75]],
    alignment: 'Keep your standing foot flat and your chest facing the support. Open from the hip without twisting your whole body.',
    sensation: 'Expect light work at the front and side of your hips. Grip the support only as much as needed.',
    views: ['front','side'], pace: 3.5, sources: [gate], safety: balanceSafety,
  },
  18: {
    name: 'Seated ankle circles', purpose: 'Explore ankle movement in both directions.', equipment: 'Stable chair.',
    setup: ['Sit tall with hands resting on your thighs and both feet on the floor.', 'Relax your shoulders and start with both knees bent.'],
    beats: [['Circle both ways','Lift one foot just clear of the floor, draw a slow circle with your toes, then reverse it.',.17],['Switch feet','Set that foot down, lift the other foot slightly, and circle in both directions.',.67]],
    alignment: 'Let the knee lift slightly to clear the floor. Once the foot is up, keep the thigh and shin still as you circle. Keep your chest relaxed and steady.',
    sensation: 'The ankle should move easily. Keep the toes loose and avoid gripping.',
    views: ['front','side'], pace: 5, sources: [circles],
  },
  19: {
    name: 'Supported heel and toe raises', purpose: 'Practise lifting your heels and then your toes while supported.', equipment: 'Fixed rail, wall, or counter.',
    setup: ['Stand with both feet flat and about hip-width apart.', 'Rest a hand on a fixed surface beside you.'],
    beats: [['Raise the heels','Press through the balls of your feet to lift your heels, then lower.',.25],['Raise the toes','Keep your heels down and lift the front of each foot. Lower softly.',.75]],
    alignment: 'Lift both sides together. Keep the knees soft and the chest upright, with neither foot rolling onto its edge. Your hips drift a little forward as your heels rise and back as your toes rise.',
    sensation: 'Feel the calves when the heels rise and the fronts of the shins when the toes rise. Keep your shoulders relaxed.',
    views: ['side','front'], pace: 3, sources: [rocks], safety: balanceSafety,
  },
  20: {
    name: 'Bird dog', alternative: 'Bird dog, a conventional opposite-arm and opposite-leg exercise, is shown. The chart abbreviation CNTL is unconfirmed.',
    purpose: 'Learn to hold the trunk steady while opposite limbs move.', equipment: 'Mat.',
    setup: ['Start on hands and knees with your gaze down between your hands.', 'Put your hands beneath your shoulders and knees beneath your hips.', 'Pad your knees with a folded towel if needed. Stop if your wrists or knees hurt.'],
    beats: [['Reach opposite limbs','Reach one arm forward and the opposite leg back as far as your hips stay level, without arching your lower back.',.25],['Return and switch','Place your hand and knee down, then reach with the other pair.',.75]],
    alignment: 'One hand and the opposite knee stay planted. Lengthen through the moving arm and leg without dropping or twisting your waist.',
    sensation: 'Expect light abdominal and buttock effort. Keep your neck relaxed and continue breathing.',
    views: ['side','rear'], pace: 3.5, sources: [bird],
  },
  21: {
    name: 'Prone W raise', alternative: 'The example teaches the shoulder external-rotation component with a supported torso. The chart’s “superman” combination is unconfirmed.',
    purpose: 'Feel gentle shoulder-blade and shoulder rotation effort with the chest supported.', equipment: 'Mat and a thin folded towel for your forehead.',
    setup: ['Lie face down and rest your forehead on a thin folded towel.', 'Bend your elbows with your upper arms angled out to make a W.', 'If your lower back strains, try a pillow under your hips.'],
    beats: [['Lift the W','Gently lift your forearms and hands a little, keeping the W shape.',.5],['Return','Lower slowly and let the arms rest.',.87]],
    alignment: 'Keep your chest, hips and legs supported. The shoulders and arms move together while your neck stays quiet.',
    sensation: 'Feel light work behind the shoulders or between the shoulder blades. Your lower back can stay relaxed.',
    views: ['overhead','side'], sources: [prone],
  },
};
