// Standing upper-body stretches: neck, wrists, cross-body shoulder and overhead triceps.
// Centimetres, y up, the figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, along, body, forward, lengths, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { Half, HandAim, HandMode, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { plantedFoot, sagittalSpine, span, stance, standingHip } from './common.ts';
import { across, aimPath, blendLimb, cross, handSurface, hangingArm, limbPath, radians, rotate, slerpAim, wristForPalm } from './ss-kit.ts';
import { slerp } from './common.ts';

const hip: Vec = [0, standingHip, 0];

interface Upper {
  /** Arm for each half, or undefined to let it hang. */
  arms?: [Limb | undefined, Limb | undefined];
  aims?: [HandAim | undefined, HandAim | undefined];
  hands?: [HandMode, HandMode];
  /** Head direction (crown) and face direction. */
  crown?: Vec;
  face?: Vec;
  /** Shoulder points, when a shoulder protracts or lifts. */
  shoulders?: [Vec, Vec];
  effort: Vec;
}

/** A standing figure, feet hip-width and flat, knees soft, the trunk upright and still. */
export function standingUpper({ arms, aims, hands, crown = [0, 1, 0], face = forward, shoulders, effort }: Upper): Pose {
  const spine = sagittalSpine(hip, 0, 0);
  const chest = spine.at(-1)!;
  const pose = body((side: Side): Half => {
    const index = side < 0 ? 0 : 1;
    const shoulder = shoulders?.[index] ?? add(chest, [side * stance.shoulderHalfWidth, 0, 0]);
    const { ankle, foot } = plantedFoot(side);
    return {
      arm: arms?.[index] ?? hangingArm(shoulder, side),
      leg: reach(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, forward, lengths.thigh, lengths.shin),
      foot,
    };
  }, spine, crown, face, [[-stance.hipHalfWidth, 0, 4], [stance.hipHalfWidth, 0, 4]], effort);
  pose.hands = hands ?? ['hang', 'hang'];
  pose.feet = ['flat', 'flat'];
  if (aims) pose.handAims = aims;
  return pose;
}

export const uprightChest = sagittalSpine(hip, 0, 0).at(-1)!;

// Neck stretches in four directions: right ear toward the right shoulder, then the left ear
// toward the left shoulder (lateral flexion about 35 degrees), chin toward the chest (flexion
// about 40 degrees), then a slight look up (extension about 20 degrees). Each goes slowly,
// holds briefly and returns to neutral. Trunk and shoulders stay still, the arms hang.
export function neckStretches(p: number): Pose {
  const right = span(p, .03, .12) * (1 - span(p, .2, .28));
  const left = span(p, .3, .39) * (1 - span(p, .47, .55));
  const chin = span(p, .57, .66) * (1 - span(p, .74, .82));
  const lookUp = span(p, .84, .9) * (1 - span(p, .94, .995));
  // Flexion turns the crown toward +z about the x axis; a tilt to the right (-x) turns it about +z.
  const pitch = radians(40) * chin - radians(20) * lookUp;
  const tilt = radians(35) * (right - left);
  const crown = rotate(rotate([0, 1, 0], [1, 0, 0], pitch), [0, 0, 1], tilt);
  const face = rotate(rotate(forward, [1, 0, 0], pitch), [0, 0, 1], tilt);
  // The stretch is felt on the side away from the tilt, at the back of the neck when the chin drops
  // and at the front when looking up.
  const neck = along(uprightChest, [0, 1, 0], 7);
  const effort = add(neck, [6 * (right - left), 0, -5 * chin + 4 * lookUp]);
  return standingUpper({ crown, face, effort });
}

/**
 * A hand frame from the forearm: `turn` rotates the palm about the forearm from facing the midline
 * (thumb up) toward facing up (positive) or down (negative); `flex` bends the wrist toward the palm
 * (positive) or the back of the hand (negative); `ulnar` tips the fingers away from the thumb.
 */
