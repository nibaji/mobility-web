// Mat moves lying on the back. Head toward +z, face up; halves[1] (+x) is the figure's right.
import { add, along, bilateral, body, lengths, mix, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import { rotateZ } from './common.ts';
import type { FootMode, HandAim, HandMode, Half, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { across, bothSides, cross, handOn, palmCentre, keyframes, legFrom, limbSurface, radians, rotate, turn } from './mat-lib.ts';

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

// 1. Lying leg raise and knee-to-chest pull. One leg rises straight to about 70 degrees, bends and
// comes toward the chest, the hands take the shin just below the knee and draw it in, then let go
// as the leg lowers. The other leg rests on the mat. The figure's right leg works first, then the left.
const legRaiseFrames = [
  [0, [rest.flex, rest.knee, 0]],
  [.04, [rest.flex, rest.knee, 0]],
  [.24, [70, 4, 0]],
  [.31, [70, 4, 0]],
  [.49, [116, 122, 0]],
  [.57, [130, 132, 1]],
  [.68, [130, 132, 1]],
  [.73, [116, 122, 1]],
  [.8, [112, 118, 1]],
  [.97, [rest.flex, rest.knee, 0]],
  [1, [rest.flex, rest.knee, 0]],
] as const;

export function legRaisePull(p: number): Pose {
  const { first, local } = bothSides(p);
  const working: Side = first ? 1 : -1;
  const [flex, knee] = keyframes(local, legRaiseFrames);
  // The hands lift as the knee bends, take the shin, and return to the mat after the pull.
  const reachOut = keyframes(local, [[0, [0]], [.34, [0]], [.52, [1]], [.68, [1]], [.84, [0]], [1, [0]]])[0];
  const legs = new Map<Side, Limb>();
  for (const side of [-1, 1] as const) {
    legs.set(side, side === working ? supineLeg([side * 10, lying, hipZ], side, flex, knee, 4 * Math.min(1, Math.max(0, (flex - 70) / 50)))
      : supineLeg([side * 10, lying, hipZ], side, rest.flex, rest.knee));
  }
  const leg = legs.get(working)!;
  const front = shinFront(leg, up);
  const axis = unit(sub(leg[2], leg[1]));
  const lateral = unit(cross(axis, front)); // The right leg's lateral side; the left leg's medial side.
  return supinePose((side) => {
    // Holding the shin, the shoulder blades draw forward a little, so the shoulders lift 3 cm off the mat.
    const shoulder: Vec = [13 * side, lying + 3 * reachOut, chestZ - 1.5 * reachOut];
    let hand = restingHand(shoulder, side);
    if (reachOut > 0) {
      // Each hand takes its own side of the shin, over the top: palms 50 degrees from the front.
      const toward = unit(add(front, scale(lateral, side * Math.tan(radians(50)))));
      const contact = limbSurface(leg[1], leg[2], 'shin', .12, toward, .8);
      // The hand arrives along the surface normal, so its path stays clear of the moving leg.
      const lifted = add(mix([side * 25, .8, -30], add(contact, scale(toward, 10 * (1 - reachOut))), reachOut), [0, 6 * Math.sin(Math.PI * reachOut), 0]);
      const palm = turn([0, -1, 0], scale(toward, -1), reachOut);
      hand = handOn(shoulder, lifted, palm, mix([side, .2, 0], [side, -.4, -.2], reachOut), [0, 0, -1], 1 - reachOut);
    }
    const own = legs.get(side)!;
    return { arm: hand.arm, aim: hand.aim, hand: reachOut > 0 ? 'wrap' : 'floor', leg: own,
      foot: relaxedToes(own, side), foot_: 'free' };
  }, undefined, legs.get(working)![1]);
}


// 4. Windshield wipers, straight legs. Both legs point straight up, together, and lower a small
// way (30 degrees) to one side and back, then to the other. The pelvis rolls with them (half of
// the turn), the hips supply the rest, and the shoulders and arms stay flat on the mat.
const straightDrop = radians(30);

export function straightWipers(p: number): Pose {
  const { sign, amount } = bilateral(p);
  const legsTurn = -sign * straightDrop * amount;
  const pelvisTurn = legsTurn * .5;
  // As in the bent-knee drill (mat.ts): the rolled pelvis rests on its edge, so its centre rises.
  const rest = Math.hypot(14.4 * Math.sin(pelvisTurn), 8.7 * Math.cos(pelvisTurn));
  const height = Math.max(lying, rest) + 2 * Math.abs(Math.sin(pelvisTurn));
  const hip: Vec = [0, height, chestZ - Math.sqrt(lengths.trunk ** 2 - (height - lying) ** 2)];
  return supinePose((side) => {
    const shoulder: Vec = [13 * side, lying, chestZ];
    const elbow = along(shoulder, [side * .94, -.16, -.3], lengths.upper);
    const wrist = along(elbow, [side * .94, -.085, -.3], lengths.fore);
    const joint = add(hip, rotateZ([10 * side, 0, 0], pelvisTurn));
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

// 2. Lying cross-body knee pull. The right knee comes up toward the chest, the left hand takes the
// outside of the knee and draws it across the body toward the left. The pelvis rolls a little
// with it while both shoulders and the right arm stay on the mat. Then the left knee, mirrored.
const crossFrames = [
  [0, [rest.flex, rest.knee, 0, 0]],
  [.04, [rest.flex, rest.knee, 0, 0]],
  [.2, [118, 126, 8, 0]],
  [.36, [118, 126, 8, 0]],
  [.54, [106, 122, 42, 30]],
  [.66, [106, 122, 42, 30]],
  [.78, [118, 126, 8, 0]],
  [.84, [118, 126, 8, 0]],
  [.995, [rest.flex, rest.knee, 0, 0]],
  [1, [rest.flex, rest.knee, 0, 0]],
] as const;

export function crossBodyPull(p: number): Pose {
  const { first, local } = bothSides(p);
  const working: Side = first ? 1 : -1;
  const [flex, knee, adduct, roll] = keyframes(local, crossFrames);
  const reachOut = keyframes(local, [[0, [0]], [.21, [0]], [.38, [1]], [.7, [1]], [.85, [0]], [1, [0]]])[0];
  // Rolling toward the opposite side: a positive turn about z carries +x points up and toward -x.
  const pelvisTurn = -working * radians(roll);
  const rest3 = Math.hypot(14.4 * Math.sin(pelvisTurn), 8.7 * Math.cos(pelvisTurn));
  const height = Math.max(lying, rest3) + 2 * Math.abs(Math.sin(pelvisTurn));
  const hip: Vec = [0, height, chestZ - Math.sqrt(lengths.trunk ** 2 - (height - lying) ** 2)];
  const legs = new Map<Side, Limb>();
  for (const side of [-1, 1] as const) {
    const joint = add(hip, rotateZ([10 * side, 0, 0], pelvisTurn));
    if (side !== working) { legs.set(side, supineLeg(joint, side, rest.flex, rest.knee)); continue; }
    const local3 = supineLeg([0, 0, 0], side, flex, knee, adduct);
    legs.set(side, [joint, add(joint, rotateZ(local3[1], pelvisTurn)), add(joint, rotateZ(local3[2], pelvisTurn))]);
  }
  const leg = legs.get(working)!;
  const thighAxis = unit(sub(leg[1], leg[0]));
  const front = unit(scale(across(sub(leg[2], leg[1]), thighAxis), -1));
  const lateral = scale(unit(cross(thighAxis, front)), working); // Toward the outside of the working knee.
  return supinePose((side) => {
    const shoulder: Vec = [13 * side, lying, chestZ];
    let hand = restingHand(shoulder, side);
    if (side === -working && reachOut > 0) {
      // The opposite hand holds the outside of the knee, its palm turned in toward the knee.
      const toward = unit(add(lateral, scale(front, 2)));
      const contact = limbSurface(leg[0], leg[1], 'thigh', .84, toward, .8);
      const start = palmOf(hand);
      // The hand comes in from above and outside the knee, so its path stays clear of the leg.
      // The hand travels over the top of the knee (a quadratic curve through a point well clear of it).
      const over = limbSurface(leg[0], leg[1], 'thigh', .9, add(front, scale(lateral, .5)), 22);
      const r = reachOut;
      const lifted = add(add(add(scale(start, (1 - r) ** 2), scale(over, 2 * r * (1 - r))), scale(contact, r * r)),
        add([0, 14 * Math.sin(Math.PI * r) ** .6, 0], scale(toward, 24 * r * (1 - r))));
      hand = handOn(shoulder, lifted, turn([0, -1, 0], scale(toward, -1), reachOut),
        mix([side, .2, 0], [side, -.2, -.3], reachOut), [0, 0, -1], 1 - reachOut);
    }
    const own = legs.get(side)!;
    return { arm: hand.arm, aim: hand.aim, hand: side === -working && reachOut > 0 ? 'wrap' : 'floor', leg: own,
      foot: relaxedToes(own, side), foot_: 'free' };
  }, hip, leg[1]);
}

function palmOf(hand: { arm: Limb; aim: HandAim }) {
  return palmCentre(hand.arm[2], hand.aim);
}

// 3. Figure-four stretch. Lying with both knees bent and the feet flat, the figure crosses its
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
