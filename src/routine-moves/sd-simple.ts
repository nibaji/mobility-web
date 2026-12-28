// Standing dynamic moves without equipment (registered in standing-dynamic.ts): wrist, elbow,
// opposite arm, hip, neck and ankle circles. Centimetres, y up, the figure faces +z.
import { add, along, forward, lengths, linked, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { slerp, span, stance, standingHip } from './common.ts';
import { aimHand, isRight } from '../exercises/hand-aim.ts';
import { across, assemble, at, cross, dot, foldedArm, foot, frame, handOnHip, hipHand, plantedLeg, rotate } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';

const deg = Math.PI / 180;
const upright = frame(up, forward);
const level = (hip: Vec): Vec[] => [hip, add(hip, [0, lengths.trunk, 0])];

/** Planted legs from the hip centre to feet `footX` from the midline, toes turned out `toeOut` radians. */
export function plantedLegs(hip: Vec, f: Frame, footX: number = stance.hipHalfWidth, toeOut = .1) {
  return (side: Side) => {
    const { ankle, toe } = foot(side, footX, toeOut);
    return { leg: plantedLeg(at(hip, f, [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
  };
}

export const hangingArm = (side: Side, shoulder: Vec): Limb =>
  linked(shoulder, [side * .1, -1, 0], [side * .17, -1, .06], lengths.upper, lengths.fore);

/**
 * Progress through [start, end] with the speed ramping up over the first `ease` of the span and
 * down over the last, so a circle starts and stops gently. Returns 0..1.
 */
export function ramped(p: number, start: number, end: number, ease = .12) {
  const t = Math.min(1, Math.max(0, (p - start) / (end - start)));
  const total = 1 - ease;
  if (t < ease) return t * t / (2 * ease) / total;
  if (t > 1 - ease) return (total - (1 - t) ** 2 / (2 * ease)) / total;
  return (t - ease / 2) / total;
}

/** Turns in one direction over [start, end]: angle (radians, ramped) and an amplitude that grows and fades. */
function circling(p: number, start: number, end: number, turns: number, ease = .12) {
  const t = Math.min(1, Math.max(0, (p - start) / (end - start)));
  return { angle: 2 * Math.PI * turns * ramped(p, start, end, ease), amount: span(t, 0, ease) * (1 - span(t, 1 - ease, 1)) };
}

/** Circles one way over [a, b] and the other way over [b, c]. */
function bothWays(p: number, a: number, b: number, c: number, turns: number, ease = .12) {
  if (p < b) return circling(p, a, b, turns, ease);
  const back = circling(p, b, c, turns, ease);
  return { ...back, angle: -back.angle };
}

// Wrist circles: the arms rise forward to shoulder height with soft elbows and relaxed hands; the
// hands circle slowly twice one way (up, out, down, in), twice the other way, then lower.
function wristCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const raised = span(p, 0, .1) * (1 - span(p, .9, 1));
  const { angle, amount } = bothWays(p, .1, .5, .9, 2);
  return assemble({
    spine: level(hip), chest: upright, head: up, hands: ['open', 'open'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright),
    arms: (side, shoulder) => linked(shoulder, slerp([side * .1, -1, 0], [side * .1, -.08, 1], raised),
      slerp([side * .17, -1, .06], [-side * .07, .03, 1], raised), lengths.upper, lengths.fore),
    handAims: (side, arm) => {
      const fore = unit(sub(arm[2], arm[1]));
      // Extension 60 and flexion 65 degrees, ulnar (outward) 28 and radial (inward) 18 degrees: about
      // nine tenths of the usual 70, 80, 30 and 20.
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const vertical = Math.tan((c > 0 ? 60 : 65) * deg) * c;
      const sideways = Math.tan((s > 0 ? 28 : 18) * deg) * s;
      const fingers = unit(add(fore, scale(add(scale(up, vertical), [side * sideways, 0, 0]), amount)));
      return { fingers, palm: across(slerp([-side, 0, 0], [0, -1, 0], raised), fingers) };
    },
  });
}

// Elbow circles: the fingertips rest on the tops of the shoulders and the elbows draw big circles,
// three forward (the top of the circle moving forward) and three backward. Each elbow travels on a
// cone about a line 27 degrees in front of the shoulders, from about 45 to 140 degrees of elevation.
// The fingertips stay on one spot, so the shoulder, elbow, forearm and wrist all turn a little as the
// elbow goes round. Those angles are short Fourier series in the place on the circle (0 at the top, a
// quarter turn in front); the coefficients came from a search that kept the fingertips on the spot,
// the hand out of the shoulder and 4 cm clear of the head and neck, and every joint inside its range.
export const elbowCircle = {
  lead: 27 * deg, level: 4 * deg, cone: 47 * deg, rest: .78 * Math.PI,
  // As [1, cos, sin, cos 2, sin 2], in radians.
  /** Upper-arm rotation: 0 folds the elbow level toward the front, a quarter turn folds it upward. */
  rotation: [1.997, 0.343, -0.043, 0.087, -0.089],
  bend: [2.463, -0.098, 0.018, 0.037, -0.013],
  forearm: [1.458, -0.04, -0.007, -0.012, 0.002], wrist: [-0.879, -0.335, 0.052, 0.004, 0.003], tilt: [0.161, -0.122, -0.105, -0.062, 0.032],
  /** Travel of the shoulder itself in centimetres as [1, cos, sin]. */
  lift: [0.445, 0.528, 0.602], forward: [-0.261, -3.041, 3.496],
  /** Bent fingers, and the spot they rest on: this far from the shoulder joint, on its top. */
  fingers: { knuckles: 1.042, fingers: 0.19 },
  spot: { distance: 5.8, direction: unit([0.01, 1, -0.182]) },
};
const wave = (weights: readonly number[], t: number) =>
  [1, Math.cos(t), Math.sin(t), Math.cos(2 * t), Math.sin(2 * t)].reduce((sum, term, i) => sum + term * (weights[i] ?? 0), 0);

/** The arm with its elbow at `turn` on the circle. */
export function elbowAt(side: Side, rest: Vec, turn: number) {
  const { lead, level: rise, cone } = elbowCircle;
  const axis: Vec = [side * Math.cos(lead) * Math.cos(rise), Math.sin(rise), Math.sin(lead) * Math.cos(rise)];
  const top = across(up, axis), ahead = scale(cross(axis, top), side);
  const upper = add(scale(axis, Math.cos(cone)), scale(add(scale(top, Math.cos(turn)), scale(ahead, Math.sin(turn))), Math.sin(cone)));
  // Level toward the front, and upward, both across the upper arm.
  const level_ = unit(cross(upper, scale(up, side))), rising = scale(cross(upper, level_), -side);
  const rotation = wave(elbowCircle.rotation, turn);
  return {
    shoulder: add(rest, [0, wave(elbowCircle.lift, turn), wave(elbowCircle.forward, turn)]), upper,
    fold: add(scale(level_, Math.cos(rotation)), scale(rising, Math.sin(rotation))), bend: wave(elbowCircle.bend, turn),
    hand: { turn: wave(elbowCircle.forearm, turn), back: wave(elbowCircle.wrist, turn), thumbward: wave(elbowCircle.tilt, turn) },
  };
}

function elbowCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const placed = span(p, 0, .13) * (1 - span(p, .87, 1));
  // The hand comes up as in a curl with the elbow by the side, then the elbow lifts into its place on
  // the circle while the fingers settle on the shoulder.
  const curl = span(placed, 0, .6), lift = span(placed, .35, 1), settle = span(placed, .5, 1);
  const turn = elbowCircle.rest + bothWays(p, .13, .5, .87, 3, .1).angle;
  return assemble({
    spine: level(hip), chest: upright, head: up, hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright),
    arms: (side, rest) => {
      const on = elbowAt(side, rest, turn);
      const [start, elbow, wrist] = hangingArm(side, rest);
      const upper = slerp(sub(elbow, start), on.upper, lift);
      const hanging = across(sub(wrist, elbow), sub(elbow, start));
      const fold = slerp(slerp(hanging, [side * .25, 0, 1], curl), on.fold, lift);
      const least = Math.acos(dot(unit(sub(elbow, start)), unit(sub(wrist, elbow))));
      return foldedArm(add(rest, scale(sub(on.shoulder, rest), lift)), upper, fold, least + (on.bend - least) * curl);
    },
    handAims: (side, arm) => {
      const { hand } = elbowAt(side, arm[0], turn);
      return aimHand(arm, isRight(side), { turn: hand.turn * curl, back: hand.back * settle, thumbward: hand.thumbward * settle });
    },
    handShapes: () => ({ knuckles: elbowCircle.fingers.knuckles * settle, fingers: elbowCircle.fingers.fingers * settle }),
  });
}

// Opposite arm circles: long arms swing in big circles beside the body, one forward and over like
// front crawl while the other goes backward and over like backstroke. The second arm sets off a
// quarter turn after the first, so the hands pass opposite each other: when one is high in front the
// other is low behind. After two turns both come to rest at the sides and swap directions.
export const oppositeCircle = {
  turns: 2,
  /** Loop share of one direction's circling per arm, and the second arm's delay (a quarter turn at full speed). */
  length: .445, delay: .445 / 2 * (1 - .05) / 4, ease: .05,
  /**
   * Sideways angle of the arm: narrow in front and wider behind, most of all while the arm is above
   * shoulder height there, so it never goes further behind the shoulders than a still trunk allows
   * (about 45 degrees up to shoulder height and 40 above it).
   */
  front: .14, behind: 49 * deg, above: .2,
};

/** Arm angle in radians from hanging: positive forward and up. The forward arm of each half of the loop sets off first. */
export function oppositeAngle(p: number, side: Side) {
  const { turns, length, delay, ease } = oppositeCircle;
  const second = p >= .5, start = second ? .503 : .003;
  const ahead = (side < 0) !== second;
  const from = start + (ahead ? 0 : delay);
  return (ahead ? 1 : -1) * 2 * Math.PI * turns * ramped(p, from, from + length, ease);
}

/** Direction of a long arm at `angle`, swinging wide of the body as it passes behind. */
function swingDirection(side: Side, angle: number): Vec {
  const behind = Math.max(0, -Math.sin(angle)) ** 2;
  const out = oppositeCircle.front + (oppositeCircle.behind - oppositeCircle.front) * behind * (1 - oppositeCircle.above * Math.cos(angle));
  return [side * Math.sin(out), -Math.cos(angle) * Math.cos(out), Math.sin(angle) * Math.cos(out)];
}

function oppositeArmCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  return assemble({
    spine: level(hip), chest: upright, head: up, hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright),
    arms: (side, shoulder) => {
      const angle = oppositeAngle(p, side);
      // The shoulder blade lifts the shoulder 2 cm as the arm goes overhead.
      const raised = add(shoulder, [0, 1 - Math.cos(angle), 0]);
      return linked(raised, swingDirection(side, angle), swingDirection(side, angle + 5 * deg), lengths.upper, lengths.fore);
    },
    // The palm faces in toward the body all the way round.
    handAims: (side, arm) => {
      const fingers = unit(sub(arm[2], arm[1]));
      return { fingers, palm: across([-side, 0, 0], fingers) };
    },
  });
}

