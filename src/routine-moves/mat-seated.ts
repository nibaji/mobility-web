// Mat moves sitting on the mat, facing +z. halves[0] (-x) is the figure's right.
import { add, along, body, lengths, reach, sub, unit, up } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { across, cross, dot, floorHand, handOn, keyframes, radians, rotate } from './mat-lib.ts';

// Sitting on the mat: the hip joints are 9.6 cm above it, so the sitting bones (the lowest point
// of the trunk) rest on its surface.
export const seatHeight = 9.6;

export interface SeatedHalf extends Half { hand: HandMode; aim?: HandAim; foot_: FootMode; footAim?: Vec; sole?: Vec }

/**
 * A seated figure. `lean` tips the trunk forward (+) or back (-) from upright about the hips,
 * `turn` rotates the trunk toward its left (+) about the vertical, `side` bends it toward +x.
 */
export function seatedPose(hip: Vec, lean: number, make: (side: Side, shoulder: Vec) => SeatedHalf, effort?: Vec,
  turn = 0, sideBend = 0): Pose {
  const l = radians(lean), t = radians(turn), b = radians(sideBend);
  const axis = unit([Math.sin(b) + Math.sin(l) * Math.sin(t), Math.cos(l) * Math.cos(b), Math.sin(l) * Math.cos(t)]);
  const chest = along(hip, axis, lengths.trunk);
  const across: Vec = unit([Math.cos(t), 0, -Math.sin(t)]);
  const hands: HandMode[] = [], feet: FootMode[] = [];
  const aims: (HandAim | undefined)[] = [], footAims: (Vec | undefined)[] = [], soles: (Vec | undefined)[] = [];
  const face: Vec = [Math.sin(t), 0, Math.cos(t)];
  // Leaning back, the head stays nearer upright, so the gaze stays forward.
  const pose = body((side) => {
    const shoulder = add(chest, [across[0] * 13 * side, -1.5, across[2] * 13 * side]);
    const half = make(side, shoulder);
    hands.push(half.hand); feet.push(half.foot_); aims.push(half.aim); footAims.push(half.footAim); soles.push(half.sole);
    return { arm: half.arm, leg: half.leg, foot: half.foot };
  }, [hip, chest], unit(add(axis, [face[0] * .12, Math.max(0, -Math.sin(l)), face[2] * .12])), face, [[hip[0], 0, hip[2]]], effort ?? hip);
  pose.floor = true;
  pose.hands = [hands[0], hands[1]];
  pose.feet = [feet[0], feet[1]];
  pose.handAims = [aims[0], aims[1]];
  pose.footAims = [footAims[0], footAims[1]];
  pose.soleAims = [soles[0], soles[1]];
  return pose;
}

// 5. Butterfly stretch. Sitting tall with a slight lean from the hips, soles together and the
// feet on their outer edges, the hands hold the feet. The knees sink, then flap gently three
// times and settle. The feet and hands stay where they are.
const soleTilt = radians(15); // The soles open upward a little, like a book.

export function butterfly(p: number): Pose {
  // Knee lift as the height of the bend direction: sinking lowers it, each flap lifts it.
  const flaps = keyframes(p, [[0, [.5]], [.2, [.22]], [.32, [.22]], ...[0, 1, 2].flatMap((k) => [
    [.38 + k * .16, [.42]], [.46 + k * .16, [.24]]] as const), [.9, [.5]], [1, [.5]]])[0];
  const hip: Vec = [0, seatHeight, 0];
  return seatedPose(hip, 14, (side, shoulder) => {
    const joint: Vec = [10 * side, seatHeight, 0];
    // The sole plane: soles meet at the midline, tilted up 15 degrees.
    const sole: Vec = [-side * Math.cos(soleTilt), Math.sin(soleTilt), 0];
    const ankle: Vec = [side * 6.3, 5.6, 24];
    const leg = reach(joint, ankle, [side, flaps, -.15], lengths.thigh, lengths.shin);
    // Each hand cups its own foot from above, over the forefoot, fingers toward the toes.
    const contact: Vec = [side * 2.6, 11.4, 33];
    const hand = handOn(shoulder, contact, [0, -1, 0], [side, -.2, -.3], [0, 0, 1], .6);
    return { arm: hand.arm, aim: hand.aim, hand: 'wrap', leg, foot: add(ankle, [0, 0, 10]), foot_: 'free', footAim: [0, 0, 1], sole };
  }, hip);
}