export function wristAim(elbow: Vec, wrist: Vec, side: Side, turn: number, flex: number, ulnar = 0): HandAim {
  const axis = unit(sub(wrist, elbow));
  const medial = unit(across([-side, 0, 0], axis));
  // For the right hand (side -1) a positive turn about the forearm carries a medial palm up.
  const palm0 = rotate(medial, axis, -side * turn);
  const thumb = unit(cross(axis, palm0));
  const radial = side < 0 ? thumb : scale(thumb, -1);
  const fingers0 = add(scale(axis, Math.cos(flex)), scale(palm0, Math.sin(flex)));
  const palm = add(scale(palm0, Math.cos(flex)), scale(axis, -Math.sin(flex)));
  const fingers = add(scale(fingers0, Math.cos(ulnar)), scale(radial, -Math.sin(ulnar)));
  return { fingers, palm };
}

const shoulderAt = (side: Side): Vec => add(uprightChest, [side * stance.shoulderHalfWidth, 0, 0]);

/** Places the helping hand's palm on `contact` (outward normal `normal`), fingers toward `fingers`, from `shoulder`. */
function helpingArm(shoulder: Vec, contact: Vec, normal: Vec, fingers: Vec, elbowToward: Vec, lift = 0) {
  const { wrist, aim } = wristForPalm(contact, normal, fingers, .2 + lift * .3);
  // A released hand lifts off upward and a little away from the surface.
  return { arm: reach(shoulder, add(wrist, [0, lift, 0]), elbowToward, lengths.upper, lengths.fore), aim };
}

// Wrist stretches, three ways, with the right arm out in front, elbow almost straight, the left
// hand helping: (1) palm up, the left palm presses the right fingers down and back, extending the
// wrist about 70 degrees; (2) palm down, the left palm presses the back of the right hand down,
// flexing the wrist about 70 degrees; (3) palm facing in with the thumb up, the left hand over the
// thumb side draws it back, tipping the hand about 20 degrees toward the little finger. Between
// positions the left hand lifts away a few centimetres while the right hand turns.
// The rig's hands are rigid, so the thumb itself cannot be drawn back: the third position shows
// the whole hand tipped by the hand on its thumb side.
export function wristStretches(p: number): Pose {
  const raise = span(p, .03, .12) * (1 - span(p, .9, .98));
  const [extend, flexion, tip] = [span(p, .13, .2) * (1 - span(p, .32, .38)),
    span(p, .44, .51) * (1 - span(p, .62, .68)), span(p, .73, .79) * (1 - span(p, .86, .9))];
  // Forearm turn: palm up for the first position, down for the second, in for the third.
  const turn = radians(90) * (span(p, .05, .13) * (1 - span(p, .38, .44)) - span(p, .38, .44) * (1 - span(p, .68, .73)));
  const grip = Math.max(span(p, .1, .17) * (1 - span(p, .32, .37)), span(p, .4, .47) * (1 - span(p, .62, .67)),
    span(p, .69, .75) * (1 - span(p, .86, .91)));
  const rightShoulder = shoulderAt(-1);
  // Out in front, a little below the shoulder and toward the midline, elbow slightly bent.
  const outFront = reach(rightShoulder, add(rightShoulder, [16, -11, 50.5]), [.15, -1, 0], lengths.upper, lengths.fore);
  const right = blendLimb(hangingArm(rightShoulder, -1), outFront, raise);
  const rightAim = wristAim(right[1], right[2], -1, turn, radians(70) * (flexion - extend), radians(20) * tip);
  // The left palm meets the right hand where its surface faces forward (the palm side of the
  // extended fingers, then the back of the flexed hand) and then where it faces up (the thumb edge).
  const normal = unit(slerp([0, -.35, .94], [0, 1, .1], span(p, .66, .72)));
  const contact = handSurface(right[2], rightAim, normal, -1);
  const present = span(p, .06, .14) * (1 - span(p, .88, .96));
  // The helping shoulder comes forward a little as the left hand reaches across.
  const leftShoulder = add(shoulderAt(1), scale([-1.5, 0, 6], present));
  // Fingers point across toward the right, a little down.
  const held = helpingArm(leftShoulder, contact, normal, [-1, -.35, -.1], [1, -1.2, 0], 3.5 * (1 - grip));
  const left = blendLimb(hangingArm(leftShoulder, 1), held.arm, present);
  const hangLeft = wristAim(left[1], left[2], 1, 0, 0);
  const leftAim = slerpAim(hangLeft, held.aim, present);
  const effort = add(right[1], scale(unit(sub(right[2], right[1])), 12));
  return standingUpper({ arms: [right, left], aims: [rightAim, leftAim], effort, shoulders: [rightShoulder, leftShoulder] });
}