// Hip circles, as if spinning a hoop: feet shoulder-width and flat, hands on the hips, knees soft.
// The pelvis draws a level circle three times one way and three times the other; the chest stays nearly still over the feet, so the
// lower back bends to let the pelvis travel, and the pelvis lifts a little on the side it moves toward.
export const hipCircle = {
  radius: 10.5, height: stance.ankleHeight + 80.6, footX: 16, toeOut: .2, tilt: 6 * deg,
  /** Share of the pelvis's travel that the chest makes the other way. */
  counter: .15,
  /** The circle sits a little in front of the ankles, which keeps the weight over the feet at the back of it. */
  ahead: 1,
};
export function hipCirclePelvis(p: number) {
  const { angle, amount } = bothWays(p, 0, .5, 1, 3, .1);
  // Start to the front, then circle toward the figure's left (+x).
  const offset: Vec = [hipCircle.radius * amount * Math.sin(angle), 0, hipCircle.radius * amount * Math.cos(angle)];
  return { offset, centre: add([0, hipCircle.height, hipCircle.ahead], offset) };
}

function hipCircles(p: number): Pose {
  const { offset, centre } = hipCirclePelvis(p);
  // The chest drifts a little the other way, keeping the trunk upright over the feet, and sinks as
  // the spine bends, so the back keeps its length.
  const across_ = Math.hypot(...offset) * (1 + hipCircle.counter);
  const chest = add([0, hipCircle.height + lengths.trunk - across_ ** 2 * .0127, hipCircle.ahead], scale(offset, -hipCircle.counter));
  const control = add(centre, [0, 24, 0]);
  const spine = Array.from({ length: 7 }, (_, k): Vec => {
    const t = k / 6;
    return add(add(scale(centre, (1 - t) ** 2), scale(control, 2 * t * (1 - t))), scale(chest, t * t));
  });
  const pelvisFrame = frame(rotate(up, forward, -hipCircle.tilt * offset[0] / hipCircle.radius), forward);
  const chestFrame = frame(sub(chest, spine[5]), forward);
  // The hands rest on the sides of the waist 13 cm above the hip joints, where the lower back already curves.
  const waist = add(spine[1], scale(sub(spine[2], spine[1]), (13 - (spine[1][1] - centre[1])) / (spine[2][1] - spine[1][1])));
  const hips = sub(waist, scale(pelvisFrame.up, 13));
  return assemble({
    spine, chest: chestFrame, head: up, hands: ['wrap', 'wrap'], handShapes: (aim) => hipHand(aim!, pelvisFrame), feet: ['flat', 'flat'],
    legs: plantedLegs(centre, pelvisFrame, hipCircle.footX, hipCircle.toeOut),
    arms: (side, shoulder) => handOnHip(side, shoulder, hips, pelvisFrame).arm,
    handAims: (side, arm) => handOnHip(side, arm[0], hips, pelvisFrame).aim,
  });
}

