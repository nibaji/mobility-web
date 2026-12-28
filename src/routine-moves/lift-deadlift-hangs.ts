// Deadlift tab: the moves hanging from the high bar. The body always settles with its centre of mass under the bar.
import { add, along, linked, lengths, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { slerp, span, stance } from './common.ts';
import { armNeeded, both, deg, fist, flatBackFrom, gripBar, headOn, highBar, last, lerp, pullUpFrame, settleAt, slab, straightArm } from './lift-deadlift-kit.ts';
import { across, assemble, at } from './sd-kit.ts';

const lateral: Vec = [1, 0, 0];

interface Hang { chestY: number; lean: number; lift: number; back: number; gripX: number; headLift: number; elbow: (side: Side) => Vec }

/** The upper body on the bar, its chest `shift` cm ahead of the bar. */
function onBar({ chestY, lean, lift, back, gripX, headLift, elbow }: Hang, shift: number, legs: (side: Side, hip: Vec) => { leg: Limb; foot: Vec }) {
  const trunk = flatBackFrom([0, chestY, shift], lean);
  const grips = both((side) => gripBar(at(trunk.chest, trunk.frame, [side * 14, lift, back]), [side * gripX, highBar.y, 0], lateral, -1, elbow(side)));
  const pose = assemble({
    spine: trunk.spine, chest: trunk.frame, head: headOn(trunk.frame, headLift), hands: ['wrap', 'wrap'], feet: ['free', 'free'],
    legs: (side) => legs(side, at(trunk.spine[0], trunk.frame, [side * stance.hipHalfWidth, 0, 0])),
    arms: (side) => grips[side < 0 ? 0 : 1].arm,
    handAims: (side) => grips[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  pose.contacts = both((side) => [side * gripX, highBar.y, 0]);
  pose.gym = pullUpFrame();
  pose.effort = at(trunk.chest, trunk.frame, [0, -14, -8]);
  return pose;
}

/** Chest height at which the arms hang straight from the bar with the shoulders lifted by `lift`. */
const hangHeight = (gripX: number, lift: number) =>
  highBar.y - last(40, 75, (d) => armNeeded([14, 0, 0], [gripX, d, 0], lateral, -1) <= straightArm) - lift;

// Pull-up: from straight arms until the chin passes the bar. The chest comes up behind the bar, so the trunk leans
// back and the hips drift ahead, which keeps the weight under the hands; the knees stay bent.
const pullUpGrip = 31;
export function pullUp(p: number): Pose {
  const pulled = span(p, .08, .42) * (1 - span(p, .5, .95));
  const low = hangHeight(pullUpGrip, 5);
  const hang: Hang = {
    chestY: lerp(low, highBar.y - 2.5, pulled), lean: lerp(-2 * deg, -23 * deg, span(pulled, 0, .85)), lift: lerp(5, -1.5, pulled), back: lerp(0, -1, pulled),
    gripX: pullUpGrip, headLift: lerp(4 * deg, -6 * deg, pulled), elbow: (side) => [side * .7, -1, .1],
  };
  return settleAt(0, (shift) => onBar(hang, shift, (side, hip) => {
    const thigh: Vec = unit([side * .04, -1, lerp(.1, .22, pulled)]);
    const folded = 48 * deg + Math.atan2(-thigh[2], -thigh[1]);
    const leg = linked(hip, thigh, [side * .02, -Math.cos(folded), -Math.sin(folded)], lengths.thigh, lengths.shin);
    return { leg, foot: along(leg[2], [0, -.6, .6], stance.footLength) };
  }));
}

// Dead hang: from a box behind the bar the weight goes onto the arms, one foot and then the other leaves the box, and the
// body hangs still while the breath lifts and settles the shoulders. The feet then find the box again.
const step = { height: 24, front: -6.5, depth: 38, footZ: -14, gripX: 18, edge: 8 };
export const deadHangSeconds = 14;

export function deadHang(p: number): Pose {
  const t = p * deadHangSeconds;
  const weight = span(t, .4, 1.6) * (1 - span(t, 12.4, 13.6));
  const off = both((side) => side > 0 ? span(t, 1.4, 3) * (1 - span(t, 11, 12.6)) : span(t, 2.2, 3.8) * (1 - span(t, 10.2, 11.8)));
  // Two slow breaths while hanging.
  const breath = span(t, 3.6, 4.6) * (1 - span(t, 9.4, 10.4)) * (1 - Math.cos(2 * Math.PI * (t - 4) / 3)) / 2;
  const lift = lerp(3.5, 6, weight) - 1.6 * breath;
  const hang: Hang = {
    chestY: hangHeight(step.gripX, lift) + 3 * (1 - weight), lean: 0, lift, back: 0, gripX: step.gripX, headLift: 3 * deg * breath,
    elbow: (side) => [side, -.3, .5],
  };
  const aims: Vec[] = [], soles: Vec[] = [];
  const pose = settleAt(0, (shift) => onBar(hang, shift, (side, hip) => {
    const i = side < 0 ? 0 : 1, u = off[i];
    const planted: Vec = [side * 11, step.height + stance.ankleHeight, step.footZ];
    const free = add(hip, [side * 1, -83.4, 4.5]);
    // The heel peels up over the edge of the box, then the foot goes up and forward past it, and down.
    const clear = 7 * span(u, .06, .28) * (1 - span(u, .6, 1)), loose = span(u, 0, .28);
    const bend = (heel: number) => {
      const ankle: Vec = [lerp(planted[0], free[0], u), lerp(planted[1], free[1], span(u, .5, 1)) + clear + heel, lerp(planted[2], free[2], span(u, .12, .62))];
      const leg = reach(hip, ankle, [side * .08, 0, 1], lengths.thigh, lengths.shin);
      const shin = unit(sub(leg[2], leg[1]));
      const relaxed = unit(add(scale(across([side * .1, 0, 1], shin), Math.cos(.45)), scale(shin, Math.sin(.45))));
      return { leg, aim: slerp([side * .1, 0, 1], relaxed, loose), sole: slerp(scale(up, -1), shin, loose) };
    };
    const { leg, aim, sole } = bend(-step.edge * bend(0).aim[1] * (1 - span(u, .4, .8)));
    aims[i] = aim;
    soles[i] = sole;
    return { leg, foot: along(leg[2], aims[i], stance.footLength) };
  }));
  pose.footAims = [aims[0], aims[1]];
  pose.soleAims = [soles[0], soles[1]];
  pose.gym = [...pose.gym!, slab('step', [0, step.height / 2, step.front - step.depth / 2], [48, step.height, step.depth], 'pad', 'support')];
  return pose;
}