// 6-7. 90/90. Sitting with the feet planted wide (ankles 52 cm to each side and 42 cm forward of
// the hip joints), each knee bent at about 90 degrees. Each whole leg, foot included, turns about
// the line from its hip to its ankle: both knees up, or both laid to one side. Laid to +x, the +x
// (left) leg turns out, its thigh to the side and shin forward, and the -x (right) leg turns in,
// its thigh forward and shin to the side: the thighs are at right angles, as are the knees.
export const ninety = { ankle: [52, 6, 42] as Vec, lean: -28, hip: 0 };
// Leaning back tips the sitting bones (10 cm below the hip joints along the trunk) up, so the hips sit lower.
ninety.hip = 10 * Math.cos(radians(ninety.lean)) - .3;

/** A 90/90 leg turned `amount` (-1..1; +1 lays the knee toward +x) about its hip-ankle line, plus `lift` degrees for a lift-off. */
export function ninetyLeg(side: Side, amount: number, lift = 0) {
  const hip: Vec = [10 * side, ninety.hip, 0];
  const ankle: Vec = [ninety.ankle[0] * side, ninety.ankle[1], ninety.ankle[2]];
  const axis = unit(sub(ankle, hip));
  const upright = unit(across(up, axis));
  const toward = unit(across([1, 0, 0], axis));
  const sign = dot(cross(axis, upright), toward) > 0 ? 1 : -1;
  const angle = sign * radians(ninetyLay * amount + lift * Math.sign(amount || 1));
  const bend = rotate(upright, axis, angle);
  const leg = reach(hip, ankle, bend, lengths.thigh, lengths.shin);
  // A planted foot: toes forward and a little out, sole on the mat. It turns with the leg.
  return { leg, footAim: rotate([side * .3, 0, 1], axis, angle), sole: rotate([0, -1, 0], axis, angle) };
}
const ninetyLay = 92;

/** Hands flat on the mat behind and beside the hips, fingers pointing out and back, arms almost straight. */
export function handsBehind(side: Side, shoulder: Vec) {
  return floorHand(shoulder, [side * 24, 2, -41], [side, -.2, .4], [side, 0, -.6]);
}

export function ninetySwitch(p: number): Pose {
  const amount = keyframes(p, [[0, [1]], [.1, [1]], [.42, [-1]], [.58, [-1]], [.9, [1]], [1, [1]]])[0];
  const hip: Vec = [0, ninety.hip, 0];
  return seatedPose(hip, ninety.lean, (side, shoulder) => {
    const { leg, footAim, sole } = ninetyLeg(side, amount);
    const hand = handsBehind(side, shoulder);
    return { arm: hand.arm, aim: hand.aim, hand: 'floor', leg, foot: add(leg[2], footAim), foot_: 'free', footAim, sole };
  }, hip);
}

// 7. 90/90 hip lift-off. In the 90/90 position with the hands on the mat, the back leg (the one
// turned in) lifts its shin and foot about 16 degrees off the mat by turning further in at the hip,
// the knee staying down, then lowers. The knees then switch over and the other back leg lifts.
const liftAngle = 16;

export function ninetyLiftOff(p: number): Pose {
  const [amount, lift] = keyframes(p, [
    [0, [1, 0]], [.05, [1, 0]], [.15, [1, 1]], [.25, [1, 1]], [.35, [1, 0]], [.38, [1, 0]],
    [.5, [-1, 0]], [.55, [-1, 0]], [.65, [-1, 1]], [.75, [-1, 1]], [.85, [-1, 0]], [.88, [-1, 0]], [1, [1, 0]],
  ]);
  const hip: Vec = [0, ninety.hip, 0];
  return seatedPose(hip, ninety.lean, (side, shoulder) => {
    let { leg, footAim, sole } = ninetyLeg(side, amount);
    // The back leg is the one laid toward its own midline: side -1 when the knees lie toward +x.
    if (side === -Math.sign(amount) && lift > 0) {
      const thigh = unit(sub(leg[1], leg[0]));
      const shin = sub(leg[2], leg[1]);
      const raise = (angle: number) => rotate(shin, thigh, angle)[1];
      const sign = raise(.1) > raise(-.1) ? 1 : -1;
      const angle = sign * radians(liftAngle) * lift;
      leg = [leg[0], leg[1], add(leg[1], rotate(shin, thigh, angle))];
      footAim = rotate(footAim, thigh, angle);
      sole = rotate(sole, thigh, angle);
    }
    const hand = handsBehind(side, shoulder);
    return { arm: hand.arm, aim: hand.aim, hand: 'floor', leg, foot: add(leg[2], footAim), foot_: 'free', footAim, sole };
  }, hip);
}