// Neck circles: standing tall, arms relaxed. The head tips forward, then rolls slowly around one
// full circle (forward, to the left ear, gently back, to the right ear) and the other way, then
// returns upright. Forward and sideways tips reach about 24 degrees; the backward tip stays small.
export const neckTilt = { forward: 26 * deg, side: 24 * deg, back: 12 * deg };
export function headDirection(p: number): Vec {
  const lead = span(p, 0, .08) * (1 - span(p, .92, 1));
  const { angle } = bothWays(p, .08, .5, .92, 1, .15);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const ahead = (c > 0 ? neckTilt.forward : neckTilt.back) * c * lead;
  const sideways = neckTilt.side * s * lead;
  return unit([Math.tan(sideways), 1, Math.tan(ahead)]);
}

function neckCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const head = headDirection(p);
  return assemble({
    spine: level(hip), chest: upright, head, face: across(forward, head), hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright), arms: hangingArm,
  });
}

// Standing ankle circles: the weight shifts over the left foot, the right foot lifts a hand's
// height with the knee bent, and the ankle circles twice one way and twice the other; the foot
// lowers and the same follows on the other leg. Hands rest on the hips for balance.
export const ankleLift = {
  hipShift: 9, thigh: 45 * deg, knee: 55 * deg,
  // From a relaxed 15 degrees pointed: 15 degrees of dorsiflexion to 45 of plantar flexion.
  dorsi: 30 * deg, plantar: 30 * deg, inward: 28 * deg, outward: 15 * deg,
};
const ankleTimeline = (p: number) => {
  // Shift left, lift the right foot, circle, lower; shift right, lift the left foot, circle, lower; shift back.
  const shift = span(p, 0, .05) - 2 * span(p, .47, .53) + span(p, .95, 1);
  const lifting = (start: number) => span(p, start, start + .07) * (1 - span(p, start + .35, start + .42));
  return { shift, right: lifting(.05), left: lifting(.53), circles: [bothWays(p, .12, .26, .40, 2, .15), bothWays(p, .60, .74, .88, 2, .15)] };
};

