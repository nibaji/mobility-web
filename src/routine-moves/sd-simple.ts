// Standing dynamic moves without equipment (registered in standing-dynamic.ts): wrist, elbow,
// opposite arm, hip, neck and ankle circles. Centimetres, y up, the figure faces +z.
import { add, along, forward, lengths, linked, scale, sub, unit, up } from '../exercises/rig.ts';
import type { Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { slerp, span, stance, standingHip } from './common.ts';
import { across, assemble, at, cross, foot, frame, handOnHip, plantedLeg, rotate } from './sd-kit.ts';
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
// hands circle three times one way (up, out, down, in), three times the other way, then lower.
function wristCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const raised = span(p, 0, .1) * (1 - span(p, .9, 1));
  const { angle, amount } = bothWays(p, .1, .5, .9, 3);
  return assemble({
    spine: level(hip), chest: upright, head: up, hands: ['open', 'open'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright),
    arms: (side, shoulder) => linked(shoulder, slerp([side * .1, -1, 0], [side * .1, -.08, 1], raised),
      slerp([side * .17, -1, .06], [-side * .07, .03, 1], raised), lengths.upper, lengths.fore),
    handAims: (side, arm) => {
      const fore = unit(sub(arm[2], arm[1]));
      // Wrist extension 45 and flexion 50 degrees; ulnar (outward) 25 and radial (inward) 15 degrees.
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const vertical = Math.tan((c > 0 ? 45 : 50) * deg) * c;
      const sideways = Math.tan((s > 0 ? 25 : 15) * deg) * s;
      const fingers = unit(add(fore, scale(add(scale(up, vertical), [side * sideways, 0, 0]), amount)));
      return { fingers, palm: across(slerp([-side, 0, 0], [0, -1, 0], raised), fingers) };
    },
  });
}

// Elbow circles: the fingertips rest on the tops of the shoulders and the elbows draw big circles,
// three forward (the top of the circle moving forward) and three backward. Each elbow travels on a
// cone about the line from the shoulder joint to the wrist, so the elbow stays bent about 145
// degrees and the hand stays on the shoulder; the shoulder girdle lifts, reaches forward and draws
// back with the elbow.
export const elbowCone = { wrist: 16, tilt: 13 * deg, drop: 8 * deg, lead: 12 * deg, rest: .78 * Math.PI };
export function elbowGeometry(side: Side, rest: Vec, angle: number, amount: number) {
  // `turn` 0 puts the elbow at the top of its circle; increasing turn carries it forward.
  const turn = elbowCone.rest + angle;
  const shoulder = add(rest, scale(add(scale(up, 1.6 * Math.cos(turn) + .4), scale(forward, 1.4 * Math.sin(turn))), amount));
  // The wrist sits out beside the shoulder while the elbow is high and rises over it as the
  // elbow drops, so the fingertips stay on the top of the shoulder all the way round.
  const tilt = elbowCone.tilt * (1 - Math.cos(turn)) - elbowCone.drop;
  const axis = unit([side * Math.cos(tilt) * Math.cos(elbowCone.lead), Math.sin(tilt), Math.cos(tilt) * Math.sin(elbowCone.lead)]);
  const wrist = along(shoulder, axis, elbowCone.wrist);
  const cone = Math.acos((lengths.upper ** 2 + elbowCone.wrist ** 2 - lengths.fore ** 2) / (2 * lengths.upper * elbowCone.wrist));
  const top = across(up, axis);
  let ahead = cross(axis, top);
  if (ahead[2] < 0) ahead = scale(ahead, -1);
  const radial = add(scale(top, Math.cos(turn)), scale(ahead, Math.sin(turn)));
  const elbow = along(shoulder, add(scale(axis, Math.cos(cone)), scale(radial, Math.sin(cone))), lengths.upper);
  return { shoulder, elbow, wrist };
}

function elbowCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const placed = span(p, 0, .13) * (1 - span(p, .87, 1));
  const { angle, amount } = bothWays(p, .13, .5, .87, 3, .1);
  return assemble({
    spine: level(hip), chest: upright, head: up, hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    legs: plantedLegs(hip, upright),
    arms: (side, rest) => {
      const { shoulder, elbow, wrist } = elbowGeometry(side, rest, angle, amount);
      const hang = hangingArm(side, rest);
      // The hand comes up as in a hammer curl with the elbow by the side, then the elbow lifts
      // into its place on the circle while the fingers settle on the shoulder.
      const curl = span(placed, 0, .55), lift = span(placed, .4, 1);
      const curled = add(scale([0, -1, 0], Math.cos(138 * deg)), scale(unit([side * .15, 0, 1]), Math.sin(138 * deg)));
      const upper = slerp(sub(hang[1], hang[0]), sub(elbow, shoulder), lift);
      const fore = slerp(slerp(sub(hang[2], hang[1]), curled, curl), sub(wrist, elbow), lift);
      return linked(add(rest, scale(sub(shoulder, rest), placed)), upper, fore, lengths.upper, lengths.fore);
    },
    handAims: (side, arm) => {
      const fore = unit(sub(arm[2], arm[1]));
      // Palm toward the body (mid position) on the way up; near the shoulder the wrist bends so
      // the fingers come back over its top and the palm turns down onto it.
      const settle = span(placed, .55, 1);
      // The fingertips land on the top of the deltoid, about 5 cm out from the joint and 3 cm up.
      const onShoulder = sub(add(arm[0], [side * 5, 3, 0]), arm[2]);
      const fingers = slerp(fore, onShoulder, settle);
      return { fingers, palm: across(slerp([-side, 0, 0], add(sub(arm[0], arm[2]), [0, -4, 0]), settle), fingers) };
    },
  });
}

