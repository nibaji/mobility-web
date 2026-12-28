// Standing upper-body stretches: neck, wrists, cross-body shoulder and overhead triceps.
// Centimetres, y up, the figure faces +z, halves[0] (at -x) is the figure's right side.
import { add, along, body, forward, lengths, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { Half, HandAim, HandMode, HandShape, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { thumbTipAt } from '../three/hand.ts';
import { plantedFoot, sagittalSpine, span, stance, standingHip } from './common.ts';
import { across, aimPath, blendLimb, cross, dot, hangingArm, limbPath, radians, rotate, slerpAim, wristForPalm } from './ss-kit.ts';
import { slerp } from './common.ts';

const hip: Vec = [0, standingHip, 0];

interface Upper {
  /** Arm for each half, or undefined to let it hang. */
  arms?: [Limb | undefined, Limb | undefined];
  aims?: [HandAim | undefined, HandAim | undefined];
  hands?: [HandMode, HandMode];
  shapes?: [HandShape | undefined, HandShape | undefined];
  /** Head direction (crown) and face direction. */
  crown?: Vec;
  face?: Vec;
  /** Shoulder points, when a shoulder protracts or lifts. */
  shoulders?: [Vec, Vec];
  effort: Vec;
}

/** A standing figure, feet hip-width and flat, knees soft, the trunk upright and still. */
export function standingUpper({ arms, aims, hands, shapes, crown = [0, 1, 0], face = forward, shoulders, effort }: Upper): Pose {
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
  if (shapes) pose.handShapes = shapes;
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

/** Where a helping hand rests: a surface point, its outward normal and how far along the hand it touches. */
interface Rest { contact: Vec; normal: Vec; along?: number; /** Room between the palm's plane and the contact, which bent fingers fill. */ gap?: number }

/** As `helpingArm`, with the fingers following the line of the forearm across the surface, so the wrist only bends and never tips. */
function straightHelpingArm(shoulder: Vec, rest: Rest, fingers: Vec, elbowToward: Vec, lift = 0) {
  let held = helpingArm(shoulder, rest, fingers, elbowToward, lift);
  for (let i = 0; i < 4; i++) held = helpingArm(shoulder, rest, sub(held.arm[2], held.arm[1]), elbowToward, lift);
  return held;
}

/** Places the helping hand on `rest`, fingers toward `fingers`, from `shoulder`. */
function helpingArm(shoulder: Vec, { contact, normal, along: reachAlong, gap = .2 }: Rest, fingers: Vec, elbowToward: Vec, lift = 0) {
  const { wrist, aim } = wristForPalm(contact, normal, fingers, gap + lift * .8, reachAlong);
  // A released hand lifts off away from the surface and upward.
  return { arm: reach(shoulder, add(wrist, [0, lift, 0]), elbowToward, lengths.upper, lengths.fore), aim };
}

/** Keeps a hand on the move from tipping toward its thumb or little finger further than about 20 degrees. */
function easeTip({ fingers, palm }: HandAim, elbow: Vec, wrist: Vec): HandAim {
  const tip = Math.asin(dot(unit(sub(wrist, elbow)), cross(unit(fingers), unit(palm))));
  const kept = radians(20) * Math.tanh(tip / radians(20));
  return { fingers: rotate(fingers, palm, kept - tip), palm };
}

// Wrist stretches, three ways, with the right arm out in front, elbow almost straight, the left
// hand helping: (1) palm up, the left palm presses the right fingers down and back, extending the
// wrist about 70 degrees; (2) palm down, the left palm presses the back of the right hand down,
// flexing the wrist about 70 degrees; (3) palm facing in with the thumb up, the hand stays in line
// with the forearm and the left fingers, hooked over the front of the thumb, draw the thumb back
// about 63 degrees from the hand. The left hand lands on the straight hand, moves with it through
// the stretch without sliding, and lifts away to the side while the right hand turns over.
export function wristStretches(p: number): Pose {
  const raise = span(p, .02, .11) * (1 - span(p, .915, .99));
  const [extend, flexion, draw] = [span(p, .155, .21) * (1 - span(p, .3, .35)),
    span(p, .48, .535) * (1 - span(p, .62, .67)), span(p, .795, .835) * (1 - span(p, .86, .885))];
  // Forearm turn: palm up for the first position, down for the second, in for the third.
  const turn = radians(90) * (span(p, .05, .12) * (1 - span(p, .375, .445)) - span(p, .375, .445) * (1 - span(p, .7, .75)));
  const grip = Math.max(span(p, .105, .16) * (1 - span(p, .345, .39)), span(p, .435, .485) * (1 - span(p, .665, .71)),
    span(p, .75, .802) * (1 - span(p, .885, .93)));
  const rightShoulder = shoulderAt(-1);
  // Out in front, just below the shoulder and toward the midline, elbow all but straight.
  const outFront = reach(rightShoulder, add(rightShoulder, [20, -7, 50.6]), [.15, -1, 0], lengths.upper, lengths.fore);
  const right = blendLimb(hangingArm(rightShoulder, -1), outFront, raise);
  const rightAim = wristAim(right[1], right[2], -1, turn, radians(70) * (flexion - extend));
  // The thumb lifts to meet the other hand, which then draws it back.
  const thumb: HandShape = { thumbOut: .8 * span(p, .71, .76) * (1 - span(p, .93, .96)) + .35 * draw };
  const fingers = unit(rightAim.fingers), palm = unit(rightAim.palm);
  // Where the left hand rests on the right hand: the palm on the palm side of the fingers, the palm
  // on the back of the hand, then the fingers on the front of the thumb. It stays there as the hand or thumb moves.
  const thumbside = cross(fingers, palm);
  const thumbLine = add(scale(fingers, Math.cos(thumb.thumbOut!)), scale(thumbside, Math.sin(thumb.thumbOut!)));
  // The left palm faces back toward the body, a little down, the whole time.
  const thumbFront = unit(sub(fingers, scale(thumbside, .25)));
  const onHand = (along: number, out: number, normal: Vec): Rest => ({ contact: add(right[2], add(scale(fingers, along), scale(normal, out))), normal });
  const rest: Rest = p < .41 ? onHand(12.2, 1.9, palm) : p < .73 ? onHand(9, 1.4, scale(palm, -1))
    : { contact: add(thumbTipAt(right[2], rightAim, true, thumb), add(scale(thumbLine, .3), scale(thumbFront, 1.95))), normal: thumbFront, along: 11.2, gap: 1.5 };
  const present = span(p, .05, .12) * (1 - span(p, .92, .985));
  // The helping shoulder comes forward a little as the left hand reaches across.
  const leftShoulder = add(shoulderAt(1), scale([-1.5, 0, 6], present));
  const elbowToward: Vec = [1, -.7, 0];
  const held = straightHelpingArm(leftShoulder, rest, [-1, 0, .8], elbowToward);
  // Released, the left hand waits to the side of the right hand, palm down, clear of its turning circle.
  const waiting = reach(leftShoulder, add(outFront[2], [15, 5, -4]), elbowToward, lengths.upper, lengths.fore);
  const waitingAim: HandAim = { fingers: unit(sub(waiting[2], waiting[1])), palm: [0, -1, 0] };
  const wrist = add(add(scale(waiting[2], 1 - grip), scale(held.arm[2], grip)), scale(rest.normal, 6 * Math.sin(Math.PI * grip)));
  const helping = reach(leftShoulder, wrist, elbowToward, lengths.upper, lengths.fore);
  const left = blendLimb(hangingArm(leftShoulder, 1), helping, present);
  const leftAim = easeTip(slerpAim(wristAim(left[1], left[2], 1, 0, 0), slerpAim(waitingAim, held.aim, grip), present), left[1], left[2]);
  const effort = add(right[1], scale(unit(sub(right[2], right[1])), 12));
  // The left fingers hook round what they hold.
  const curl = span(grip, .45, 1);
  const hook: HandShape = p < .73 ? { knuckles: .25 * grip, fingers: .3 * grip } : { knuckles: .5 * curl, fingers: 1.2 * curl };
  return standingUpper({ arms: [right, left], aims: [rightAim, leftAim], shapes: [thumb, hook], effort, shoulders: [rightShoulder, leftShoulder] });
}

// Cross-body shoulder stretch, right arm then left. The arm rises across the front of the chest,
// almost straight, a little below shoulder height. The other hand holds it just above the elbow
// and draws it toward the chest (horizontal adduction from about 50 to 60 degrees across the
// midline, with the shoulder blade gliding forward a few centimetres), holds, releases and lowers.
function crossBodySide(target: Side, u: number): Pose {
  const helper = -target as Side;
  // The arm rises forward first, then swings across, and returns the same way.
  const lift = span(u, .02, .15) * (1 - span(u, .81, .99));
  // On the way back the helping hand lets go and drops clear before the arm swings out.
  const raise = span(u, .08, .22) * (1 - span(u, .73, .87));
  const grip = span(u, .18, .28) * (1 - span(u, .62, .69));
  const draw = span(u, .28, .38) * (1 - span(u, .55, .63));
  const present = span(u, .06, .26) * (1 - span(u, .65, .83));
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
  const held = helpingArm(helperShoulder, { contact, normal: outward }, [target * .3, .6, -.3], [helper * .3, -1, -.4], 3 * (1 - grip));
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
  // Both shoulder blades rise with the arms: about a third of an overhead reach is theirs.
  const shoulder = add(shoulderAt(target), [0, 3 * raise, 0]);
  // The upper arm stands beside the head, eased back by the other hand.
  const upperDir = unit(slerp([target * .17, 1, -.17], [target * .13, 1, -.32], ease));
  const elbow = along(shoulder, upperDir, lengths.upper);
  // The hand drops behind the neck toward the top of the shoulder blades.
  const toward: Vec = [target, uprightChest[1] + 1, -14];
  const folded = linkedArm(shoulder, upperDir, sub(toward, elbow));
  // Up in front, then overhead with the forearm dropping backward behind the head (not across it).
  const forward = linkedArm(shoulder, [target * .12, .6, 1], [-target * .1, 1.4, .6]);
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
  // The helping hand reaches over the head and cups the point of the bent elbow, which is about 3 cm round: the elbow sits under
  // the knuckles and the fingers curl down behind it.
  const outward = unit([-target * .3, 1, -.15]);
  const contact = add(elbow, scale(outward, 2.3));
  const helperShoulder = add(shoulderAt(helper), [0, 3 * present, 0]);
  const held = straightHelpingArm(helperShoulder, { contact, normal: outward, along: 8.6, gap: .3 }, [target, 0, 0], [helper * .6, 2, 0], 3 * (1 - grip));
  const hanging = hangingArm(helperShoulder, helper);
  const bent = linkedArm(helperShoulder, [helper * .2, .1, 1], [-helper * .3, 1, .4]);
  const help = limbPath([hanging, bent, held.arm], present, [1.7, 1]);
  const helpAim = aimPath([wristAim(...pair(hanging), helper, 0, 0), aim(bent, [-helper, 0, 0]), held.aim], present, [1.7, 1]);
  const arms: [Limb, Limb] = target < 0 ? [arm, help] : [help, arm];
  const aims: [HandAim, HandAim] = target < 0 ? [armAim, helpAim] : [helpAim, armAim];
  const shoulders: [Vec, Vec] = target < 0 ? [shoulder, helperShoulder] : [helperShoulder, shoulder];
  // Felt along the back of the upper arm.
  const effort = add(along(shoulder, upperDir, 15), [0, 0, -4]);
  const cup: HandShape = { knuckles: .85 * grip, fingers: .8 * grip };
  return standingUpper({ arms, aims, shapes: target < 0 ? [undefined, cup] : [cup, undefined], shoulders, effort });
}

const pair = (limb: Limb): [Vec, Vec] => [limb[1], limb[2]];

export function overheadTricepsStretch(p: number): Pose {
  return p < .5 ? tricepsSide(-1, p * 2) : tricepsSide(1, p * 2 - 1);
}
