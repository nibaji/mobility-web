// Standing stretches and lunges. Add one entry per move to `standingStretches`; see registry.ts.
import { add, body, forward, lengths, linked, midpoint, reach, scale } from '../exercises/rig.ts';
import type { Half, Pose, Vec } from '../exercises/rig.ts';
import { plantedFoot, routineViews, sagittalSpine, slerp, span, stance } from './common.ts';
import type { RoutineMove } from './registry.ts';
import { singleLegAirplane, toesInHinge } from './ss-hinges.ts';
import { halfKneelingAnkle, lungeDurations, lowLungeHipFlexor, worldsGreatestStretch } from './ss-lunges.ts';
import { crossBodyShoulderStretch, neckStretches, overheadTricepsStretch, wristStretches } from './ss-upper.ts';

// Standing forward fold: knees soft but straight, the pelvis tips forward over the thighs
// (hip hinge), then the spine rounds and the head and arms hang toward the floor. The hips
// drift back over the heels to keep the weight over the feet. The figure returns the same way.
const fold = {
  legSpan: 83.8, // about 8 degrees of knee bend
  hinge: 64 * Math.PI / 180, // pelvis and lower trunk forward of vertical: hip flexion about 75 degrees
  round: 86 * Math.PI / 180, // spinal flexion spread along the trunk
  neck: 26 * Math.PI / 180,
  hipsBack: 15,
};

function standingForwardFold(p: number): Pose {
  // Down over .08-.42, hang until .66, roll back up by .94.
  const amount = span(p, .08, .42) * (1 - span(p, .66, .94));
  const hinge = fold.hinge * span(amount, 0, .75);
  const round = fold.round * span(amount, .25, 1);
  const back = fold.hipsBack * amount;
  const hip: Vec = [0, stance.ankleHeight + Math.sqrt(fold.legSpan ** 2 - back ** 2), -back];
  const spine = sagittalSpine(hip, hinge, round);
  const chest = spine.at(-1)!;
  const headAngle = hinge + round + fold.neck * amount;
  const crown: Vec = [0, Math.cos(headAngle), Math.sin(headAngle)];
  const face: Vec = [0, -Math.sin(headAngle), Math.cos(headAngle)];
  // The trunk's own sideways axis stays along x, so the shoulders sit either side of the chest point.
  const pose = body((side): Half => {
    // Upside down, the weight of the arms draws the shoulder blades toward the ears.
    const shoulder = add(add(chest, [side * stance.shoulderHalfWidth, 0, 0]), scale(crown, 2 * amount));
    // Hanging arms: beside the thighs when upright, then toward the shins as the trunk folds.
    const upper = slerp([side * .1, -1, 0], [side * .06, -1, -.08], amount);
    const fore = slerp([side * .17, -1, .06], [side * .05, -1, -.12], amount);
    const { ankle, foot } = plantedFoot(side);
    return {
      arm: linked(shoulder, upper, fore, lengths.upper, lengths.fore),
      leg: reach(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, forward, lengths.thigh, lengths.shin),
      foot,
    };
  }, spine, crown, face, [[-stance.hipHalfWidth, 0, 4], [stance.hipHalfWidth, 0, 4]], hip);
  // Effort sits in the hamstrings, at the back of the mid-thigh.
  const thigh = midpoint(pose.halves[0].leg[0], pose.halves[0].leg[1]);
  pose.effort = [0, thigh[1], thigh[2] - 6];
  pose.hands = ['hang', 'hang'];
  pose.feet = ['flat', 'flat'];
  return pose;
}

export const standingStretches: readonly RoutineMove[] = [
  { key: 'standing-forward-fold', duration: 13000, pose: standingForwardFold, still: .54,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'wrist-stretches-three-ways', duration: 20000, pose: wristStretches, still: .26,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'cross-body-shoulder-stretch', duration: 18000, pose: crossBodyShoulderStretch, still: .23,
    views: [routineViews.oblique, routineViews.front, routineViews.overhead] },
  { key: 'overhead-triceps-stretch', duration: 24000, pose: overheadTricepsStretch, still: .27,
    views: [routineViews.rearOblique, routineViews.oblique, routineViews.side] },
  { key: 'neck-stretches-in-four-directions', duration: 14000, pose: neckStretches, still: .16,
    views: [routineViews.front, routineViews.oblique, routineViews.side] },
  { key: 'low-lunge-hip-flexor-stretch', duration: lungeDurations.low, pose: lowLungeHipFlexor, still: .26,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'half-kneeling-ankle-stretch', duration: lungeDurations.kneel, pose: halfKneelingAnkle, still: .26,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'world-s-greatest-stretch', duration: lungeDurations.greatest, pose: worldsGreatestStretch, still: .266,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'toes-in-hamstring-hinge', duration: 9000, pose: toesInHinge, still: .5,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'single-leg-airplane', duration: 28000, pose: singleLegAirplane, still: .22,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
];
