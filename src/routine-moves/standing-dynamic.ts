// Standing dynamic moves. Add one entry per move to `standingDynamic`; see registry.ts.
import { add, body, forward, lengths, linked, reach, unit, up } from '../exercises/rig.ts';
import type { Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { plantedFoot, routineViews, slerp, span, stance, standingHip } from './common.ts';
import type { RoutineMove } from './registry.ts';
import { deepSquatHipRotation, kettlebellSwing, plateAroundTheWorld, pryingSquat, swingLoop, swingTop } from './sd-loaded.ts';
import { ankleCircles, oppositeArmCircles, elbowCircles, hipCircles, neckCircles, wristCircles } from './sd-simple.ts';

// Arm circles: the arms rise out to the sides, circle forward three times from small to
// larger, circle backward three times, then lower. Elbows stay straight and the trunk still.
// The largest circle opens 40 degrees either way: 50 to 130 degrees of elevation and 30 degrees
// behind the line of the shoulders, inside the usual 45 degrees of horizontal extension.
const circleCone = 40 * Math.PI / 180;
const circles = 3;
const armOut = (side: Side): Vec => unit([side * Math.cos(.17), 0, Math.sin(.17)]);

function armCircles(p: number): Pose {
  const hip: Vec = [0, standingHip, 0];
  const chest = add(hip, [0, lengths.trunk, 0]);
  // Forward circles fill .1-.5 and backward circles .5-.9; the radius grows, then
  // closes to nothing at each change of direction so the path never jumps.
  const raised = span(p, 0, .1) * (1 - span(p, .9, 1));
  const phase = p < .5 ? (p - .1) / .4 : (p - .5) / .4;
  const circling = Math.min(1, Math.max(0, phase));
  const radius = Math.tan(circleCone) * span(circling, 0, .7) * (1 - span(circling, .85, 1));
  const angle = (p < .5 ? 1 : -1) * 2 * Math.PI * circles * circling;

  const pose = body((side): Half => {
    const rest = add(chest, [side * stance.shoulderHalfWidth, 0, 0]);
    const out = armOut(side);
    // Up, then forward: increasing angle draws the top of the circle forward.
    const ahead = unit(add(forward, [-out[0] * out[2], 0, -out[2] * out[2]]));
    const circle = unit(add(out, add([0, radius * Math.cos(angle), 0], [ahead[0] * radius * Math.sin(angle), 0, ahead[2] * radius * Math.sin(angle)])));
    const upper = slerp([side * .1, -1, 0], circle, raised);
    // The shoulder blade lifts the shoulder with the arm: 1 cm at shoulder height, 1.6 cm at the top of the largest circle.
    const shoulder = add(rest, [0, 1 + upper[1], 0]);
    const fore = slerp([side * .17, -1, .06], circle, raised);
    const { ankle, foot } = plantedFoot(side);
    const hipJoint = add(hip, [side * stance.hipHalfWidth, 0, 0]);
    return {
      arm: linked(shoulder, upper, fore, lengths.upper, lengths.fore),
      leg: reach(hipJoint, ankle, forward, lengths.thigh, lengths.shin),
      foot,
    };
  }, [hip, chest], up, forward, [[-stance.hipHalfWidth, 0, 4], [stance.hipHalfWidth, 0, 4]], chest);
  pose.hands = ['open', 'open'];
  pose.feet = ['flat', 'flat'];
  return pose;
}

export const standingDynamic: readonly RoutineMove[] = [
  { key: 'arm-circles', duration: 16000, pose: armCircles, still: .2,
    views: [routineViews.front, routineViews.oblique, routineViews.side] },
  { key: 'wrist-circles', duration: 12000, pose: wristCircles, still: .2,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'elbow-circles', duration: 13000, pose: elbowCircles, still: .2,
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'opposite-arm-circles', duration: 11000, pose: oppositeArmCircles, still: .2,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'hip-circles', duration: 16000, pose: hipCircles, still: .1,
    views: [routineViews.oblique, routineViews.front, routineViews.side] },
  { key: 'neck-circles', duration: 14000, pose: neckCircles, still: .2,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'standing-ankle-circles', duration: 22000, pose: ankleCircles, still: .14,
    views: [routineViews.oblique, routineViews.side, routineViews.front] },
  { key: 'kettlebell-swing', duration: swingLoop() * 1000, pose: kettlebellSwing, still: swingTop(),
    views: [routineViews.side, routineViews.oblique, routineViews.front] },
  { key: 'deep-squat-hip-rotation', duration: 13000, pose: deepSquatHipRotation, still: .3,
    views: [routineViews.front, routineViews.oblique, routineViews.side] },
  { key: 'prying-squat-with-weight-shifts', duration: 14000, pose: pryingSquat, still: .4,
    views: [routineViews.front, routineViews.oblique, routineViews.side] },
  { key: 'plate-around-the-world', duration: 12000, pose: plateAroundTheWorld, still: 0,
    views: [routineViews.oblique, routineViews.front, routineViews.side] },
];