export function ankleCircles(p: number): Pose {
  const { shift, right, left, circles } = ankleTimeline(p);
  const centre: Vec = [ankleLift.hipShift * shift, stance.ankleHeight + 83.2 - .6 * Math.abs(shift), 0];
  const lifts = { [-1]: right, [1]: left } as Record<Side, number>;
  const lowered = (side: Side) => {
    const { ankle, toe } = foot(side, stance.hipHalfWidth, .1);
    return { ankle, toe, leg: plantedLeg(at(centre, upright, [side * stance.hipHalfWidth, 0, 0]), ankle, toe) };
  };
  const aims: [Vec | undefined, Vec | undefined] = [undefined, undefined];
  const pose = assemble({
    spine: level(centre), chest: upright, head: up, hands: ['wrap', 'wrap'], handShapes: (aim) => hipHand(aim!, upright),
    feet: [right > 0 ? 'free' : 'flat', left > 0 ? 'free' : 'flat'],
    legs: (side) => {
      const lift = lifts[side];
      const { leg, toe } = lowered(side);
      if (lift === 0) return { leg, foot: toe };
      const hipJoint = leg[0];
      const thigh = slerp(sub(leg[1], leg[0]), [side * .1, -Math.cos(ankleLift.thigh), Math.sin(ankleLift.thigh)], lift);
      const shin = slerp(sub(leg[2], leg[1]), [side * .06, -Math.cos(ankleLift.thigh - ankleLift.knee), Math.sin(ankleLift.thigh - ankleLift.knee)], lift);
      // The foot first rises straight off the floor, then swings back under the knee, so it never drags.
      const up_ = linked(hipJoint, thigh, shin, lengths.thigh, lengths.shin)[2];
      const swung = span(lift, .15, 1);
      const path: Vec = [leg[2][0] + (up_[0] - leg[2][0]) * swung, Math.max(up_[1], leg[2][1] + 3 * span(lift, 0, .12)), leg[2][2] + (up_[2] - leg[2][2]) * swung];
      const lifted = reach(hipJoint, path, forward, lengths.thigh, lengths.shin);
      const aim = ankleAim(side, lifted, lift, circles[side < 0 ? 0 : 1]);
      aims[side < 0 ? 0 : 1] = aim;
      // The tracked toe point keeps the planted foot's ankle-to-toe pitch.
      return { leg: lifted, foot: along(lifted[2], add(aim, [0, -.17, 0]), stance.footLength) };
    },
    arms: (side, shoulder) => handOnHip(side, shoulder, centre, upright).arm,
    handAims: (side, arm) => handOnHip(side, arm[0], centre, upright).aim,
  });
  pose.footAims = aims;
  return pose;
}

/** Toe direction of a lifted foot: level at lift-off, relaxing to 15 degrees pointed, then circling. */
function ankleAim(side: Side, leg: Limb, lift: number, circle: { angle: number; amount: number }): Vec {
  const lower = unit(sub(leg[2], leg[1]));
  const level = unit([side * Math.sin(.1), 0, Math.cos(.1)]);
  const square = across(level, lower);
  const relaxed = unit(add(scale(square, Math.cos(15 * deg)), scale(lower, Math.sin(15 * deg))));
  const base = slerp(level, relaxed, lift);
  const [c, s] = [Math.cos(circle.angle), Math.sin(circle.angle)];
  // Start toward dorsiflexion (toes up, cosine positive), then roll the sole inward (sine positive).
  const flex = (c > 0 ? ankleLift.dorsi : ankleLift.plantar) * c * circle.amount;
  const roll = (s > 0 ? ankleLift.inward : ankleLift.outward) * s * circle.amount;
  const medial: Vec = [-side, 0, 0];
  return unit(add(add(scale(base, 1), scale(across(scale(lower, -1), base), Math.tan(flex))), scale(across(medial, base), Math.tan(roll))));
}

export { wristCircles, elbowCircles, oppositeArmCircles, hipCircles, neckCircles };
