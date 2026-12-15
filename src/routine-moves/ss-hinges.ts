// Standing hip hinges: toes-in hamstring hinge and single-leg airplane.
// Centimetres, y up, the figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, along, body, forward, lengths, linked, midpoint, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { HandAim, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { plantedFoot, sagittalSpine, slerp, span, stance } from './common.ts';
import { across, blendLimb, centreOfMass, cross, hangingArm, radians, rotate } from './ss-kit.ts';

/** Moves the pelvis (x and z) until the centre of mass lies over `target` (x, z). */
function balance(make: (shift: Vec) => Pose, target: readonly [number, number], free: readonly [boolean, boolean] = [true, true]) {
  let shift: Vec = [0, 0, 0];
  let pose = make(shift);
  for (let i = 0; i < 8; i++) {
    const com = centreOfMass(pose);
    // About 85% of the body mass moves with the pelvis.
    shift = add(shift, [free[0] ? (target[0] - com[0]) / .85 : 0, 0, free[1] ? (target[1] - com[2]) / .85 : 0]);
    pose = make(shift);
  }
  return pose;
}

const hingeLegSpan = 83.2; // knees soft: about 14 degrees of bend
const toesIn = radians(12);

// Toes-in hamstring hinge: feet hip-width with the toes turned in about 12 degrees, knees soft
// and tracking over the toes. The hips push back and the trunk tips forward with a flat back
// and the neck in line (hip flexion about 70 degrees), holds, then rises. The hips travel back
// as far as keeps the centre of mass over the middle of the feet; the arms hang.
export function toesInHinge(p: number): Pose {
  const amount = span(p, .08, .4) * (1 - span(p, .62, .92));
  const lean = radians(68) * amount;
  const make = ([, , back]: Vec): Pose => {
    const legSpan = stance.legSpan + (hingeLegSpan - stance.legSpan) * amount;
    const hip: Vec = [0, stance.ankleHeight + Math.sqrt(legSpan ** 2 - back ** 2), back];
    // A flat back: the spine stays straight, with a slight extension at the top.
    const spine = sagittalSpine(hip, lean, -radians(4) * amount);
    const chest = spine.at(-1)!;
    const axis = unit(sub(chest, spine[6]));
    const pose = body((side: Side): Half => {
      const shoulder = add(chest, [side * stance.shoulderHalfWidth, 0, 0]);
      const { ankle, foot } = plantedFoot(side, 0, -toesIn);
      // Arms hang under gravity, a little forward of vertical.
      const upper = slerp([side * .1, -1, 0], [side * .04, -1, .12], amount);
      const fore = slerp([side * .17, -1, .06], [side * .03, -1, .16], amount);
      return {
        arm: linked(shoulder, upper, fore, lengths.upper, lengths.fore),
        // The knee bends toward the turned-in toes.
        leg: reach(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, sub(foot, ankle), lengths.thigh, lengths.shin),
        foot,
      };
    }, spine, axis, unit(cross([1, 0, 0], axis)), [[-stance.hipHalfWidth, 0, 4], [stance.hipHalfWidth, 0, 4]], [0, 0, 0]);
    return pose;
  };
  // Quiet standing keeps the centre of mass just ahead of the ankles; the hinge carries it over the midfoot.
  const pose = balance(make, [0, .4 + 3.6 * amount], [false, true]);
  const thigh = midpoint(pose.halves[0].leg[0], pose.halves[0].leg[1]);
  pose.effort = add(thigh, [0, 0, -6]);
  pose.hands = ['hang', 'hang'];
  pose.feet = ['flat', 'flat'];
  return pose;
}

// Single-leg airplane, on the right leg and then the left. Standing on one leg with the knee
// soft, the figure hinges forward until the trunk is about 70 degrees from vertical while the
// other leg lifts behind in line with it, arms out to the sides like wings. The chest turns
// about 40 degrees toward the standing-leg side, returns, and the figure rises and puts the
// foot down. The pelvis moves so the centre of mass stays over the middle of the standing foot.
const plane = { lean: radians(70), turn: radians(40), legSpan: 82.6, freeKnee: radians(8) };