// Cross-body shoulder stretch, right arm then left. The arm rises across the front of the chest,
// almost straight, a little below shoulder height. The other hand holds it just above the elbow
// and draws it toward the chest (horizontal adduction from about 50 to 60 degrees across the
// midline, with the shoulder blade gliding forward a few centimetres), holds, releases and lowers.
function crossBodySide(target: Side, u: number): Pose {
  const helper = -target as Side;
  // The arm rises forward first, then swings across, and returns the same way.
  const lift = span(u, .02, .15) * (1 - span(u, .8, .98));
  const raise = span(u, .08, .22) * (1 - span(u, .7, .84));
  const grip = span(u, .18, .28) * (1 - span(u, .64, .72));
  const draw = span(u, .28, .38) * (1 - span(u, .56, .65));
  const present = span(u, .06, .26) * (1 - span(u, .68, .88));
  // The shoulder blade glides forward and the arm turns closer to the chest as it is drawn in.
  const shoulder = add(shoulderAt(target), [-target * 1.5 * raise, 0, (3 + 2 * draw) * raise]);
  const angle = radians(38 - 8 * draw);
  const upperArm: Vec = [-target * Math.cos(angle), -.1, Math.sin(angle)];
  const fore = rotate(upperArm, [0, 1, 0], -target * radians(12));
  const reached = linkedArm(shoulder, upperArm, fore);
  const forward = linkedArm(shoulder, [target * .15, -.25, 1], [target * .1, -.2, 1]);
  const arm = blendLimb(blendLimb(hangingArm(shoulder, target), forward, lift), reached, raise);
  const forearm = unit(sub(arm[2], arm[1]));
  // Palm toward the chest, thumb up, blending from the hanging hand.
  const armAim = slerpAim(wristAim(arm[1], arm[2], target, 0, 0), { fingers: forearm, palm: [target * .2, 0, -1] }, raise);
  // The helping palm rests on the front of the arm, 5 cm above the elbow, fingers over the top.
  const upperDir = unit(sub(arm[1], arm[0]));
  const onArm = add(arm[0], scale(upperDir, lengths.upper - 5));
  const outward = unit(across([0, .25, 1], upperDir));
  const radius = 3.1;
  const contact = add(onArm, scale(outward, radius));
  const helperShoulder = shoulderAt(helper);
  const held = helpingArm(helperShoulder, contact, outward, [target * .3, 1, -.6], [helper, -1, -.3], 3 * (1 - grip));
  // The helping arm bends the elbow to bring the hand forward, then reaches up to the arm.
  const hanging = hangingArm(helperShoulder, helper);
  const bent = linkedArm(helperShoulder, [helper * .15, -1, .3], [-helper * .25, .45, 1]);
  const help = present < .5 ? blendLimb(hanging, bent, present * 2) : blendLimb(bent, held.arm, present * 2 - 1);
  const bentAim = wristAim(bent[1], bent[2], helper, 0, 0);
  const helpAim = present < .5 ? slerpAim(wristAim(hanging[1], hanging[2], helper, 0, 0), bentAim, present * 2)
    : slerpAim(bentAim, held.aim, present * 2 - 1);
  const arms: [Limb, Limb] = target < 0 ? [arm, help] : [help, arm];
  const aims: [HandAim, HandAim] = target < 0 ? [armAim, helpAim] : [helpAim, armAim];
  const shoulders: [Vec, Vec] = target < 0 ? [shoulder, helperShoulder] : [helperShoulder, shoulder];
  // Felt at the back of the shoulder of the crossing arm.
  const effort = add(shoulder, [target * 3, -2, -6]);
  return standingUpper({ arms, aims, shoulders, effort });
}

function linkedArm(shoulder: Vec, upper: Vec, fore: Vec): Limb {
  const elbow = along(shoulder, upper, lengths.upper);
  return [shoulder, elbow, along(elbow, fore, lengths.fore)];
}

