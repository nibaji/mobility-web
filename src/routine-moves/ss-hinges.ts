// Standing hip hinges: toes-in hamstring hinge and single-leg airplane.
// Centimetres, y up, the figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, along, body, forward, lengths, linked, midpoint, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { HandAim, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { plantedFoot, sagittalSpine, slerp, span, stance } from './common.ts';
import { across, balance, blendLimb, cross, hangingArm, lerp, radians, rotate } from './ss-kit.ts';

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
  const { pose } = balance(make, [0, .4 + 3.6 * amount], [false, true]);
  const thigh = midpoint(pose.halves[0].leg[0], pose.halves[0].leg[1]);
  pose.effort = add(thigh, [0, 0, -6]);
  pose.hands = ['hang', 'hang'];
  pose.feet = ['flat', 'flat'];
  return pose;
}

// Single-leg airplane, on the right leg and then the left. Standing on one leg with the knee
// soft and the arms straight out in a T, the figure hinges forward until the trunk is about 75
// degrees from vertical while the other leg lifts behind in line with it. The pelvis, chest,
// arms and lifted leg then turn as one unit about the standing hip: open toward the lifted-leg
// side until the hips are nearly stacked, back down past square to slightly closed, and square
// again. The figure rises and puts the foot down. The standing hip moves so the centre of mass
// stays over the middle of the standing foot, which never turns.
const plane = { lean: radians(75), open: radians(70), close: radians(12), legSpan: 82.6, freeKnee: radians(6) };

function airplaneSide(stand: Side, u: number): Pose {
  // The weight is over the standing foot before the other foot leaves the floor, and until it is back down.
  const shiftOver = span(u, 0, .068) * (1 - span(u, .932, 1));
  // The foot rises straight up before the leg swings under the hips and back.
  const raised = span(u, .055, .1) * (1 - span(u, .9, .945));
  const lift = span(u, .075, .15) * (1 - span(u, .85, .925));
  const wings = span(u, .01, .15) * (1 - span(u, .85, .99));
  const hinge = span(u, .092, .273) * (1 - span(u, .712, .892));
  const open = span(u, .275, .43) * (1 - span(u, .46, .64));
  const close = span(u, .46, .64) * (1 - span(u, .65, .71));
  const lean = plane.lean * hinge;
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  // Opening turns the front of the body toward the lifted-leg side, which raises that hip and shoulder.
  const angle = -stand * (plane.open * open - plane.close * close);
  // The one left-right axis shared by the hips, the shoulders and the arms.
  const lateral = rotate([1, 0, 0], axis, angle);
  const front = rotate([0, -Math.sin(lean), Math.cos(lean)], axis, angle);
  const freeSide = -stand as Side;
  const index = (side: Side) => side < 0 ? 0 : 1;
  const make = ([dx, , dz]: Vec): Pose => {
    const stanceFoot = plantedFoot(stand);
    const freeFoot = plantedFoot(freeSide);
    // The standing hip is the pivot: its height follows the stance leg, which keeps a soft knee.
    const pivotX = dx + stand * stance.hipHalfWidth;
    const horizontal = Math.hypot(dx, dz);
    const legSpan = stance.legSpan + (plane.legSpan - stance.legSpan) * shiftOver;
    const pivot: Vec = [pivotX, stance.ankleHeight + Math.sqrt(legSpan ** 2 - horizontal ** 2), dz];
    const pelvis = add(pivot, scale(lateral, freeSide * stance.hipHalfWidth));
    const spine = sagittalSpine(pelvis, lean, 0);
    const chest = spine.at(-1)!;
    return body((side: Side): Half => {
      const shoulder = add(chest, scale(lateral, side * stance.shoulderHalfWidth));
      const out = scale(lateral, side);
      const wing = linked(shoulder, out, out, lengths.upper, lengths.fore);
      const arm = blendLimb(hangingArm(shoulder, side), wing, wings, shoulder);
      const joint = add(pelvis, scale(lateral, side * stance.hipHalfWidth));
      if (side === stand) {
        return { arm, leg: reach(joint, stanceFoot.ankle, forward, lengths.thigh, lengths.shin), foot: stanceFoot.foot };
      }
      // The free leg first bends at the hip and knee to lift the foot clear of the floor, then
      // straightens as it swings back in line with the trunk, so the foot never drags. It turns
      // with the pelvis: its knee bends about the pelvis's own axis.
      const planted = reach(joint, add(freeFoot.ankle, [0, 7 * raised, 0]), forward, lengths.thigh, lengths.shin);
      const tucked = lift * (1 - span(hinge, 0, .8));
      const thighDir = rotate(scale(axis, -1), lateral, -radians(22) * tucked);
      const kneeBend = radians(56) * tucked + plane.freeKnee * hinge;
      const air = linked(joint, thighDir, rotate(thighDir, lateral, kneeBend), lengths.thigh, lengths.shin);
      const leg = lift > 0 ? blendLimb(planted, air, lift, joint) : planted;
      return { arm, leg, foot: along(leg[2], [0, -.17, 1], stance.footLength) };
    }, spine, axis, front, [[stanceFoot.ankle[0], 0, 4]], [0, 0, 0]);
  };
  const target = plantedFoot(stand).ankle;
  const { pose } = balance(make, [(target[0] - stand) * shiftOver, .4 + 3.6 * shiftOver]);
  // Free foot: level and forward on the floor; lifted, its toes point where the pelvis faces.
  const free = pose.halves[index(freeSide)].leg;
  const shin = unit(sub(free[2], free[1]));
  // Near the floor the ankle stays bent up so the toes clear it; high up the foot relaxes.
  const natural = unit(add(unit(across(front, shin)), scale(shin, lerp(-.4, .27, span(hinge, .3, .9)))));
  const footAim = slerp([0, 0, 1], natural, span(raised, .2, 1));
  pose.feet = stand < 0 ? ['flat', raised > 0 ? 'free' : 'flat'] : [raised > 0 ? 'free' : 'flat', 'flat'];
  pose.footAims = stand < 0 ? [undefined, footAim] : [footAim, undefined];
  // Hands in line with the forearms: palms toward the thighs while hanging, and facing the way the
  // chest faces in the T, so they face the floor when the hinged trunk is square.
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
