import { add, scale, sub, unit } from './rig.ts';
import type { HandAim, Limb, Side, Vec } from './rig.ts';

/**
 * A hand described by its joints instead of by room directions, in radians. `turn` is the forearm's
 * rotation (0 with the thumb up at a bent elbow, positive toward palm up), `back` bends the wrist
 * toward the back of the hand and `thumbward` bends it sideways toward the thumb. Blending two of
 * these keeps every frame in between inside the range of its ends, which blending directions does not.
 */
export interface WristPose { turn: number; back: number; thumbward: number }

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const combine = (a: Vec, s: number, b: Vec, t: number) => add(scale(a, s), scale(b, t));

/** The forearm's direction, and where the thumb points at a turn of zero and of a quarter turn toward palm up. */
function forearmFrame([shoulder, elbow, wrist]: Limb, right: boolean) {
  const upper = unit(sub(elbow, shoulder)), fore = unit(sub(wrist, elbow));
  const middle = unit(sub(scale(fore, dot(upper, fore)), upper));
  return { fore, middle, outside: scale(cross(middle, fore), right ? -1 : 1) };
}

/** `right` is the figure's anatomical right arm. The elbow must be clearly bent: a straight one has no zero for `turn`. */
export function aimHand(arm: Limb, right: boolean, { turn, back, thumbward }: WristPose): HandAim {
  const { fore, middle, outside } = forearmFrame(arm, right);
  const thumb = combine(middle, Math.cos(turn), outside, Math.sin(turn));
  const palm = scale(cross(thumb, fore), right ? 1 : -1);
  const ahead = combine(fore, Math.cos(thumbward), thumb, Math.sin(thumbward));
  return {
    fingers: combine(ahead, Math.cos(back), palm, -Math.sin(back)),
    palm: combine(palm, Math.cos(back), ahead, Math.sin(back)),
  };
}

/** The inverse of `aimHand`. */
export function readHand(arm: Limb, right: boolean, aim: HandAim): WristPose {
  const { fore, middle, outside } = forearmFrame(arm, right);
  const fingers = unit(aim.fingers);
  const palm = unit(sub(aim.palm, scale(fingers, dot(aim.palm, fingers))));
  const thumb = scale(cross(fingers, palm), right ? 1 : -1);
  return {
    turn: Math.atan2(dot(thumb, outside), dot(thumb, middle)),
    back: Math.atan2(dot(fore, palm), dot(fore, fingers)),
    thumbward: Math.asin(Math.max(-1, Math.min(1, -dot(fore, thumb)))),
  };
}

export function mixWrist(a: WristPose, b: WristPose, t: number): WristPose {
  const blend = (from: number, to: number) => from + (to - from) * t;
  return { turn: blend(a.turn, b.turn), back: blend(a.back, b.back), thumbward: blend(a.thumbward, b.thumbward) };
}

/** The figure faces +z in the lessons, so its right side is at -x. */
export const isRight = (side: Side) => side === -1;