export function crossBodyShoulderStretch(p: number): Pose {
  return p < .5 ? crossBodySide(-1, p * 2) : crossBodySide(1, p * 2 - 1);
}

// Overhead triceps stretch, right arm then left. The arm rises forward and overhead, then the
// elbow bends fully (about 140 degrees) so the hand rests on the upper back below the neck, palm
// toward the back, the elbow beside the head. The other hand reaches over the head, rests on
// the elbow and eases it back about 10 degrees, holds, releases, and both arms lower.
function tricepsSide(target: Side, u: number): Pose {
  const helper = -target as Side;
  const raise = span(u, 0, .45) * (1 - span(u, .59, 1));
  const present = span(u, .15, .45) * (1 - span(u, .6, .93));
  const grip = span(u, .43, .48) * (1 - span(u, .58, .62));
  const ease = span(u, .48, .52) * (1 - span(u, .56, .6));
  const shoulder = add(shoulderAt(target), [0, 1.5 * raise, 0]);
  // The upper arm stands beside the head, eased back by the other hand.
  const upperDir = unit(slerp([target * .17, 1, -.17], [target * .13, 1, -.32], ease));
  const elbow = along(shoulder, upperDir, lengths.upper);
  // The hand drops behind the neck toward the top of the shoulder blades.
  const toward: Vec = [-target, uprightChest[1] + 2, -10.5];
  const folded = linkedArm(shoulder, upperDir, sub(toward, elbow));
  // Up in front, then overhead with the forearm dropping backward behind the head (not across it).
  const forward = linkedArm(shoulder, [target * .12, .6, 1], [target * .1, 1.4, .5]);
  const overhead = linkedArm(shoulder, upperDir, [target * .1, .45, -1]);
  const stages = [2.3, 1.2, 1];
  const arm = limbPath([hangingArm(shoulder, target), forward, overhead, folded], raise, stages);
  const aim = (limb: Limb, palm: Vec): HandAim => ({ fingers: unit(sub(limb[2], limb[1])), palm });
  const armAim = aimPath([
    wristAim(...pair(hangingArm(shoulder, target)), target, 0, 0),
    aim(forward, [-target, 0, 0]),
    aim(overhead, [-target * .5, -.6, -.4]),
    // Palm toward the upper back, fingers down.
    aim(folded, [0, 0, 1]),
  ], raise, stages);
  // The helping hand rests over the elbow, palm on its front and top, fingers wrapping outward.
  // The helping palm rests on the top and front of the bent elbow, which is about 3 cm round.
  const outward = unit([-target * .3, 1, .7]);
  const contact = add(elbow, scale(outward, 2.3));
  const helperShoulder = shoulderAt(helper);
  const held = helpingArm(helperShoulder, contact, outward, [target * .3, 1, -.6], [helper * .6, 2, 0], 3 * (1 - grip));
  const hanging = hangingArm(helperShoulder, helper);
  const bent = linkedArm(helperShoulder, [helper * .2, .1, 1], [-helper * .3, 1, .4]);
  const help = limbPath([hanging, bent, held.arm], present, [1.7, 1]);
  const helpAim = aimPath([wristAim(...pair(hanging), helper, 0, 0), aim(bent, [-helper, 0, 0]), held.aim], present, [1.7, 1]);
  const arms: [Limb, Limb] = target < 0 ? [arm, help] : [help, arm];
  const aims: [HandAim, HandAim] = target < 0 ? [armAim, helpAim] : [helpAim, armAim];
  const shoulders: [Vec, Vec] = target < 0 ? [shoulder, helperShoulder] : [helperShoulder, shoulder];
  // Felt along the back of the upper arm.
  const effort = add(along(shoulder, upperDir, 15), [0, 0, -4]);
  return standingUpper({ arms, aims, shoulders, effort });
}

const pair = (limb: Limb): [Vec, Vec] => [limb[1], limb[2]];

export function overheadTricepsStretch(p: number): Pose {
  return p < .5 ? tricepsSide(-1, p * 2) : tricepsSide(1, p * 2 - 1);
}
