// Mat moves sitting on the mat, facing +z. halves[0] (-x) is the figure's right.
import { add, along, body, lengths, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, HandShape, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { across, arcSpine, cross, dot, floorHand, handOn, keyframes, radians, rotate } from './mat-lib.ts';

// Sitting on the mat: the hip joints are 9.6 cm above it, so the sitting bones (the lowest point
// of the trunk) rest on its surface.
export const seatHeight = 9.6;

export interface SeatedHalf extends Half { hand: HandMode; aim?: HandAim; shape?: HandShape; foot_: FootMode; footAim?: Vec; sole?: Vec }

/**
 * A seated figure facing +z. `lean` tips the trunk forward (+) or back (-) from upright about the
 * hips. `spine` replaces the straight trunk with a curved one of the same length, `chestTurn`
 * (radians) turns the chest toward +x and `seat` is the point of the mat that carries the hips.
 */
export function seatedPose(hip: Vec, lean: number, make: (side: Side, shoulder: Vec) => SeatedHalf,
  { effort = hip, spine, chestTurn = 0, seat = [hip[0], 0, hip[2]] }: { effort?: Vec; spine?: Vec[]; chestTurn?: number; seat?: Vec } = {}): Pose {
  const l = radians(lean);
  const axis: Vec = [0, Math.cos(l), Math.sin(l)];
  const trunk = spine ?? [hip, along(hip, axis, lengths.trunk)];
  const chest = trunk.at(-1)!;
  const face: Vec = [Math.sin(chestTurn), 0, Math.cos(chestTurn)];
  // The shoulders sit square on the upper spine.
  const top = unit(sub(chest, trunk.at(-2)!));
  const lateral = unit(cross(top, face));
  const shapes: (HandShape | undefined)[] = [];
  const hands: HandMode[] = [], feet: FootMode[] = [];
  const aims: (HandAim | undefined)[] = [], footAims: (Vec | undefined)[] = [], soles: (Vec | undefined)[] = [];
  // Leaning back, the head stays nearer upright, so the gaze stays forward.
  const pose = body((side) => {
    const half = make(side, add(chest, add(scale(lateral, 13 * side), scale(top, -1.5))));
    hands.push(half.hand); feet.push(half.foot_); aims.push(half.aim); footAims.push(half.footAim); soles.push(half.sole); shapes.push(half.shape);
    return { arm: half.arm, leg: half.leg, foot: half.foot };
  }, trunk, unit(add(axis, [0, Math.max(0, -Math.sin(l)), .12])), face, [seat], effort);
  pose.floor = true;
  pose.hands = [hands[0], hands[1]];
  pose.feet = [feet[0], feet[1]];
  pose.handAims = [aims[0], aims[1]];
  pose.footAims = [footAims[0], footAims[1]];
  pose.soleAims = [soles[0], soles[1]];
  pose.handShapes = [shapes[0], shapes[1]];
  return pose;
}

// 5. Butterfly stretch. Sitting tall with a slight lean from the hips, soles together and the
// feet on their outer edges, the hands hold the feet. The knees sink, then flap gently three
// times and settle. The feet and hands stay where they are.
const soleTilt = radians(5); // The soles open upward a little, like a book.

export function butterfly(p: number): Pose {
  // Knee lift as the height of the bend direction: sinking lowers it, each flap lifts it.
  const flaps = keyframes(p, [[0, [.5]], [.2, [.22]], [.32, [.22]], ...[0, 1, 2].flatMap((k) => [
    [.38 + k * .16, [.42]], [.46 + k * .16, [.24]]] as const), [.9, [.5]], [1, [.5]]])[0];
  const hip: Vec = [0, seatHeight, 0];
  return seatedPose(hip, 14, (side, shoulder) => {
    const joint: Vec = [10 * side, seatHeight, 0];
    // The sole plane: soles meet at the midline, tilted up 5 degrees.
    const sole: Vec = [-side * Math.cos(soleTilt), Math.sin(soleTilt), 0];
    const ankle: Vec = [side * 6.3, 4.8, 24];
    const leg = reach(joint, ankle, [side, flaps, -.15], lengths.thigh, lengths.shin);
    // Each hand cups its own foot from above and outside, over the forefoot, fingers curled over the toes.
    const contact: Vec = [side * 5, 10.8, 31];
    const hand = handOn(shoulder, contact, [-side * .55, -1, 0], [side, -.2, -.3], [0, 0, 1], .6);
    return { arm: hand.arm, aim: hand.aim, shape: { knuckles: .45, fingers: .5 }, hand: 'wrap', leg, foot: add(ankle, [0, 0, 10]), foot_: 'free', footAim: [0, 0, 1], sole };
  });
}


// 6-7. 90/90. Sitting with the feet planted wide, each knee bent at about 90 degrees. Each whole
// leg, foot included, turns about the line from its hip to its ankle: both knees up, or both laid
// to one side. The planted shoes do not slide: each rolls over its own edge as its knee goes down,
// from the sole onto its side. Laid to +x, the +x (left) leg turns out, its thigh to the side and
// shin forward, and the -x (right) leg turns in, its shin to the side: the thighs are at right
// angles, as are the knees. The pelvis turns and rolls toward the front leg as the knees go down, so
// the figure sits on that side's buttock and the back hip lifts. Without that the back hip would
// need 90 degrees of inward rotation, twice what a hip has; with it, it turns in about 45 degrees.
export const ninety = { foot: [51, 0, 38] as Vec, ankleHeight: 6, soleHalfWidth: 5, lean: -29, turn: 54, roll: 16.5,
  hipHeight: 9.75, hipRise: 1.2, kneeHeight: 6.9, chestTurn: 14 };

/** The pelvis with the knees laid `amount` (-1..1; +1 toward +x): its centre, its two hip joints and the point of the mat it sits on. */
export function ninetyPelvis(amount: number) {
  // The pelvis turns a little behind the knees, so the back hip never runs out of inward turn on the way.
  const [turn, roll] = [radians(ninety.turn) * (1.3 * amount - .3 * Math.sin(amount * Math.PI / 2)), radians(ninety.roll) * amount];
  const lateral: Vec = [Math.cos(turn) * Math.cos(roll), -Math.sin(roll), -Math.sin(turn) * Math.cos(roll)];
  // The buttocks stay on the mat; laid down, the front thigh lifts the centre a little.
  const hip: Vec = [0, ninety.hipHeight + ninety.hipRise * amount * amount, 0];
  return { hip, roll, seat: [6 * amount, 0, 0] as Vec, joint: (side: Side) => add(hip, scale(lateral, 10 * side)) };
}

/** A 90/90 leg with the knees laid `amount` (-1..1; +1 down toward +x) and its shoe rolled over the edge on that side. */
export function ninetyLeg(side: Side, amount: number) {
  const hip = ninetyPelvis(amount).joint(side);
  const { foot, ankleHeight, soleHalfWidth } = ninety;
  const planted: Vec = [foot[0] * side, 0, foot[2]];
  const footAim = unit(planted);
  const aside = unit(across([amount < 0 ? -1 : 1, 0, 0], footAim));
  const roll = radians(90) * Math.abs(amount);
  // The edge of the sole stays put; the ankle swings over it.
  const over = soleHalfWidth - soleHalfWidth * Math.cos(roll) + ankleHeight * Math.sin(roll);
  const ankle = add(add(planted, scale(aside, over)), [0, ankleHeight * Math.cos(roll) + soleHalfWidth * Math.sin(roll), 0]);
  const sole = add(scale(aside, -Math.sin(roll)), [0, -Math.cos(roll), 0]);
  const axis = unit(sub(ankle, hip));
  const upright = unit(across(up, axis));
  const toward = unit(across([amount < 0 ? -1 : 1, 0, 0], axis));
  const sign = dot(cross(axis, upright), toward) > 0 ? 1 : -1;
  const laid = (angle: number) => reach(hip, ankle, rotate(upright, axis, sign * angle), lengths.thigh, lengths.shin);
  // The angle that lays the knee on the mat, by bisection.
  let [low, high] = [radians(45), radians(135)];
  for (let k = 0; k < 24; k++) {
    const middle = (low + high) / 2;
    if (laid(middle)[1][1] > ninety.kneeHeight) low = middle; else high = middle;
  }
  return { leg: laid(low * Math.abs(amount)), footAim, sole };
}

/** Hands flat on the mat behind and beside the hips, fingers pointing out, elbows soft and pointing back. */
export function handsBehind(side: Side, shoulder: Vec) {
  return floorHand(shoulder, [side * 22, 2, -36], [side * .5, 0, -1], [side, 0, 0]);
}

/** The 90/90 figure with the knees laid `amount` and the back leg's shin lifted by `lift` degrees. */
function ninetyPose(amount: number, lift = 0): Pose {
  const { hip, roll, seat } = ninetyPelvis(amount);
  // The spine leaves the rolled pelvis square to it and bends back over the hands.
  // With both knees up it leans back 3 degrees more, which eases the bend in the hips.
  const lean = radians(ninety.lean - 3 * (1 - amount * amount));
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const spine = arcSpine(hip, rotate(axis, [0, 0, 1], -roll), [-Math.sign(roll || 1), 0, 0], Math.abs(roll) * 1.4);
  return seatedPose(hip, ninety.lean, (side, shoulder) => {
    let { leg, footAim, sole } = ninetyLeg(side, amount);
    // The back leg is the one laid toward its own midline: side -1 when the knees lie toward +x.
    if (side === -Math.sign(amount) && lift > 0) {
      const thigh = unit(sub(leg[1], leg[0]));
      const shin = sub(leg[2], leg[1]);
      const raise = (angle: number) => rotate(shin, thigh, angle)[1];
      const angle = (raise(.1) > raise(-.1) ? 1 : -1) * radians(lift);
      leg = [leg[0], leg[1], add(leg[1], rotate(shin, thigh, angle))];
      footAim = rotate(footAim, thigh, angle);
      sole = rotate(sole, thigh, angle);
    }
    const hand = handsBehind(side, shoulder);
    return { arm: hand.arm, aim: hand.aim, hand: 'floor', leg, foot: add(leg[2], footAim), foot_: 'free', footAim, sole };
  }, { spine, seat, chestTurn: radians(ninety.chestTurn) * amount });
}

export function ninetySwitch(p: number): Pose {
  return ninetyPose(keyframes(p, [[0, [1]], [.1, [1]], [.42, [-1]], [.58, [-1]], [.9, [1]], [1, [1]]])[0]);
}

// 7. 90/90 hip lift-off. In the 90/90 position with the hands on the mat, the back leg (the one
// turned in) lifts its shin and foot 10 degrees off the mat by turning further in at the hip, the
// knee staying down, then lowers. The knees then switch over and the other back leg lifts.
const liftAngle = 10;

export function ninetyLiftOff(p: number): Pose {
  const [amount, lift] = keyframes(p, [
    [0, [1, 0]], [.05, [1, 0]], [.15, [1, 1]], [.25, [1, 1]], [.35, [1, 0]], [.38, [1, 0]],
    [.5, [-1, 0]], [.55, [-1, 0]], [.65, [-1, 1]], [.75, [-1, 1]], [.85, [-1, 0]], [.88, [-1, 0]], [1, [1, 0]],
  ]);
  return ninetyPose(amount, liftAngle * lift);
}