// Opposite arm circles: long arms swing in big circles beside the body, one forward and over like
// front crawl while the other goes backward and over like backstroke. The second arm sets off a
// quarter turn after the first, so the hands pass opposite each other: when one is high in front the
// other is low behind. After two turns both come to rest at the sides and swap directions.
export const oppositeCircle = {
  turns: 2,
  /** Loop share of one direction's circling per arm, and the second arm's delay (a quarter turn at full speed). */
  length: .425, delay: .425 / 2 * (1 - .1) / 4, ease: .1,
  /** Sideways angle of the arm: narrow in front, wider behind, where a shoulder only extends about 50 degrees. */
  front: .14, behind: 38 * deg,
};

/** Arm angle in radians from hanging: positive forward and up. The forward arm of each half of the loop sets off first. */
export function oppositeAngle(p: number, side: Side) {
  const { turns, length, delay, ease } = oppositeCircle;
  const second = p >= .5, start = second ? .515 : .015;
  const ahead = (side < 0) !== second;
  const from = start + (ahead ? 0 : delay);
  return (ahead ? 1 : -1) * 2 * Math.PI * turns * ramped(p, from, from + length, ease);
}

/** Direction of a long arm at `angle`, swinging wide of the body as it passes behind. */
function swingDirection(side: Side, angle: number): Vec {
  const behind = Math.max(0, -Math.sin(angle)) ** 2;
  const out = oppositeCircle.front + (oppositeCircle.behind - oppositeCircle.front) * behind;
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

// Hip circles: feet shoulder-width and flat, hands on the hips, knees soft. The pelvis draws a
// level circle three times one way and three times the other; the chest stays nearly still over
// the feet, so the lower back bends to let the pelvis travel, and the pelvis lifts a little on the
// side it moves toward.
export const hipCircle = { radius: 7.5, height: stance.ankleHeight + 81.6, footX: 16, toeOut: .2, tilt: 4 * deg };
export function hipCirclePelvis(p: number) {
  const { angle, amount } = bothWays(p, 0, .5, 1, 3, .1);
  // Start to the front, then circle toward the figure's left (+x).
  const offset: Vec = [hipCircle.radius * amount * Math.sin(angle), 0, hipCircle.radius * amount * Math.cos(angle)];
  return { offset, centre: add([0, hipCircle.height, 0], offset) };
}

function hipCircles(p: number): Pose {
  const { offset, centre } = hipCirclePelvis(p);
  // The chest drifts a fifth of the way the other way, keeping the trunk upright over the feet.
  const chest = add([0, hipCircle.height + lengths.trunk - .6, 0], scale(offset, -.2));
  const control = add(centre, [0, 24, 0]);
  const spine = Array.from({ length: 7 }, (_, k): Vec => {
    const t = k / 6;
    return add(add(scale(centre, (1 - t) ** 2), scale(control, 2 * t * (1 - t))), scale(chest, t * t));
  });
  const pelvisFrame = frame(rotate(up, forward, -hipCircle.tilt * offset[0] / hipCircle.radius), forward);
  const chestFrame = frame(sub(chest, spine[5]), forward);
  return assemble({
    spine, chest: chestFrame, head: up, hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: plantedLegs(centre, pelvisFrame, hipCircle.footX, hipCircle.toeOut),
    arms: (side, shoulder) => handOnHip(side, shoulder, centre, pelvisFrame).arm,
    handAims: (side, arm) => handOnHip(side, arm[0], centre, pelvisFrame).aim,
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
export const ankleLift = { hipShift: 9, thigh: 45 * deg, knee: 55 * deg, dorsi: 18 * deg, plantar: 32 * deg, inward: 24 * deg, outward: 14 * deg };
const ankleTimeline = (p: number) => {
  // Shift left, lift the right foot, circle, lower; shift right, lift the left foot, circle, lower; shift back.
  const shift = span(p, 0, .05) - 2 * span(p, .47, .53) + span(p, .95, 1);
  const lifting = (start: number) => span(p, start, start + .07) * (1 - span(p, start + .35, start + .42));
  return { shift, right: lifting(.05), left: lifting(.53), circles: [bothWays(p, .12, .26, .40, 2, .15), bothWays(p, .60, .74, .88, 2, .15)] };
};

export function ankleCircles(p: number): Pose {
  const { shift, right, left, circles } = ankleTimeline(p);
  const centre: Vec = [ankleLift.hipShift * shift, stance.ankleHeight + 81.5 - 1.2 * Math.abs(shift), 0];
  const lifts = { [-1]: right, [1]: left } as Record<Side, number>;
  const lowered = (side: Side) => {
    const { ankle, toe } = foot(side, stance.hipHalfWidth, .1);
    return { ankle, toe, leg: plantedLeg(at(centre, upright, [side * stance.hipHalfWidth, 0, 0]), ankle, toe) };
  };
  const aims: [Vec | undefined, Vec | undefined] = [undefined, undefined];
  const pose = assemble({
    spine: level(centre), chest: upright, head: up, hands: ['wrap', 'wrap'],
    feet: [right > 0 ? 'free' : 'flat', left > 0 ? 'free' : 'flat'],
    legs: (side) => {
      const lift = lifts[side];
      const { leg, toe } = lowered(side);
      if (lift === 0) return { leg, foot: toe };
      const hipJoint = leg[0];
      const thigh = slerp(sub(leg[1], leg[0]), [side * .1, -Math.cos(ankleLift.thigh), Math.sin(ankleLift.thigh)], lift);
      const shin = slerp(sub(leg[2], leg[1]), [side * .06, -Math.cos(ankleLift.thigh - ankleLift.knee), Math.sin(ankleLift.thigh - ankleLift.knee)], lift);
      const lifted = linked(hipJoint, thigh, shin, lengths.thigh, lengths.shin);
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
