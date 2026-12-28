// Mat moves lying on the back. Head toward +z, face up; halves[1] (+x) is the figure's right.
import { add, along, bilateral, body, lengths, mix, reach, scale, sub, tiltedTrunk, unit, up } from '../exercises/rig.ts';
import { rotateZ, span } from './common.ts';
import type { FootMode, HandAim, HandMode, HandShape, Half, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { across, bothSides, cross, dot, footAhead, handOn, gripShape, keyframes, legFrom, limbRadius, limbSurface, palmReach, radians, rotate, turn } from './mat-lib.ts';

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
export const rest = { flex: -2.4, knee: -1.5 };

/**
 * An arm resting on the mat, palm down and almost straight, `spread` degrees out from the trunk's
 * side. The hand follows the forearm, so the shoulder keeps a relaxed turn.
 */
export function restingHand(shoulder: Vec, side: Side, spread = 14) {
  const out: Vec = [side * Math.sin(radians(spread)), 0, -Math.cos(radians(spread))];
  const flat = Math.sqrt((54.8 + palmReach) ** 2 - shoulder[1] ** 2);
  const spot = add([shoulder[0], 0, shoulder[2]], scale(out, flat));
  return handOn(shoulder, [spot[0], .8, spot[2]], [0, -1, 0], restingElbow(side));
}

/** The elbow of a resting arm sinks toward the mat. */
const restingElbow = (side: Side): Vec => [side * .8, -1, 0];

export function supinePose(make: (side: Side) => Half & { hand: HandMode; aim?: HandAim; shape?: HandShape; foot_: FootMode }, hip: Vec = [0, lying, hipZ],
  effort?: Vec, hipContact: Vec = [0, 0, hipZ]): Pose {
  const chest: Vec = [0, lying, chestZ];
  const hands: HandMode[] = [];
  const feet: FootMode[] = [];
  const aims: (HandAim | undefined)[] = [];
  const shapes: (HandShape | undefined)[] = [];
  const contacts: Vec[] = [[0, 0, chestZ], hipContact, [0, 0, chestZ + 19]];
  const pose = body((side) => {
    const half = make(side);
    hands.push(half.hand);
    feet.push(half.foot_);
    aims.push(half.aim);
    shapes.push(half.shape);
    return { arm: half.arm, leg: half.leg, foot: half.foot };
  }, [hip, chest], [0, -1.47, 20.95], up, contacts, effort ?? hip);
  pose.floor = true;
  pose.hands = [hands[0], hands[1]];
  pose.feet = [feet[0], feet[1]];
  pose.handAims = [aims[0], aims[1]];
  pose.handShapes = [shapes[0], shapes[1]];
  return pose;
}

// 1. Lying leg raise, knee pull and cross-over. One leg rises straight to 80 degrees, bends and
// comes toward the chest, and the hands take the shin just below the knee and draw it in. The hand
// on the working side then lets go and rests out to the side on the mat, while the opposite hand
// guides the knee across the body: the pelvis rolls 36 degrees with it and both shoulders stay on
// the mat. The knee comes back over the chest, the hand lets go and the leg lowers. The other leg
// rests on the mat. The figure's right leg works first, then the left.
// Values: hip flexion, knee flexion, adduction, pelvis roll (degrees).
const crossRoll = 36;
const pullAcrossFrames = [
  [0, [rest.flex, rest.knee, 0, 0]],
  [.02, [rest.flex, rest.knee, 0, 0]],
  [.21, [80, 4, 0, 0]],
  [.22, [80, 4, 0, 0]],
  [.33, [122, 126, 4, 0]],
  [.35, [122, 126, 4, 0]],
  [.4, [130, 132, 4, 0]],
  [.45, [130, 132, 4, 0]],
  [.61, [120, 120, 26, crossRoll]],
  [.68, [120, 120, 26, crossRoll]],
  [.81, [122, 126, 4, 0]],
  [.83, [122, 126, 4, 0]],
  [1, [rest.flex, rest.knee, 0, 0]],
] as const;

/** The toe direction of a supine foot in line with its knee, pointed 10 degrees, for the same angles as `supineLeg`. */
function supineToes(side: Side, flex: number, knee: number, adduct: number): Vec {
  const k = radians(flex - knee);
  const [f, point] = [radians(flex), radians(10)];
  const [front, shin]: [Vec, Vec] = [[0, Math.cos(k), Math.sin(k)], [0, Math.sin(k), -Math.cos(k)]];
  const inLine = add(scale(front, Math.cos(point)), scale(shin, Math.sin(point)));
  // A leg lying at rest rolls out a little; the turn-out fades as the leg lifts.
  const toes = unit(add(inLine, [side * .28 * (1 - span(flex, rest.flex, 40)), 0, 0]));
  return adduct ? rotate(toes, cross([0, Math.sin(f), -Math.cos(f)], [side, 0, 0]), -radians(adduct)) : toes;
}

export function pullAndCrossOver(p: number): Pose {
  const { first, local } = bothSides(p);
  const working: Side = first ? 1 : -1;
  const [flex, knee, adduct, roll] = keyframes(local, pullAcrossFrames);
  // The hands lift as the knee bends and hold the shin through the pull. The guiding hand keeps it
  // through the sweep; the other goes out to the side, then joins it beside the hips at the end.
  const guide = keyframes(local, [[0, [0]], [.22, [0]], [.36, [1]], [.8, [1]], [.94, [0]], [1, [0]]])[0];
  const pull = keyframes(local, [[0, [0]], [.22, [0]], [.36, [1]], [.44, [1]], [.61, [0]], [1, [0]]])[0];
  const aside = keyframes(local, [[0, [0]], [.43, [0]], [.431, [1]], [.8, [1]], [.95, [0]], [1, [0]]])[0];
  const sweep = roll / crossRoll;
  // Rolling toward the opposite side: a positive turn about z carries +x points up and toward -x.
  const pelvisTurn = working * radians(roll);
  const { hip, joint, contact: hipContact } = rolledPelvis(pelvisTurn, { jointHeight: 8.3 });
  const legs = new Map<Side, { leg: Limb; toes: Vec }>();
  for (const side of [-1, 1] as const) {
    if (side !== working) {
      // The heel of the resting leg stays where it is; the leg rolls out with the pelvis, a third as far.
      const heel = supineLeg([10 * side, lying, hipZ], side, rest.flex, rest.knee)[2];
      const toes = rotateZ(supineToes(side, rest.flex, rest.knee, 0), pelvisTurn * .35);
      legs.set(side, { leg: reach(joint(side), heel, [0, -1, 0], lengths.thigh, lengths.shin), toes });
      continue;
    }
    const own = supineLeg([0, 0, 0], side, flex, knee, adduct);
    legs.set(side, { leg: [joint(side), add(joint(side), rotateZ(own[1], pelvisTurn)), add(joint(side), rotateZ(own[2], pelvisTurn))],
      toes: rotateZ(supineToes(side, flex, knee, adduct), pelvisTurn) });
  }
  const { leg } = legs.get(working)!;
  const front = shinFront(leg, up);
  const axis = unit(sub(leg[2], leg[1]));
  const lateral = scale(unit(cross(axis, front)), working);
  const pose = supinePose((side) => {
    const guiding = side !== working;
    const hold = guiding ? guide : pull;
    // Reaching for the shin draws the shoulder 3 cm forward; it settles back onto the mat for the sweep.
    const lift = guiding ? guide * (1 - sweep) : pull;
    const shoulder: Vec = [13 * side, lying + 3 * lift, chestZ - 1.5 * lift];
    const spread = guiding ? 14 : 14 + 58 * aside;
    let hand = restingHand(shoulder, side, spread);
    if (!guiding && aside > 0 && aside < 1) {
      // Sliding back to the hip, the arm lifts clear of the mat.
      const spot = add(hand.contact, [0, 14 * Math.sin(Math.PI * aside), 0]);
      hand = handOn(shoulder, spot, [0, -1, 0], restingElbow(side));
    }
    let shape: HandShape | undefined;
    if (hold > 0) {
      // Each hand takes its own side of the shin, the fingers wrapped over the front: the guiding
      // hand just below the knee, the other one next to it. Guiding the knee across, the palm moves
      // over the shin to its upper, outer side and presses there, the fingers in line with the forearm.
      const wrap = guiding ? 1 - .8 * sweep : .75;
      const fraction = guiding ? .13 : .35;
      const angle = radians(guiding ? -50 + 75 * sweep : 50);
      const toward = unit(add(scale(front, Math.cos(angle)), scale(lateral, Math.sin(angle))));
      const contact = limbSurface(leg[1], leg[2], 'shin', fraction, toward, .8);
      // The hand arrives along the surface normal, so its path stays clear of the moving leg.
      const start = hand.contact;
      // Going out to the side, it opens in a high arc, so the elbow only reaches the mat at the end.
      const rise = aside ? 22 * Math.sin(Math.PI * hold ** .6) : 12 * Math.sin(Math.PI * hold);
      const wide = add(scale(toward, 6), scale(lateral, guiding ? -13 : 16));
      const lifted = add(mix(start, add(contact, scale(wide, (1 - hold) ** .5)), hold), [0, rise, 0]);
      const palm = turn([0, -1, 0], scale(toward, -1), hold);
      hand = handOn(shoulder, lifted, palm, turn(restingElbow(side), [side, -.4, -.6], Math.min(1, 2 * hold)), scale(lateral, guiding ? 1 : -1), hold ** 3 * wrap);
      const curl = gripShape(limbRadius('shin', fraction), .8);
      const closed = hold ** 3 * (guiding ? wrap : 1);
      shape = { knuckles: curl.knuckles * closed, fingers: curl.fingers * closed };
    }
    const own = legs.get(side)!;
    return { arm: hand.arm, aim: hand.aim, shape, hand: hold > 0 || (!guiding && aside > 0 && aside < 1) ? 'wrap' : 'floor', leg: own.leg,
      foot: add(own.leg[2], scale(own.toes, 14)), foot_: 'free' };
  }, hip, leg[1], hipContact);
  pose.footAims = [legs.get(-1)!.toes, legs.get(1)!.toes];
  return pose;
}

/**
 * The hip centre and hip joints of a supine pelvis rolled `angle` radians about its long axis, and
 * the point of the mat under it. It rolls over its lower buttock, so its centre rises only as far as
 * the drawn trunk and the root of the lower thigh, turned `thighTurn` from upright, need.
 * `jointHeight` keeps the lower hip joint at least that high, for a leg that stays resting on the mat.
 */
export function rolledPelvis(angle: number, { thighTurn, jointHeight = 0 }: { thighTurn?: number; jointHeight?: number } = {}) {
  const tilt = Math.abs(Math.sin(angle));
  const trunk = Math.hypot(14 * tilt, 8.5 * Math.cos(angle));
  const thigh = thighTurn === undefined ? 0 : 10 * tilt - 4.7 * Math.cos(thighTurn) + 7.7 * Math.abs(Math.sin(thighTurn));
  const height = Math.max(lying, trunk, thigh, jointHeight + 10 * tilt);
  const hip: Vec = [0, height, chestZ - Math.sqrt(lengths.trunk ** 2 - (height - lying) ** 2)];
  // A lower leg that keeps resting takes the weight at its hip as soon as the pelvis starts to roll.
  const contact: Vec = [jointHeight ? -10 * Math.sign(angle) * Math.min(1, tilt / .1) : -13 * Math.sin(angle), 0, hipZ];
  return { hip, contact, joint: (side: Side) => add(hip, rotateZ([10 * side, 0, 0], angle)) };
}

// 3. Windshield wipers, straight legs. Both legs point straight up, together, and lower a small
// way (30 degrees) to one side and back, then to the other. The pelvis rolls with them (half of
// the turn), the hips supply the rest, and the shoulders and arms stay flat on the mat.
const straightDrop = radians(30);

export function straightWipers(p: number): Pose {
  const { sign, amount } = bilateral(p);
  const legsTurn = -sign * straightDrop * amount;
  const pelvisTurn = legsTurn * .5;
  const { hip, joint: jointOf, contact } = rolledPelvis(pelvisTurn);
  return supinePose((side) => {
    const shoulder: Vec = [13 * side, lying, chestZ];
    const elbow = along(shoulder, [side * .94, -.16, -.3], lengths.upper);
    const wrist = along(elbow, [side * .94, -.085, -.3], lengths.fore);
    const joint = jointOf(side);
    // The legs touch: knees 12 cm and ankles 9 cm apart, knees almost straight.
    const local = supineLeg([10 * side, 0, 0], side, 90, 4, 3.6);
    const leg: Limb = [joint, add(joint, rotateZ(sub(local[1], local[0]), legsTurn)), add(joint, rotateZ(sub(local[2], local[0]), legsTurn))];
    return { arm: [shoulder, elbow, wrist], hand: 'floor', leg, foot: add(leg[2], rotateZ([0, -2, 14], legsTurn)), foot_: 'free' };
  }, hip, undefined, contact);
}

/**
 * Where the top ankle rests in the figure four. The lower shin lies on the front of the support
 * thigh at `fraction`, and the ankle joint sits `past` cm beyond the middle of the thigh and `gap` cm above its surface, so the
 * heel and the shoe hang clear of its outer side.
 */
function crossedAnkle(supportLeg: Limb, front: Vec, outward: Vec, fraction: number, past: number, gap: number): Vec {
  return add(limbSurface(supportLeg[0], supportLeg[1], 'thigh', fraction, front, gap), scale(outward, past));
}

/** The top ankle's path from its planted place, up and over the support knee, to its resting place. */
function crossingPath(planted: Vec, crossed: Vec, c: number): Vec {
  // High enough for the shoe, which hangs below the ankle, to clear the support knee.
  const via = add(mix(planted, crossed, .5), [0, 57, 0]);
  return add(add(scale(planted, (1 - c) ** 2), scale(via, 2 * c * (1 - c))), scale(crossed, c * c));
}

// 2. Figure-four stretch. Lying with both knees bent and the feet flat, the figure crosses its
// right ankle over the left knee, lets the right knee open out, then lifts the left foot and pulls
// the left thigh toward the chest with the hands clasped behind it (the right hand through the gap
// between the legs). Then it lowers, uncrosses and repeats with the left ankle over the right knee.
// The feet use 'free' hints with explicit aims: a planted foot's sole is level on the mat.
const hook = { flex: 50, knee: 111 }; // Ankle joint 6 cm above the mat.
// Pulled in, the pelvis tucks under and the tailbone leaves the mat, as it does in a real pull. That
// lets the thighs come nearer the chest without asking for more turn-out from the crossed hip.
const tuck = 20;

export function figureFour(p: number): Pose {
  const { first, local } = bothSides(p);
  const crossing: Side = first ? 1 : -1;
  const support = -crossing as Side;
  const [c, lift, hold] = keyframes(local, [
    [0, [0, 0, 0]], [.01, [0, 0, 0]], [.235, [1, 0, 0]], [.245, [1, 0, 0]],
    [.45, [1, 1, 1]], [.52, [1, 1.1, 1]], [.6, [1, 1.1, 1]], [.77, [1, 0, 0]], [1, [0, 0, 0]],
  ]);
  // Curling up a little, the chest rises off the flattened lower back.
  const chest: Vec = [0, lying + .22 * Math.min(1, lift * 4), chestZ];
  const trunk = tiltedTrunk(chest, [0, -.053 * Math.min(1, lift * 4), -1], up, radians(tuck) * lift);
  const supportLeg = supineLeg(trunk.joint(support), support, hook.flex + 61 * lift, hook.knee - 21 * Math.min(1, lift));
  const thighAxis = unit(sub(supportLeg[1], supportLeg[0]));
  const front = unit(scale(across(sub(supportLeg[2], supportLeg[1]), thighAxis), -1));
  const crossed = crossedAnkle(supportLeg, front, [support, 0, 0], .95, 4, 3.4);
  const planted = supineLeg([crossing * 10, lying, hipZ], crossing, hook.flex, hook.knee);
  const crossHip = trunk.joint(crossing);
  const ankle = crossingPath(planted[2], crossed, c);
  // The knee opens to the side and a little toward the chest, which keeps the hip's outward turn near 65 degrees.
  const swivel = -crossing * radians(30 - 7 * Math.min(1, lift));
  const open = rotate([crossing, 0, 0], sub(crossed, crossHip), swivel);
  const crossLeg = reach(crossHip, ankle, mix(unit(sub(planted[1], mix(crossHip, planted[2], .5))), open, c), lengths.thigh, lengths.shin);
  // Planted soles are level; a lifted foot flexes toward a right angle with the shin.
  const level: Vec = [0, 0, -1];
  // The crossing foot heads the way its own knee faces, held at a right angle to protect that knee.
  const crossAim = turn(level, footAhead(crossLeg, 0), Math.min(1, c * 2.5));
  const supportShin = unit(sub(supportLeg[2], supportLeg[1]));
  const supportAim = turn(level, across([0, 1, -.3], supportShin), Math.min(1, lift));
  const posterior = scale(front, -1);
  const supportLateral = scale(unit(cross(thighAxis, front)), support);
  const pose = supinePose((side) => {
    const shoulder: Vec = [13 * side, lying + 6.5 * hold, chestZ - 2 * hold];
    // The hands rest out from the trunk, clear of the opening crossed thigh.
    let hand = restingHand(shoulder, side, 35);
    let shape: HandShape | undefined;
    if (side === crossing && c > 0) {
      // As the crossing knee opens out, its hand moves in onto the belly, ready to pass between the legs.
      const r = 1 - (1 - Math.min(1, c * 1.7)) ** 2; // Slows as it arrives.
      const spot = add(mix(hand.contact, [side, lying + 10, -4], r), [0, 14 * Math.sin(Math.PI * r), 0]);
      hand = handOn(shoulder, spot, [0, -1, 0], [side, -.6 + .67 * Math.sin(Math.PI * Math.sqrt(r)), 0]);
    }
    if (hold > 0) {
      // Each hand comes to its own side of the thigh, then slides round to the back of it with the
      // fingers leading, one hand above the other: the support side's hand from outside, the
      // crossing side's hand through the gap between the legs.
      const outer = side === support;
      const outward = outer ? supportLateral : scale(supportLateral, -1);
      const [arrive, wrap] = [span(hold, 0, .55), span(hold, .4, 1)];
      const round = radians(105 - 63 * wrap);
      const toward = add(scale(posterior, Math.cos(round)), scale(outward, Math.sin(round)));
      const ahead = add(scale(posterior, Math.sin(round)), scale(outward, -Math.cos(round)));
      const fraction = outer ? .7 : .52;
      const contact = limbSurface(supportLeg[0], supportLeg[1], 'thigh', fraction, toward, .8 + (outer ? 6 : 1.5) * (1 - wrap));
      const point = add(mix(hand.contact, contact, arrive), [0, 5 * Math.sin(Math.PI * arrive), 0]);
      const bow = outer ? turn(restingElbow(side), [side, -.3, -.3], hold) : turn([side, -.6, 0], [side * (.5 - .34 * wrap), -.8, -.5], Math.min(1, 2 * hold));
      hand = handOn(shoulder, point, turn([0, -1, 0], scale(toward, -1), arrive), bow, ahead, .8 * wrap);
      const curl = gripShape(limbRadius('thigh', fraction), .8);
      const closed = span(hold, .6, 1);
      shape = { knuckles: curl.knuckles * closed, fingers: curl.fingers * closed };
    }
    const leg = side === support ? supportLeg : crossLeg;
    return { arm: hand.arm, aim: hand.aim, shape, hand: hold > 0 || (side === crossing && c > 0) ? 'wrap' : 'floor', leg, foot: add(leg[2], side === support ? supportAim : crossAim), foot_: 'free' };
  }, trunk.hip, supportLeg[0], [0, 0, hipZ + 24 * Math.min(1, lift * 8)]);
  pose.spine = trunk.spine;
  pose.pelvis = trunk.pelvis;
  pose.footAims = crossing === 1 ? [supportAim, crossAim] : [crossAim, supportAim];
  return pose;
}

// 2b. Figure-four hip rotation. The same setup without the pull: one ankle crosses over the other
// knee, whose foot stays planted a little wide of the hip. The top ankle hooks over the outer front
// of that knee and presses it inward and down three times. The knee swings about the line from the
// hip to the planted foot, so the hip underneath turns inward, and the shoe rolls a little onto its
// inner edge. The arms and the pelvis stay on the mat. Then the other side.
const plantedAt = { x: 14, y: 6.07, z: -75.5 };
const press = { knee: radians(38), shoe: radians(16), edge: 3.5 };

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
    [0, [0, 0]], [.01, [0, 0]], [.22, [1, 0]], [.24, [1, 0]],
    [.31, [1, 1]], [.34, [1, 1]], [.42, [1, 0]], [.5, [1, 1]], [.53, [1, 1]], [.61, [1, 0]], [.67, [1, 1]], [.7, [1, 1]],
    [.76, [1, 0]], [.78, [1, 0]], [.99, [0, 0]], [1, [0, 0]],
  ]);
  const supportLeg = plantedLeg(support, swing);
  const thighAxis = unit(sub(supportLeg[1], supportLeg[0]));
  const front = unit(scale(across(sub(supportLeg[2], supportLeg[1]), thighAxis), -1));
  const outer = scale(unit(cross(thighAxis, front)), support);
  const outward = dot(outer, [support, 0, 0]) < 0 ? scale(outer, -1) : outer;
  // The ankle hooks over the front of the thigh just above the knee, past its outer side.
  const crossed = crossedAnkle(supportLeg, front, outward, .84, 7, 1.4);
  const planted = plantedLeg(crossing, 0);
  const ankle = crossingPath(planted[2], crossed, c);
  // As in the stretch, the top knee opens to the side and a little toward the chest.
  const open = rotate([crossing, 0, 0], sub(crossed, planted[0]), -crossing * radians(45 - 17 * swing));
  const crossLeg = reach(planted[0], ankle, mix(unit(sub(planted[1], mix(planted[0], planted[2], .5))), open, c), lengths.thigh, lengths.shin);
  const crossAim = turn([0, 0, -1], footAhead(crossLeg, -4), Math.min(1, c * 2.5));
  const supportAim: Vec = [0, 0, -1];
  const tilt = press.shoe * swing;
  const pose = supinePose((side) => {
    const { arm, aim } = restingHand([13 * side, lying, chestZ], side, 72);
    return { arm, aim, hand: 'floor', leg: side === support ? supportLeg : crossLeg,
      foot: side === support ? along(supportLeg[2], supportAim, 14) : along(crossLeg[2], crossAim, 14), foot_: 'free' };
  }, undefined, supportLeg[0]);
  // Rolled onto its inner edge, the planted sole turns a little outward.
  const supportSole: Vec = [support * Math.sin(tilt), -Math.cos(tilt), 0];
  pose.footAims = crossing === 1 ? [supportAim, crossAim] : [crossAim, supportAim];
  pose.soleAims = crossing === 1 ? [supportSole, undefined] : [undefined, supportSole];
  return pose;
}
