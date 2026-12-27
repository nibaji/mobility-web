// Mat moves lying on the back. Head toward +z, face up; halves[1] (+x) is the figure's right.
import { add, along, bilateral, body, lengths, mix, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import { rotateZ } from './common.ts';
import type { FootMode, HandAim, HandMode, Half, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { across, bothSides, cross, dot, handOn, palmCentre, keyframes, legFrom, limbSurface, radians, rotate, turn } from './mat-lib.ts';

// As in mat.ts and the catalogue's floor drills: joint centres 9 cm above the mat.
export const lying = 9;
export const hipZ = -28;
export const chestZ = 23;

/** A supine leg from hip flexion `flex`, knee flexion `knee` and adduction `adduct` (degrees, + toward the midline). */
export function supineLeg(hip: Vec, side: Side, flex: number, knee: number, adduct = 0): Limb {
  const [f, k] = [radians(flex), radians(flex - knee)];
  let thigh: Vec = [0, Math.sin(f), -Math.cos(f)];
  let shin: Vec = [0, Math.sin(k), -Math.cos(k)];
  if (adduct) {
    const axis = unit(cross(thigh, [side, 0, 0]));
    thigh = rotate(thigh, axis, -radians(adduct));
    shin = rotate(shin, axis, -radians(adduct));
  }
  return legFrom(hip, thigh, shin);
}

/** The anterior direction of a shin: away from the back of the thigh, or `fallback` when the knee is straight. */
export function shinFront(leg: Limb, fallback: Vec): Vec {
  const axis = unit(sub(leg[2], leg[1]));
  const thigh = sub(leg[1], leg[0]);
  const front = across(thigh, axis);
  const size = Math.hypot(...front);
  return size > 4 ? unit(front) : unit(add(fallback, front));
}

// A resting leg lies almost straight on the mat: the calf and the heel rest on it.
export const rest = { flex: -3.5, knee: -2.7 };

/** A relaxed supine foot: toes up, turned out a little. */
export function relaxedToes(leg: Limb, side: Side): Vec {
  return add(leg[2], [side * 4, 14, 0]);
}

/** Palm-down hand on the mat beside the hip. */
export function restingHand(shoulder: Vec, side: Side, z = -30) {
  return handOn(shoulder, [side * 25, .8, z], [0, -1, 0], [side, .2, 0], [0, 0, -1], 1);
}

export function supinePose(make: (side: Side) => Half & { hand: HandMode; aim?: HandAim; foot_: FootMode }, hip: Vec = [0, lying, hipZ],
  effort?: Vec): Pose {
  const chest: Vec = [0, lying, chestZ];
  const hands: HandMode[] = [];
  const feet: FootMode[] = [];
  const aims: (HandAim | undefined)[] = [];
  const contacts: Vec[] = [[0, 0, chestZ], [0, 0, hipZ], [0, 0, chestZ + 19]];
  const pose = body((side) => {
    const half = make(side);
    hands.push(half.hand);
    feet.push(half.foot_);
    aims.push(half.aim);
    return { arm: half.arm, leg: half.leg, foot: half.foot };
  }, [hip, chest], [0, -1.47, 20.95], up, contacts, effort ?? hip);
  pose.floor = true;
  pose.hands = [hands[0], hands[1]];
  pose.feet = [feet[0], feet[1]];
  pose.handAims = [aims[0], aims[1]];
  return pose;
}

// 1. Lying leg raise, knee pull and cross-over. One leg rises straight to about 70 degrees, bends
// and comes toward the chest, and the hands take the shin just below the knee and draw it in. Still
// holding it, they sweep the knee across the body to the opposite side: the pelvis rolls with it
// while both shoulders stay on the mat. The knee comes back to the chest, the hands let go and the
// leg lowers. The other leg rests on the mat. The figure's right leg works first, then the left.
// Values: hip flexion, knee flexion, adduction, pelvis roll (degrees).
const pullAcrossFrames = [
  [0, [rest.flex, rest.knee, 0, 0]],
  [.03, [rest.flex, rest.knee, 0, 0]],
  [.2, [70, 4, 0, 0]],
  [.23, [70, 4, 0, 0]],
  [.33, [116, 122, 4, 0]],
  [.38, [130, 132, 4, 0]],
  [.43, [130, 132, 4, 0]],
  [.6, [128, 132, 32, 26]],
  [.68, [128, 132, 32, 26]],
  [.81, [122, 126, 4, 0]],
  [.83, [116, 122, 4, 0]],
  [.99, [rest.flex, rest.knee, 0, 0]],
  [1, [rest.flex, rest.knee, 0, 0]],
] as const;

export function pullAndCrossOver(p: number): Pose {
  const { first, local } = bothSides(p);
  const working: Side = first ? 1 : -1;
  const [flex, knee, adduct, roll] = keyframes(local, pullAcrossFrames);
  // The hands lift as the knee bends, hold the shin through the pull and the sweep, and return to the mat.
  const reachOut = keyframes(local, [[0, [0]], [.23, [0]], [.36, [1]], [.8, [1]], [.92, [0]], [1, [0]]])[0];
  // Reaching for the shin draws the shoulders 3 cm forward; they settle back onto the mat for the sweep.
  const lift = reachOut * (1 - roll / 26);
  // Rolling toward the opposite side: a positive turn about z carries +x points up and toward -x.
  const pelvisTurn = working * radians(roll);
  const { hip, joint } = rolledPelvis(pelvisTurn, 8.6);
  const legs = new Map<Side, Limb>();
  for (const side of [-1, 1] as const) {
    if (side !== working) { legs.set(side, supineLeg(joint(side), side, rest.flex, rest.knee)); continue; }
    const own = supineLeg([0, 0, 0], side, flex, knee, adduct);
    legs.set(side, [joint(side), add(joint(side), rotateZ(own[1], pelvisTurn)), add(joint(side), rotateZ(own[2], pelvisTurn))]);
  }
  const leg = legs.get(working)!;
  const front = shinFront(leg, up);
  const axis = unit(sub(leg[2], leg[1]));
  const lateral = unit(cross(axis, front)); // The right leg's lateral side; the left leg's medial side.
  return supinePose((side) => {
    const shoulder: Vec = [13 * side, lying + 3 * lift, chestZ - 1.5 * lift];
    let hand = restingHand(shoulder, side);
    if (reachOut > 0) {
      // Each hand takes its own side of the shin, over the top: palms 50 degrees from the front.
      const toward = unit(add(front, scale(lateral, side * Math.tan(radians(50)))));
      const contact = limbSurface(leg[1], leg[2], 'shin', .12, toward, .8);
      // The hand arrives along the surface normal, so its path stays clear of the moving leg.
      const lifted = add(mix([side * 25, .8, -30], add(contact, scale(toward, 10 * (1 - reachOut))), reachOut), [0, 6 * Math.sin(Math.PI * reachOut), 0]);
      const palm = turn([0, -1, 0], scale(toward, -1), reachOut);
      // The arm that crosses the chest turns its elbow from the side toward the feet, and its fingers
      // along the shin, out of the fold of the knee.
      const crossing = side === working ? roll / 26 : 0;
      const holding: Vec = mix([side, -.4, -.2], [side * .5, .2, -1], crossing);
      hand = handOn(shoulder, lifted, palm, mix([side, .2, 0], holding, reachOut), crossing > 0 ? axis : [0, 0, -1], crossing > 0 ? crossing : 1 - reachOut);
    }
    const own = legs.get(side)!;
    return { arm: hand.arm, aim: hand.aim, hand: reachOut > 0 ? 'wrap' : 'floor', leg: own,
      foot: relaxedToes(own, side), foot_: 'free' };
  }, hip, leg[1]);
}

/**
 * The hip centre and hip joints of a supine pelvis rolled `angle` radians about its long axis. As in
 * the bent-knee drill (mat.ts), it rests on its edge, so its centre rises. `jointHeight` keeps the
 * lower hip joint at least that high, for a leg that stays resting on the mat.
 */
function rolledPelvis(angle: number, jointHeight = 0) {
  const edge = Math.hypot(14.4 * Math.sin(angle), 8.7 * Math.cos(angle));
  const height = Math.max(lying, edge + 2 * Math.abs(Math.sin(angle)), jointHeight + 10 * Math.abs(Math.sin(angle)));
  const hip: Vec = [0, height, chestZ - Math.sqrt(lengths.trunk ** 2 - (height - lying) ** 2)];
  return { hip, joint: (side: Side) => add(hip, rotateZ([10 * side, 0, 0], angle)) };
}

// 3. Windshield wipers, straight legs. Both legs point straight up, together, and lower a small
// way (30 degrees) to one side and back, then to the other. The pelvis rolls with them (half of
// the turn), the hips supply the rest, and the shoulders and arms stay flat on the mat.
const straightDrop = radians(30);

export function straightWipers(p: number): Pose {
  const { sign, amount } = bilateral(p);
  const legsTurn = -sign * straightDrop * amount;
  const pelvisTurn = legsTurn * .5;
  const { hip, joint: jointOf } = rolledPelvis(pelvisTurn);
  return supinePose((side) => {
    const shoulder: Vec = [13 * side, lying, chestZ];
    const elbow = along(shoulder, [side * .94, -.16, -.3], lengths.upper);
    const wrist = along(elbow, [side * .94, -.085, -.3], lengths.fore);
    const joint = jointOf(side);
    // The legs touch: knees 12 cm and ankles 9 cm apart, knees almost straight.
    const local = supineLeg([10 * side, 0, 0], side, 90, 4, 3.6);
    const leg: Limb = [joint, add(joint, rotateZ(sub(local[1], local[0]), legsTurn)), add(joint, rotateZ(sub(local[2], local[0]), legsTurn))];
    return { arm: [shoulder, elbow, wrist], hand: 'floor', leg, foot: add(leg[2], rotateZ([0, -2, 14], legsTurn)), foot_: 'free' };
  }, hip);
}

/** Arm resting out to the side on the mat, a little below shoulder level, palm down (as in mat.ts). */
export function sideArm(shoulder: Vec, side: Side) {
  return handOn(shoulder, add(shoulder, [side * 50, -8.2, -15.6]), [0, -1, 0], [side * .3, .2, 1], [side, 0, -.3], 1);
}

// 2. Figure-four stretch. Lying with both knees bent and the feet flat, the figure crosses its
// right ankle over the left knee, lets the right knee open out, then lifts the left foot and pulls
// the left thigh toward the chest with the hands clasped behind it (the right hand through the gap
// between the legs). Then it lowers, uncrosses and repeats with the left ankle over the right knee.
// The feet use 'free' hints with explicit aims: a planted foot's sole is level on the mat.
const hook = { flex: 50, knee: 111 }; // Ankle joint 6 cm above the mat.

export function figureFour(p: number): Pose {
  const { first, local } = bothSides(p);
  const crossing: Side = first ? 1 : -1;
  const support = -crossing as Side;
  const [cross4, lift, hold] = keyframes(local, [
    [0, [0, 0, 0]], [.04, [0, 0, 0]], [.24, [1, 0, 0]], [.3, [1, 0, 0]],
    [.48, [1, 1, 1]], [.56, [1, 1.1, 1]], [.68, [1, 1.1, 1]], [.8, [1, 0, 0]], [.97, [0, 0, 0]], [1, [0, 0, 0]],
  ]);
  const supportLeg = supineLeg([support * 10, lying, hipZ], support, hook.flex + 62 * lift, hook.knee - 6 * Math.min(1, lift));
  const thighAxis = unit(sub(supportLeg[1], supportLeg[0]));
  const front = unit(scale(across(sub(supportLeg[2], supportLeg[1]), thighAxis), -1));
  // The crossing ankle rests on the front of the support thigh just above the knee.
  const crossed = limbSurface(supportLeg[0], supportLeg[1], 'thigh', .8, add(front, [crossing * .25, 0, 0]), 4);
  const planted = supineLeg([crossing * 10, lying, hipZ], crossing, hook.flex, hook.knee);
  const crossHip: Vec = [crossing * 10, lying, hipZ];
  // The ankle rises clear of the support knee on its way over.
  const via = add(mix(planted[2], crossed, .5), [0, 22, 0]);
  const c = cross4;
  const ankle = add(add(scale(planted[2], (1 - c) ** 2), scale(via, 2 * c * (1 - c))), scale(crossed, c * c));
  const crossLeg = reach(crossHip, ankle, mix(unit(sub(planted[1], mix(crossHip, planted[2], .5))), [crossing, .5, .15], c),
    lengths.thigh, lengths.shin);
  const crossShin = unit(sub(crossLeg[2], crossLeg[1]));
  // Planted soles are level; a lifted foot flexes toward a right angle with the shin.
  const level: Vec = [0, 0, -1];
  const crossAim = turn(level, across([0, .6, 1], crossShin), Math.min(1, c * 1.3));
  const supportShin = unit(sub(supportLeg[2], supportLeg[1]));
  const supportAim = turn(level, across([0, 1, -.3], supportShin), Math.min(1, lift));
  const posterior = scale(front, -1);
  const supportLateral = scale(unit(cross(thighAxis, front)), support);
  const pose = supinePose((side) => {
    const shoulder: Vec = [13 * side, lying + 3 * hold, chestZ - 1.5 * hold];
    // The hands rest higher beside the trunk, clear of the opening crossed thigh.
    let hand = restingHand(shoulder, side, -12);
    if (side === crossing && c > 0) {
      // As the crossing knee opens out, its hand moves in onto the belly, ready to pass between the legs.
      const r = Math.min(1, c * 1.6);
      const belly = add(mix([side * 25, .8, -12], [side * 5, lying + 12, -10], r), [0, 6 * Math.sin(Math.PI * r), 0]);
      hand = handOn(shoulder, belly, [0, -1, 0], [side, .2, 0], [0, 0, -1], 1);
    }
    if (hold > 0) {
      // Each hand takes the back of the thigh from its own side: the support side's hand from
      // outside, the crossing side's hand through the gap between the legs.
      const outward = side === support ? supportLateral : scale(supportLateral, -1);
      const toward = unit(add(posterior, scale(outward, .9)));
      const contact = limbSurface(supportLeg[0], supportLeg[1], 'thigh', .62, toward, 1);
      // The crossing side's hand comes over the belly into the gap under the crossed shin; the other comes round the outside.
      const over = side === support ? limbSurface(supportLeg[0], supportLeg[1], 'thigh', .62, add(outward, scale(front, .3)), 14)
        : [support * 2, 30, hipZ + 14] as Vec;
      const start = palmCentre(hand.arm[2], hand.aim);
      const r = hold;
      const point = add(add(add(scale(start, (1 - r) ** 2), scale(over, 2 * r * (1 - r))), scale(contact, r * r)),
        add([0, 6 * Math.sin(Math.PI * r), 0], scale(toward, side === support ? 0 : 16 * r * (1 - r) ** .7)));
      // Holding, the fingers wrap round the back of the thigh toward the other hand.
      hand = handOn(shoulder, point, turn([0, -1, 0], scale(toward, -1), r), mix([side, .2, 0], [side, -.3, -.2], r),
        r < .5 ? [0, 0, -1] : scale(outward, -1), r < .5 ? 1 - r * 2 : r - .5);
    }
    const leg = side === support ? supportLeg : crossLeg;
    return { arm: hand.arm, aim: hand.aim, hand: hold > 0 ? 'wrap' : side === crossing && c > 0 ? 'open' : 'floor', leg, foot: add(leg[2], side === support ? supportAim : crossAim), foot_: 'free' };
  }, undefined, supportLeg[0]);
  pose.footAims = crossing === 1 ? [supportAim, crossAim] : [crossAim, supportAim];
  return pose;
}

// 2b. Figure-four hip rotation. The same setup without the pull: one ankle crosses over the other
// knee, whose foot stays planted a little wide of the hip. The top ankle hooks over the outer front
// of that knee and presses it inward and down three times. The knee swings about the line from the
// hip to the planted foot, so the hip underneath turns inward, and the shoe rolls a little onto its
// inner edge. The arms and the pelvis stay on the mat. Then the other side.
const plantedAt = { x: 14, y: 6.07, z: -75.5 };
const press = { knee: radians(38), shoe: radians(9), edge: 3.5 };

/** A bent leg with its foot planted, the knee swung toward the midline by `swing` (0..1). */
function plantedLeg(side: Side, swing: number): Limb {
  const [angle, tilt] = [press.knee * swing, press.shoe * swing];
  // The shoe pivots on its inner edge, `edge` cm toward the midline from the ankle.
  const { edge } = press;
  const x = plantedAt.x - edge + edge * Math.cos(tilt) - plantedAt.y * Math.sin(tilt);
  const y = plantedAt.y * Math.cos(tilt) + edge * Math.sin(tilt);
  return reach([side * 10, lying, hipZ], [side * x, y, plantedAt.z], [-side * Math.sin(angle), Math.cos(angle), 0], lengths.thigh, lengths.shin);
}

export function figureFourRotation(p: number): Pose {
  const { first, local } = bothSides(p);
  const crossing: Side = first ? 1 : -1;
  const support = -crossing as Side;
  const [c, swing] = keyframes(local, [
    [0, [0, 0]], [.02, [0, 0]], [.22, [1, 0]], [.24, [1, 0]],
    [.31, [1, 1]], [.34, [1, 1]], [.42, [1, 0]], [.5, [1, 1]], [.53, [1, 1]], [.61, [1, 0]], [.67, [1, 1]], [.7, [1, 1]],
    [.76, [1, 0]], [.78, [1, 0]], [.98, [0, 0]], [1, [0, 0]],
  ]);
  const supportLeg = plantedLeg(support, swing);
  const thighAxis = unit(sub(supportLeg[1], supportLeg[0]));
  const front = unit(scale(across(sub(supportLeg[2], supportLeg[1]), thighAxis), -1));
  const outer = scale(unit(cross(thighAxis, front)), support);
  const outward = dot(outer, [support, 0, 0]) < 0 ? scale(outer, -1) : outer;
  // The ankle hooks over the front of the thigh just above the knee, toward its outer side.
  const crossed = limbSurface(supportLeg[0], supportLeg[1], 'thigh', .84, add(front, scale(outward, .35)), 2.6);
  const planted = plantedLeg(crossing, 0);
  const via = add(mix(planted[2], crossed, .5), [0, 24, 0]);
  const ankle = add(add(scale(planted[2], (1 - c) ** 2), scale(via, 2 * c * (1 - c))), scale(crossed, c * c));
  const crossLeg = reach(planted[0], ankle, mix(unit(sub(planted[1], mix(planted[0], planted[2], .5))), [crossing, .5, .15], c),
    lengths.thigh, lengths.shin);
  const crossAim = turn([0, 0, -1], across([0, .6, 1], unit(sub(crossLeg[2], crossLeg[1]))), Math.min(1, c * 1.3));
  const supportAim: Vec = [0, 0, -1];
  const tilt = press.shoe * swing;
  const pose = supinePose((side) => {
    const { arm, aim } = sideArm([13 * side, lying, chestZ], side);
    return { arm, aim, hand: 'floor', leg: side === support ? supportLeg : crossLeg,
      foot: side === support ? along(supportLeg[2], supportAim, 14) : along(crossLeg[2], crossAim, 14), foot_: 'free' };
  }, undefined, supportLeg[0]);
  // Rolled onto its inner edge, the planted sole turns a little outward.
  const supportSole: Vec = [support * Math.sin(tilt), -Math.cos(tilt), 0];
  pose.footAims = crossing === 1 ? [supportAim, crossAim] : [crossAim, supportAim];
  pose.soleAims = crossing === 1 ? [supportSole, undefined] : [undefined, supportSole];
  return pose;
}
