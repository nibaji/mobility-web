// Mat moves kneeling on the mat, knees forward (+z). halves[0] (-x) is the figure's right.
import { add, along, lengths, mix, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { span } from './common.ts';
import { across, armTo, arcSpine, bothSides, cross, dot, handOn, keyframes, limbSurface, radians, rotate, turn } from './mat-lib.ts';

// The knee joints are 5.35 cm above the mat and the shins rise slightly to the ankles, so the tops of
// the feet lie on it. The shins turn in a little, so the big toes nearly touch and the heels lie
// under the seat bones: that is what the hips sit on.
export const knee = { height: 5.35, halfWidth: 8 };
const ankleHalfWidth = 5.1;
const shinRise = .04;

export function kneelingKnee(side: Side, halfWidth = knee.halfWidth): Vec { return [halfWidth * side, knee.height, 0]; }

/** The hip joint over a planted knee, `dx` and `dz` from it, at the height that keeps the thigh's length. */
export function hipOverKnee(side: Side, dx: number, dz: number, halfWidth?: number): Vec {
  const base = kneelingKnee(side, halfWidth);
  return [base[0] + dx, base[1] + Math.sqrt(lengths.thigh ** 2 - dx * dx - dz * dz), dz];
}

/** A leg kneeling on the mat with the hip joint at `hip` and the ankle `ankle` cm from the midline. */
export function kneelingLeg(side: Side, hip: Vec, halfWidth = knee.halfWidth, ankle = ankleHalfWidth): Limb {
  const joint = kneelingKnee(side, halfWidth);
  const inward = (halfWidth - ankle) / lengths.shin;
  const shin: Vec = [-side * inward, shinRise, -Math.sqrt(1 - inward ** 2 - shinRise ** 2)];
  return [hip, joint, along(joint, shin, lengths.shin)];
}

const hipHalfWidth = 10;
/** The bend (degrees) of a knee whose thigh and calf are pressed together by the hips sitting on the heels. */
const foldedKnee = 154.6;

/** Both hip joints of a figure sitting on its heels, the pelvis `shift` cm to the side; the tighter knee is bent `fold` degrees. */
export function sitOnHeels(halfWidth = knee.halfWidth, shift = 0, ankle?: number, fold = foldedKnee): [Vec, Vec] {
  const at = (dz: number) => ([-1, 1] as const).map((side) => hipOverKnee(side, hipHalfWidth * side + shift - halfWidth * side, dz, halfWidth)) as [Vec, Vec];
  const bend = (hips: [Vec, Vec]) => Math.max(...hips.map((hip, i) => {
    const [, joint, foot] = kneelingLeg(i ? 1 : -1, hip, halfWidth, ankle);
    return 180 - Math.acos(dot(unit(sub(hip, joint)), unit(sub(foot, joint)))) * 180 / Math.PI;
  }));
  let [low, high] = [20, 40];
  if (halfWidth > 2 * hipHalfWidth) high = Math.sqrt(lengths.thigh ** 2 - (halfWidth - hipHalfWidth) ** 2) - .01;
  for (let k = 0; k < 30; k++) {
    const middle = (low + high) / 2;
    if (bend(at(-middle)) < fold) low = middle; else high = middle;
  }
  return at(-low);
}

/**
 * Feet lying on their tops behind kneeling legs, pointed back. `straighten` (0..1) turns them from
 * the line of the shin toward straight back; `roll` (radians) tips them onto their inner edges.
 */
function kneelingFeet(pose: Pose, legs: readonly Limb[], straighten = 0, roll = 0) {
  const aims = legs.map((leg, i) => {
    const shin = unit(sub(leg[2], leg[1]));
    const axis = unit(mix(shin, [0, shin[1], -1], straighten));
    const front = rotate(unit(across([0, -1, 0], axis)), axis, (i ? -1 : 1) * roll);
    const point = radians(46);
    return { foot: add(scale(axis, Math.cos(point)), scale(front, Math.sin(point))), sole: add(scale(axis, Math.sin(point)), scale(front, -Math.cos(point))) };
  });
  pose.feet = ['free', 'free'];
  pose.footAims = [aims[0].foot, aims[1].foot];
  pose.soleAims = [aims[0].sole, aims[1].sole];
  return pose;
}

/** How far the shoulder joints ride up when the arms reach overhead along the mat (cm). */
const overheadShrug = 5;

export interface KneelingHalf { arm: Limb; hand: HandMode; aim?: HandAim }

export function kneelingPose(spine: Vec[], hips: [Vec, Vec], head: Vec, face: Vec, make: (side: Side, shoulder: Vec, right: Vec) => KneelingHalf,
  effort: Vec, { feet = ['kneel', 'kneel'], knees, shrug }: { feet?: [FootMode, FootMode]; knees?: [Limb, Limb]; shrug?: (side: Side) => number } = {}): Pose {
  const chest = spine.at(-1)!;
  const top = unit(sub(chest, spine.at(-2)!));
  // The shoulder line is perpendicular to the upper spine and the face. Reaching overhead, the
  // shoulder blade turns up and carries the shoulder joint `shrug` cm toward the ear.
  const across = unit(cross(top, face));
  const hands: HandMode[] = [], aims: (HandAim | undefined)[] = [];
  const halves = ([-1, 1] as const).map((side) => {
    const shoulder = add(chest, add(scale(across, 13 * side), scale(top, -1.5 + (shrug?.(side) ?? 0))));
    const half = make(side, shoulder, across);
    hands.push(half.hand); aims.push(half.aim);
    const leg = knees ? knees[side < 0 ? 0 : 1] : kneelingLeg(side, hips[side < 0 ? 0 : 1]);
    return { arm: half.arm, leg, foot: add(leg[2], [0, -6, -12]) };
  });
  return {
    halves: [halves[0], halves[1]], spine, crown: along(chest, head, 21), face: unit(face),
    contacts: [kneelingKnee(-1), kneelingKnee(1)].map((k): Vec => [k[0], 0, k[2]]), effort,
    floor: true, hands: [hands[0], hands[1]], feet, handAims: [aims[0], aims[1]], footAims: [[0, 0, 1], [0, 0, 1]],
  };
}

// 8. Kneeling side bend. Sitting back on the calves, the hips shift 7 cm to one side, the opposite
// arm sweeps up overhead and the trunk bends sideways over the hips (33 degrees, spread along the
// spine), then returns, the arm lowers and the hips come back to the middle. The figure's left
// side is stretched first (hips to its right, left arm up), then the right side. The knees are 24 cm
// apart, wide enough to keep the leaning body's weight over them.
const sideBend = radians(33);
const bendKnee = 12;

export function kneelingSideBend(p: number): Pose {
  const { first, local } = bothSides(p);
  // `toward` is the x direction of the hip shift and of the lean: -x is the figure's right.
  const toward: Side = first ? -1 : 1;
  const [shift] = keyframes(local, [[0, [0]], [.01, [0]], [.1, [1]], [.86, [1]], [.99, [0]], [1, [0]]]);
  const [raise] = keyframes(local, [[0, [0]], [.07, [0]], [.39, [1]], [.65, [1]], [.97, [0]], [1, [0]]]);
  const [bend] = keyframes(local, [[0, [0]], [.375, [0]], [.49, [1]], [.55, [1]], [.67, [0]], [1, [0]]]);
  const dx = 7 * shift * toward;
  const hips = sitOnHeels(bendKnee, dx);
  const hip = mix(hips[0], hips[1], .5);
  // The spine bends toward the shift side; the pelvis stays level on the calves.
  const spine = arcSpine(hip, [0, 1, 0], [toward, 0, 0], sideBend * bend);
  const top = unit(sub(spine[8], spine[7]));
  const head = unit(add(top, [toward * .1 * bend, 0, .1]));
  const legs = new Map<Side, Limb>([[-1, kneelingLeg(-1, hips[0], bendKnee)], [1, kneelingLeg(1, hips[1], bendKnee)]]);
  const pose = kneelingPose(spine, hips, head, [0, 0, 1], (side, shoulder) => {
    const thigh = legs.get(side)!;
    // Hands rest palm down on the upper thighs, elbows soft.
    const rest = handOn(shoulder, limbSurface(thigh[0], thigh[1], 'thigh', .36, [0, 1, 0], 1.8), [0, -1, 0], [side, -.3, -.6], [0, 0, 1], .6);
    if (side === toward || raise === 0) return { arm: rest.arm, hand: 'wrap', aim: rest.aim };
    // The other arm sweeps out to the side and up, ending overhead in line with the bend and a little beyond it.
    const overhead = rotate(top, [0, 0, 1], -toward * radians(22));
    const start = unit(sub(rest.arm[2], shoulder));
    // Two arcs, start to out-to-the-side to overhead, timed by their angles so the hand moves evenly.
    const out: Vec = unit([side, -.2, .15]);
    const [first, second] = [Math.acos(dot(start, out)), Math.acos(dot(out, unit(overhead)))];
    const split = first / (first + second);
    const sweep = raise < split ? turn(start, out, raise / split) : turn(out, overhead, (raise - split) / (1 - split));
    const distance = mix([Math.hypot(...sub(rest.arm[2], shoulder)), 0, 0], [54, 0, 0], span(raise, 0, .45))[0];
    // The elbow turns from pointing back (hand on the thigh) to pointing out and up (arm overhead).
    const arm = reach(shoulder, along(shoulder, sweep, distance), turn([side, -.3, -.6], [side, .3, -.2], raise), lengths.upper, lengths.fore);
    const fore = unit(sub(arm[2], arm[1]));
    // The palm turns from the thigh to face the head; the fingers follow the forearm.
    // Raised out to the side the palm faces down; it turns forward and then in (the arm rolls out)
    // over the whole sweep, so it faces the head overhead.
    const down = unit(cross(fore, [0, 0, side]));
    const rolled = rotate(down, fore, side * Math.PI * raise);
    const palm = turn(rest.aim.palm, rolled, Math.min(1, raise * 4));
    return { arm, hand: 'wrap', aim: { fingers: turn(rest.aim.fingers, fore, Math.min(1, raise * 4.5)), palm } };
  }, hip, { knees: [legs.get(-1)!, legs.get(1)!], shrug: (side) => side === toward ? 0 : 5 * span(raise, .35, .9) });
  pose.contacts = ([-1, 1] as const).map((side): Vec => [bendKnee * side, 0, 0]);
  return kneelingFeet(pose, [legs.get(-1)!, legs.get(1)!], 1);
}

// 9. Reclined hero pose. Sitting on the heels, knees together and shins on the mat, the figure
// leans back. The seat stays on the heels while the pelvis rolls back over them, and the back arches
// for the rest. The hands leave the thighs and reach back to the mat behind the feet, landing just
// before the end of the lean; the trunk then settles onto the planted hands, holds, and comes back
// up the same way. The hands stay a little in front of the shoulders, within their backward reach.
// `lean` runs from 0 to 1. The pelvis can roll back no further with the knees fully folded: the
// front of the thigh, which crosses both joints, is then at full length.
const recline = { touch: .97, pelvis: 39, arch: 28 };
const behind = (side: Side): Vec => [side * 18, 2, -66];

export function recliningHero(p: number): Pose {
  const [lean, reachBack] = keyframes(p, [
    [0, [0, 0]], [.06, [0, 0]], [.36, [recline.touch, 1]], [.46, [1, 1]], [.62, [1, 1]],
    [.72, [recline.touch, 1]], [.96, [0, 0]], [1, [0, 0]],
  ]);
  const hips = sitOnHeels();
  const hip = mix(hips[0], hips[1], .5);
  const from = rotate([0, 1, 0], [1, 0, 0], -radians(recline.pelvis) * lean);
  const spine = arcSpine(hip, from, [0, 0, -1], radians(recline.arch) * lean);
  const top = unit(sub(spine[8], spine[7]));
  // The head stays nearer upright, the gaze toward the knees and the ceiling.
  const head = unit(add(top, [0, .9 * Math.sin(radians(recline.pelvis + recline.arch) * lean), .35]));
  const face = unit(cross([1, 0, 0], head));
  const legs = new Map<Side, Limb>([[-1, kneelingLeg(-1, hips[0])], [1, kneelingLeg(1, hips[1])]]);
  const pose = kneelingPose(spine, hips, head, face, (side, shoulder) => {
    const thigh = legs.get(side)!;
    const rest = handOn(shoulder, limbSurface(thigh[0], thigh[1], 'thigh', .36, [0, 1, 0], 1.8), [0, -1, 0], [side, -.3, -.6], [0, 0, 1], .6);
    if (reachBack === 0) return { arm: rest.arm, hand: 'wrap', aim: rest.aim };
    const planted: HandAim = { fingers: [0, 0, 1], palm: [0, -1, 0] };
    // The hand travels back in an arc beside the hip, rising clear of the thigh and the heel.
    const start = rest.arm[2];
    const r = reachBack;
    const level = Math.min(1, r / .95); // The hand is flat as it lands.
    const via = add(mix(start, behind(side), .5), [side * 10, 14, 0]);
    const wrist = add(add(add(scale(start, (1 - r) ** 2), scale(via, 2 * r * (1 - r))), scale(behind(side), r * r)),
      [side * 6 * Math.sin(Math.PI * r), 8 * Math.sin(Math.PI * r), 0]);
    const arm = armTo(shoulder, wrist, turn([side, -.3, -.6], [side, -.2, -.8], r));
    return { arm, hand: r > .999 ? 'floor' : 'wrap',
      aim: { fingers: turn(rest.aim.fingers, planted.fingers, level), palm: turn(rest.aim.palm, planted.palm, level) } };
  }, hip);
  return kneelingFeet(pose, [legs.get(-1)!, legs.get(1)!]);
}

// 10. Child's pose to cobra flow. From sitting back on the calves with the back rounded, the arms
// stretched forward and the hands on the mat, the hips swing forward over the planted knees while
// the chest glides forward and low, then the thighs lower to the mat and the chest lifts into a
// gentle cobra (50 degrees of extension spread along the spine, elbows bent and close to the body,
// gaze forward). The hips then push back to the start. The knees, shins and hands stay planted.
export const flowHands = (side: Side): Vec => [side * 15, 2, 65];
// Keyframes over the flow (0 = child's pose, 1 = cobra): thigh angle from the -z axis about the knee,
// the spine's starting elevation above the horizontal and its bend (positive curves up).
const [, seatHeight, seatDepth] = sitOnHeels()[0];
const seatedThigh = Math.atan2(seatHeight - knee.height, -seatDepth) * 180 / Math.PI;
const flowFrames = [
  [0, [seatedThigh, 22, -50, -24]],
  [.45, [100, -20, 8, -16]],
  [1, [170, 12, 50, 60]],
] as const;

function flowState(u: number) {
  // Linear between keys in `u`, rounded off within `ease` of the middle one; the timing eases u itself.
  const [[, a], [middle, b], [, c]] = flowFrames;
  const ease = .2;
  const corner = Math.min(1, Math.max(0, (u - middle + ease) / (2 * ease))) ** 2 * ease + Math.max(0, u - middle - ease);
  return a.map((value, i) => {
    const [first, second] = [(b[i] - value) / middle, (c[i] - b[i]) / (1 - middle)];
    return value + first * u + (second - first) * corner;
  });
}

export function childToCobra(p: number): Pose {
  const u = keyframes(p, [[0, [0]], [.06, [0]], [.44, [1]], [.58, [1]], [.89, [0]], [1, [0]]])[0];
  const [thigh, start, bend, headPitch] = flowState(u);
  const hips: [Vec, Vec] = ([-1, 1] as const).map((side): Vec => {
    const k = kneelingKnee(side);
    const a = radians(thigh);
    return [k[0] + 2 * side, k[1] + Math.sqrt(lengths.thigh ** 2 - 4) * Math.sin(a), -Math.sqrt(lengths.thigh ** 2 - 4) * Math.cos(a)];
  }) as [Vec, Vec];
  const hip = mix(hips[0], hips[1], .5);
  const from: Vec = [0, Math.sin(radians(start)), Math.cos(radians(start))];
  const spine = arcSpine(hip, from, [0, 1, 0], radians(bend));
  const head: Vec = [0, Math.sin(radians(headPitch)), Math.cos(radians(headPitch))];
  const face = unit(cross([1, 0, 0], head));
  const pose = kneelingPose(spine, hips, head, face, (side, shoulder) => {
    const arm = reach(shoulder, flowHands(side), turn([side, .35, 0], [side * .3, -.55, -.75], Math.min(1, 3.5 * u)), lengths.upper, lengths.fore);
    return { arm, hand: 'floor', aim: { fingers: [side * .08, 0, 1], palm: [0, -1, 0] } };
  }, hip, { shrug: () => overheadShrug * (1 - span(u, .3, .8)) });
  return kneelingFeet(pose, pose.halves.map(({ leg }) => leg as Limb));
}

// 11. Wide-knee hip rocks. From a child's pose with the knees 60 cm apart, the shins angled in and
// the arms forward, the hips glide forward over and past the line of the knees and back toward the
// heels, twice a loop. The back rounds a little at the heels, as in any child's pose, and is one
// straight line from halfway forward, so the hip joints do the moving. The knees, shins and hands
// stay planted.
const wideKnee = 30;
const wideHip = 10;
const wideAnkle = 8.6;
const wideReach = Math.sqrt(lengths.thigh ** 2 - (wideKnee - wideHip) ** 2);
export const wideHands = (side: Side): Vec => [side * 16, 2, 70.5];

const [, wideSeatHeight, wideSeatDepth] = sitOnHeels(wideKnee, 0, wideAnkle, 153.8)[0];
const wideSeat = Math.atan2(wideSeatHeight - knee.height, -wideSeatDepth) * 180 / Math.PI;

export function wideKneeRocks(p: number): Pose {
  const u = (1 - Math.cos(4 * Math.PI * p)) / 2; // 0 near the heels, 1 forward of the knees.
  const thigh = radians(wideSeat + (130 - wideSeat) * u); // Seen from the side, from pointing straight back about the knee.
  const legs = ([-1, 1] as const).map((side): Limb => {
    const hip: Vec = [wideHip * side, knee.height + wideReach * Math.sin(thigh), -wideReach * Math.cos(thigh)];
    return kneelingLeg(side, hip, wideKnee, wideAnkle);
  }) as [Limb, Limb];
  const hips: [Vec, Vec] = [legs[0][0], legs[1][0]];
  // The pelvis tucks and the back rounds as the hips near the heels.
  const round = 1 - span(u, 0, .5);
  const pitch = radians(-5 + 24 * u * u + 23 * round);
  const curl = radians(39 * round);
  const spine = arcSpine(mix(hips[0], hips[1], .5), [0, Math.sin(pitch), Math.cos(pitch)], [0, 1, 0], -curl);
  const headPitch = pitch - curl * .9 + radians(4);
  const head: Vec = [0, Math.sin(headPitch), Math.cos(headPitch)];
  const pose = kneelingPose(spine, hips, head, unit(cross([1, 0, 0], head)), (side, shoulder) => {
    const arm = reach(shoulder, wideHands(side), turn([side, -.2, 0], [side * .5, 0, -1], u), lengths.upper, lengths.fore);
    return { arm, hand: 'floor', aim: { fingers: [side * .08, 0, 1], palm: [0, -1, 0] } };
  }, mix(hips[0], hips[1], .5), { knees: legs, shrug: () => overheadShrug });
  pose.contacts = [...legs.map((leg): Vec => [leg[1][0], 0, leg[1][2]]), ...([-1, 1] as const).map((side): Vec => [wideHands(side)[0], 0, wideHands(side)[2]])];
  // The tops of the feet lie on the mat. As the hips come forward the thighs lean in from the wide
  // knees, and the feet roll a little onto their inner edges with them, which spares the knees a twist.
  return kneelingFeet(pose, legs, .3, radians(14) * u);
}
