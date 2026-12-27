// Mat moves. Add one entry per move to `mat`; see registry.ts.
import { add, along, bilateral, body, lengths, linked, midpoint, up } from '../exercises/rig.ts';
import type { Half, Pose, Vec } from '../exercises/rig.ts';
import { rotateZ, routineViews } from './common.ts';
import type { RoutineMove } from './registry.ts';
import { butterfly, ninetyLiftOff, ninetySwitch } from './mat-seated.ts';
import { childToCobra, kneelingSideBend, recliningHero, wideKneeRocks } from './mat-kneeling.ts';
import { figureFour, figureFourRotation, pullAndCrossOver, straightWipers } from './mat-supine.ts';

// Lying on the back as in the catalogue's floor drills (src/exercises/floor.ts): joint centres
// 9 cm above the mat, head toward +z, the hips at z = -28 and the shoulders at z = 23.
const lying = 9;
const hipZ = -28;
const chestZ = 23;
// Half-width and half-depth (cm) of the widest lower-trunk section, used to keep the rolling pelvis on the mat.
const pelvisSection = { width: 14.4, depth: 8.7 };
const roll = 2;

// Windshield wipers with bent knees: hips and knees at right angles, thighs upright. Both knees
// drop to one side and back, then to the other. The pelvis rolls with them (about 60% of the
// drop), the hips supply the rest, and the shoulders and arms stay flat on the mat.
const drop = 58 * Math.PI / 180;
const pelvisShare = .6;

function windshieldWipers(p: number): Pose {
  const { sign, amount } = bilateral(p);
  // Knees drop toward -x in the first half and +x in the second. A positive turn about z carries the knees toward -x.
  const legsTurn = -sign * drop * amount;
  const pelvisTurn = legsTurn * pelvisShare;
  // The rolled pelvis rests on its edge, so its centre rises off the mat. The extra lift keeps
  // the lower buttock and thigh on the mat surface rather than in it.
  const rest = Math.hypot(pelvisSection.width * Math.sin(pelvisTurn), pelvisSection.depth * Math.cos(pelvisTurn));
  const pelvisHeight = Math.max(lying, rest) + roll * Math.abs(Math.sin(pelvisTurn));
  const hip: Vec = [0, pelvisHeight, chestZ - Math.sqrt(lengths.trunk ** 2 - (pelvisHeight - lying) ** 2)];
  const chest: Vec = [0, lying, chestZ];
  const contacts: Vec[] = [[0, 0, chestZ], [0, 0, hipZ], [0, 0, chestZ + 19]];
  const pose = body((side): Half => {
    const shoulder: Vec = [13 * side, lying, chestZ];
    // Arms rest out to the sides, a little below shoulder level, palms down.
    const elbow = along(shoulder, [side * .94, -.16, -.3], lengths.upper);
    const wrist = along(elbow, [side * .94, -.085, -.3], lengths.fore);
    contacts.push([wrist[0], 0, wrist[2]]);
    // Hips and knees at right angles: the thigh points up, the shin toward the feet (-z).
    const joint = add(hip, rotateZ([10 * side, 0, 0], pelvisTurn));
    const thigh = rotateZ(up, legsTurn);
    const leg = linked(joint, thigh, [0, 0, -1], lengths.thigh, lengths.shin);
    // A relaxed foot points away from the shin, toward the ceiling when the legs are upright.
    return { arm: [shoulder, elbow, wrist], leg, foot: add(leg[2], rotateZ([0, 14, -3], legsTurn)) };
  }, [hip, chest], [0, -1.47, 20.95], up, contacts, midpoint(hip, chest));
  pose.floor = true;
  pose.hands = ['floor', 'floor'];
  pose.feet = ['free', 'free'];
  return pose;
}

// Shows the width of the knees and the travel of the hips together.
const frontHigh = { id: 'front-high', label: 'High front view', yaw: 55, elevation: 50 };

export const mat: readonly RoutineMove[] = [
  { key: 'windshield-wipers-bent-knees', duration: 9000, pose: windshieldWipers, still: .25,
    views: [routineViews.fromFeet, routineViews.overhead, routineViews.side] },
  { key: 'lying-leg-raise-knee-pull-and-cross-over', duration: 28000, pose: pullAndCrossOver, still: .325,
    views: [routineViews.oblique, routineViews.overhead, routineViews.side, routineViews.fromFeet] },
  { key: 'figure-four-stretch', duration: 20000, pose: figureFour, still: .3,
    views: [routineViews.oblique, routineViews.side, routineViews.fromFeet] },
  { key: 'figure-four-hip-rotation', duration: 24000, pose: figureFourRotation, still: .16,
    views: [routineViews.fromFeet, routineViews.overhead, routineViews.oblique] },
  { key: 'windshield-wipers-straight-legs', duration: 9000, pose: straightWipers, still: .25,
    views: [routineViews.fromFeet, routineViews.overhead, routineViews.side] },
  { key: 'butterfly-stretch', duration: 12000, pose: butterfly, still: .3,
    views: [routineViews.front, routineViews.overhead, routineViews.oblique] },
  { key: '90-90-hip-switch', duration: 10000, pose: ninetySwitch, still: 0,
    views: [routineViews.overhead, routineViews.front, routineViews.oblique] },
  { key: '90-90-hip-lift-off', duration: 16000, pose: ninetyLiftOff, still: .2,
    views: [routineViews.oblique, routineViews.overhead, routineViews.front] },
  { key: 'kneeling-side-bend', duration: 20000, pose: kneelingSideBend, still: .28,
    views: [routineViews.front, routineViews.oblique, routineViews.side] },
  { key: 'reclined-hero-pose', duration: 14000, pose: recliningHero, still: .5,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'child-s-pose-to-cobra-flow', duration: 14000, pose: childToCobra, still: .5,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'wide-knee-hip-rocks', duration: 9000, pose: wideKneeRocks, still: .25,
    views: [frontHigh, routineViews.side, routineViews.overhead] },
];