function airplaneSide(stand: Side, u: number): Pose {
  const shiftOver = span(u, 0, .1) * (1 - span(u, .9, 1));
  const lift = span(u, .06, .16) * (1 - span(u, .84, .94));
  const hinge = span(u, .12, .36) * (1 - span(u, .7, .9));
  const turn = span(u, .42, .52) * (1 - span(u, .6, .7));
  const lean = plane.lean * hinge;
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const chestFront0: Vec = [0, -Math.sin(lean), Math.cos(lean)];
  // Turning toward the stance side: about the trunk axis, the chest front turns toward the stance side.
  const angle = -stand * plane.turn * turn;
  const lateral = rotate([1, 0, 0], axis, angle);
  const front = rotate(chestFront0, axis, angle);
  const freeSide = -stand as Side;
  const wings = span(u, .1, .3) * (1 - span(u, .74, .9));
  const index = (side: Side) => side < 0 ? 0 : 1;
  const make = ([dx, , dz]: Vec): Pose => {
    const stanceFoot = plantedFoot(stand);
    const freeFoot = plantedFoot(freeSide);
    // Hip height follows the stance leg, which keeps a soft knee.
    const stanceHipX = dx + stand * stance.hipHalfWidth;
    const horizontal = Math.hypot(stanceHipX - stanceFoot.ankle[0], dz);
    const legSpan = stance.legSpan + (plane.legSpan - stance.legSpan) * shiftOver;
    const hip: Vec = [dx, stance.ankleHeight + Math.sqrt(legSpan ** 2 - horizontal ** 2), dz];
    const spine = sagittalSpine(hip, lean, 0);
    const chest = spine.at(-1)!;
    const pose = body((side: Side): Half => {
      const shoulder = add(chest, scale(lateral, side * stance.shoulderHalfWidth));
      const hang = hangingArm(shoulder, side);
      // Wings: out to the side, a little back toward the hips, elbows soft.
      const out = scale(lateral, side);
      const wing = linked(shoulder, add(out, scale(axis, -.18)), add(out, add(scale(axis, -.12), scale(front, -.08))),
        lengths.upper, lengths.fore);
      const arm = blendLimb(hang, wing, wings, shoulder);
      const joint = add(hip, [side * stance.hipHalfWidth, 0, 0]);
      if (side === stand) {
        return { arm, leg: reach(joint, stanceFoot.ankle, forward, lengths.thigh, lengths.shin), foot: stanceFoot.foot };
      }
      // The free leg first bends a little to lift the foot, then swings back in line with the trunk.
      const planted = reach(joint, freeFoot.ankle, forward, lengths.thigh, lengths.shin);
      const thighDir: Vec = [0, -Math.cos(lean), -Math.sin(lean)];
      const kneeBend = radians(25) * lift * (1 - hinge) + plane.freeKnee * hinge;
      const shinDir = rotate(thighDir, [1, 0, 0], kneeBend);
      const air = linked(joint, thighDir, shinDir, lengths.thigh, lengths.shin);
      const leg = lift > 0 ? blendLimb(planted, air, lift, joint) : planted;
      return { arm, leg, foot: along(leg[2], [0, -.17, 1], stance.footLength) };
    }, spine, axis, front, [[stanceFoot.ankle[0], 0, 4]], [0, 0, 0]);
    return pose;
  };
  const target = plantedFoot(stand).ankle;
  const pose = balance(make, [(target[0] - stand) * shiftOver, .4 + 3.6 * shiftOver]);
  // Free foot: level and forward on the floor, relaxing to a right angle with the shin as it lifts.
  const free = pose.halves[index(freeSide)].leg;
  const shin = unit(sub(free[2], free[1]));
  const natural = unit(add(unit(across([0, -1, 0], shin)), scale(shin, .27)));
  const footAim = slerp([0, 0, 1], natural, lift);
  pose.feet = stand < 0 ? ['flat', lift > 0 ? 'free' : 'flat'] : [lift > 0 ? 'free' : 'flat', 'flat'];
  pose.footAims = stand < 0 ? [undefined, footAim] : [footAim, undefined];
  // Hands: palms toward the thighs while hanging, palms toward the floor as wings.
  pose.hands = ['hang', 'hang'];
  pose.handAims = pose.halves.map(({ arm }, i): HandAim => {
    const side: Side = i === 0 ? -1 : 1;
    const fingers = unit(sub(arm[2], arm[1]));
    return { fingers, palm: slerp([-side, 0, 0], front, wings) };
  }) as [HandAim, HandAim];
  const stanceLeg = pose.halves[index(stand)].leg;
  pose.effort = along(stanceLeg[0], sub(stanceLeg[1], stanceLeg[0]), 8);
  return pose;
}

export function singleLegAirplane(p: number): Pose {
  return p < .5 ? airplaneSide(-1, p * 2) : airplaneSide(1, p * 2 - 1);
}
