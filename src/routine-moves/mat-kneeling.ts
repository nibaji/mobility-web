// Mat moves kneeling on the mat, knees forward (+z). halves[0] (-x) is the figure's right.
import { add, along, lengths, mix, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { bothSides, cross, dot, floorHand, handOn, keyframes, limbSurface, radians, rotate, turn } from './mat-lib.ts';

// As in the catalogue's hands-and-knees drills (src/exercises/quadruped.ts): the knee joints are
// 5 cm above the mat and the shins rise slightly to the ankles, so the tops of the feet lie on it.
export const knee = { height: 5, halfWidth: 8 };
export const shinDirection: Vec = unit([0, .08, -1]);

export function kneelingKnee(side: Side): Vec { return [knee.halfWidth * side, knee.height, 0]; }
export function kneelingAnkle(side: Side): Vec { return along(kneelingKnee(side), shinDirection, lengths.shin); }

/** The hip joint over a planted knee, `dx` and `dz` from it, at the height that keeps the thigh's length. */
export function hipOverKnee(side: Side, dx: number, dz: number): Vec {
  const base = kneelingKnee(side);
  return [base[0] + dx, base[1] + Math.sqrt(lengths.thigh ** 2 - dx * dx - dz * dz), dz];
}

/** A leg kneeling on the mat with the hip joint at `hip`. */
export function kneelingLeg(side: Side, hip: Vec): Limb {
  return [hip, kneelingKnee(side), kneelingAnkle(side)];
}

export interface KneelingHalf { arm: Limb; hand: HandMode; aim?: HandAim }

/** Equal chords along a circular arc of total `lengths.trunk`, from `start` in direction `from`, curving toward `toward` through `bend` radians. */
export function arcSpine(start: Vec, from: Vec, toward: Vec, bend: number, segments = 8): Vec[] {
  const axis = unit(cross(from, toward));
  const chord = lengths.trunk / segments;
  const points: Vec[] = [start];
  for (let k = 0; k < segments; k++) {
    const direction = Math.abs(bend) < 1e-9 ? unit(from) : rotate(unit(from), axis, bend * (k + .5) / segments);
    points.push(along(points[k], direction, chord));
  }
  return points;
}

export function kneelingPose(spine: Vec[], hips: [Vec, Vec], head: Vec, face: Vec, make: (side: Side, shoulder: Vec, right: Vec) => KneelingHalf,
  effort: Vec, feet: [FootMode, FootMode] = ['kneel', 'kneel'], knees?: [Limb, Limb]): Pose {
  const chest = spine.at(-1)!;
  const top = unit(sub(chest, spine.at(-2)!));
  // The shoulder line is perpendicular to the upper spine and the face.
  const across = unit(cross(top, face));
  const hands: HandMode[] = [], aims: (HandAim | undefined)[] = [];
  const halves = ([-1, 1] as const).map((side) => {
    const shoulder = add(chest, add(scale(across, 13 * side), scale(top, -1.5)));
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

// 8. Kneeling side bend. Sitting back on the calves, the hips shift 8 cm to one side, the opposite
// arm sweeps up overhead and the trunk bends sideways over the hips (30 degrees, spread along the
// spine), then returns, the arm lowers and the hips come back to the middle. The figure's left
// side is stretched first (hips to its right, left arm up), then the right side.
const sideBend = radians(30);

export function kneelingSideBend(p: number): Pose {
  const { first, local } = bothSides(p);
  // `toward` is the x direction of the hip shift and of the lean: -x is the figure's right.
  const toward: Side = first ? -1 : 1;
  const [shift, raise, bend] = keyframes(local, [
    [0, [0, 0, 0]], [.02, [0, 0, 0]], [.09, [1, 0, 0]], [.38, [1, 1, 0]], [.49, [1, 1, 1]], [.56, [1, 1, 1]],
    [.64, [1, 1, 0]], [.94, [1, 0, 0]], [.995, [0, 0, 0]], [1, [0, 0, 0]],
  ]);
  const dx = 8 * shift * toward;
  const hips: [Vec, Vec] = [hipOverKnee(-1, dx - 2, -36), hipOverKnee(1, dx + 2, -36)];
  const hip = mix(hips[0], hips[1], .5);
  // The spine bends toward the shift side; the pelvis stays level on the calves.
  const spine = arcSpine(hip, [0, 1, 0], [toward, 0, 0], sideBend * bend);
  const top = unit(sub(spine[8], spine[7]));
  const head = unit(add(top, [toward * .1 * bend, 0, .1]));
  const legs = new Map<Side, Limb>([[-1, kneelingLeg(-1, hips[0])], [1, kneelingLeg(1, hips[1])]]);
  return kneelingPose(spine, hips, head, [0, 0, 1], (side, shoulder) => {
    const thigh = legs.get(side)!;
    // Hands rest palm down on the thighs, a little above the knees.
    const rest = handOn(shoulder, limbSurface(thigh[0], thigh[1], 'thigh', .62, [0, 1, 0], .6), [0, -1, 0], [side, -.3, -.6], [0, 0, 1], .6);
    if (side === toward || raise === 0) return { arm: rest.arm, hand: 'wrap', aim: rest.aim };
    // The other arm sweeps out to the side and up, ending overhead in line with the bend and a little beyond it.
    const overhead = rotate(top, [0, 0, 1], -toward * radians(22));
    const start = unit(sub(rest.arm[2], shoulder));
    // Two arcs, start to out-to-the-side to overhead, timed by their angles so the hand moves evenly.
    const out: Vec = unit([side, -.2, .15]);
    const [first, second] = [Math.acos(dot(start, out)), Math.acos(dot(out, unit(overhead)))];
    const split = first / (first + second);
    const sweep = raise < split ? turn(start, out, raise / split) : turn(out, overhead, (raise - split) / (1 - split));
    const distance = mix([Math.hypot(...sub(rest.arm[2], shoulder)), 0, 0], [54, 0, 0], Math.min(1, raise * 2))[0];
    // The elbow turns from pointing back (hand on the thigh) to pointing out and up (arm overhead).
    const arm = reach(shoulder, along(shoulder, sweep, distance), turn([side, -.3, -.6], [side, .3, -.2], raise), lengths.upper, lengths.fore);
    const fore = unit(sub(arm[2], arm[1]));
    // The palm turns from the thigh to face the head; the fingers follow the forearm.
    // Raised out to the side the palm faces down; it turns forward and then in (the arm rolls out)
    // over the whole sweep, so it faces the head overhead.
    const down = unit(cross(fore, [0, 0, side]));
    const rolled = rotate(down, fore, side * Math.PI * raise);
    const palm = turn(rest.aim.palm, rolled, Math.min(1, raise * 4));
    return { arm, hand: 'wrap', aim: { fingers: turn(rest.aim.fingers, fore, Math.min(1, raise * 3)), palm } };
  }, hip);
}

// 9. Reclined hero pose. Sitting back on the calves, knees together and shins on the mat, the
// figure leans back from the hips. Its hands leave the thighs and reach back to the mat behind the
// feet, landing when the trunk is 59 degrees back; the trunk then settles to 65 degrees onto the
// planted hands, holds, and comes back up the same way. The hips stay on the heels.
const recline = { touch: 59, end: 65 };
const behind = (side: Side): Vec => [side * 18, 2, -86];

export function recliningHero(p: number): Pose {
  const [lean, reachBack] = keyframes(p, [
    [0, [0, 0]], [.06, [0, 0]], [.36, [recline.touch, 1]], [.46, [recline.end, 1]], [.62, [recline.end, 1]],
    [.72, [recline.touch, 1]], [.96, [0, 0]], [1, [0, 0]],
  ]);
  const hips: [Vec, Vec] = [hipOverKnee(-1, -2, -36), hipOverKnee(1, 2, -36)];
  const hip = mix(hips[0], hips[1], .5);
  const from = rotate([0, 1, 0], [1, 0, 0], -radians(lean));
  // A little extension spread through the spine as it leans back.
  const spine = arcSpine(hip, rotate(from, [1, 0, 0], radians(5) * lean / recline.end), [0, 0, -1], radians(10) * lean / recline.end);
  const top = unit(sub(spine[8], spine[7]));
  // The head stays nearer upright, the gaze toward the knees and the ceiling.
  const head = unit(add(top, [0, .9 * Math.sin(radians(lean)), .35]));
  const face = unit(cross([1, 0, 0], head));
  const legs = new Map<Side, Limb>([[-1, kneelingLeg(-1, hips[0])], [1, kneelingLeg(1, hips[1])]]);
  return kneelingPose(spine, hips, head, face, (side, shoulder) => {
    const thigh = legs.get(side)!;
    const rest = handOn(shoulder, limbSurface(thigh[0], thigh[1], 'thigh', .62, [0, 1, 0], .6), [0, -1, 0], [side, -.3, -.6], [0, 0, 1], .6);
    if (reachBack === 0) return { arm: rest.arm, hand: 'wrap', aim: rest.aim };
    const planted = floorHand(shoulder, behind(side), [side * .5, -.2, -1], [0, 0, 1]);
    // The hand travels back in an arc beside the hip, rising clear of the thigh and the heel.
    const start = rest.arm[2];
    const r = reachBack;
    const via = add(mix(start, behind(side), .5), [side * 10, 14, 0]);
    const wrist = add(add(add(scale(start, (1 - r) ** 2), scale(via, 2 * r * (1 - r))), scale(planted.arm[2], r * r)),
      [side * 6 * Math.sin(Math.PI * r) ** .5, 8 * Math.sin(Math.PI * r) ** .5, 0]);
    const arm = reach(shoulder, wrist, turn([side, -.3, -.6], [side * .5, -.2, -1], r), lengths.upper, lengths.fore);
    return { arm, hand: r > .999 ? 'floor' : 'wrap',
      aim: { fingers: turn(rest.aim.fingers, planted.aim.fingers, r), palm: turn(rest.aim.palm, planted.aim.palm, r) } };
  }, hip);
}

// 10. Child's pose to cobra flow. From sitting back on the calves with the arms stretched forward
// and the hands on the mat, the hips swing forward over the planted knees while the chest glides
// forward and low, then the hips lower toward the mat and the chest lifts into a gentle cobra
// (spine extension spread along the spine, elbows bent and close to the body, gaze forward). The
// hips then push back to the start. The knees, shins and hands stay planted throughout.
export const flowHands = (side: Side): Vec => [side * 15, 2, 63];
// Keyframes over the flow (0 = child's pose, 1 = cobra): thigh angle from the -z axis about the knee,
// the spine's starting elevation above the horizontal and its bend (positive curves up).
const flowFrames = [
  [0, [30, -4, -22, -6]],
  [.45, [100, 0, -12, -30]],
  [1, [162, 6, 86, 72]],
] as const;

function flowState(u: number) {
  // Linear between keys in `u`; the timing eases u itself.
  const k = u <= .45 ? 0 : 1;
  const [t0, a] = flowFrames[k], [t1, b] = flowFrames[k + 1];
  const w = (u - t0) / (t1 - t0);
  return a.map((value, i) => value + (b[i] - value) * w);
}

export function childToCobra(p: number): Pose {
  const u = keyframes(p, [[0, [0]], [.06, [0]], [.44, [1]], [.58, [1]], [.95, [0]], [1, [0]]])[0];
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
  return kneelingPose(spine, hips, head, face, (side, shoulder) => {
    const arm = reach(shoulder, flowHands(side), turn([side * .4, 1, .2], [side * .25, -.2, -1], u), lengths.upper, lengths.fore);
    return { arm, hand: 'floor', aim: { fingers: [side * .08, 0, 1], palm: [0, -1, 0] } };
  }, hip);
}

// 11. Wide-knee hip rocks. From a child's pose with the knees 60 cm apart, the shins angled in and
// the arms forward, the hips glide forward over and past the line of the knees and back toward the
// heels, twice a loop. The spine stays one straight line, so the hip joints do the moving. The
// knees, shins and hands stay planted.
const wideKnee = 30;
const wideHip = 10;
const wideShin: Vec = unit([-.42, .08, -.9]);
const wideReach = Math.sqrt(lengths.thigh ** 2 - (wideKnee - wideHip) ** 2);
export const wideHands = (side: Side): Vec => [side * 16, 2, 68];

export function wideKneeRocks(p: number): Pose {
  const u = (1 - Math.cos(4 * Math.PI * p)) / 2; // 0 near the heels, 1 forward of the knees.
  const thigh = radians(33 + 105 * u); // Seen from the side, from pointing straight back about the knee.
  const legs = ([-1, 1] as const).map((side): Limb => {
    const joint: Vec = [wideKnee * side, knee.height, 0];
    const hip: Vec = [wideHip * side, knee.height + wideReach * Math.sin(thigh), -wideReach * Math.cos(thigh)];
    return [hip, joint, along(joint, [wideShin[0] * side, wideShin[1], wideShin[2]], lengths.shin)];
  }) as [Limb, Limb];
  const hips: [Vec, Vec] = [legs[0][0], legs[1][0]];
  const pitch = radians(-5 + 29 * u);
  const spine = arcSpine(mix(hips[0], hips[1], .5), [0, Math.sin(pitch), Math.cos(pitch)], [0, 1, 0], 0);
  const headPitch = pitch + radians(4);
  const head: Vec = [0, Math.sin(headPitch), Math.cos(headPitch)];
  const pose = kneelingPose(spine, hips, head, unit(cross([1, 0, 0], head)), (side, shoulder) => {
    const arm = reach(shoulder, wideHands(side), turn([side * .6, .8, -.2], [side * .5, 0, -1], u), lengths.upper, lengths.fore);
    return { arm, hand: 'floor', aim: { fingers: [side * .08, 0, 1], palm: [0, -1, 0] } };
  }, mix(hips[0], hips[1], .5), ['kneel', 'kneel'], legs);
  pose.contacts = [...legs.map((leg): Vec => [leg[1][0], 0, leg[1][2]]), ...([-1, 1] as const).map((side): Vec => [wideHands(side)[0], 0, wideHands(side)[2]])];
  pose.footAims = [[wideShin[0], 0, -wideShin[2]], [-wideShin[0], 0, -wideShin[2]]];
  return pose;
}
