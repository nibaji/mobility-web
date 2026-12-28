import { aimHand, isRight, mixWrist, readHand } from './hand-aim.ts';
import { fingertipAt } from '../three/hand.ts';
import { add, along, armReach, bilateral, body, distance, down, forward, lengths, linked, mix, reach, scale, sides, smooth, sub, unit } from './rig.ts';
import type { Half, HandAim, HandShape, Limb, Pose, Side, Vec } from './rig.ts';

// Hands and knees: the wrists sit on the mat below the shoulders with the elbows
// almost straight (about 4 degrees of bend), so the shoulders sit above the hips.
const wristHeight = 2;
const kneeHeight = 5;
const pelvisHeight = kneeHeight + lengths.thigh;
const shoulderHeight = wristHeight + Math.sqrt(lengths.upper ** 2 + lengths.fore ** 2
  + 2 * lengths.upper * lengths.fore * Math.cos(4 * Math.PI / 180));
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const neutralChestDepth = -25 + Math.sqrt(lengths.trunk ** 2 - (shoulderHeight - pelvisHeight) ** 2);
const shinDirection: Vec = [0, .08, -1];
// The top of the foot rests on the mat with the ankle pointed 43 degrees past a right angle.
const instepAngle = 47 * Math.PI / 180;
const shin = unit(shinDirection);
const instep: Vec = [0, shin[2], -shin[1]];
const restingToes = add(scale(shin, Math.cos(instepAngle)), scale(instep, Math.sin(instepAngle)));
const restingSole = add(scale(shin, Math.sin(instepAngle)), scale(instep, -Math.cos(instepAngle)));
const sagittal = (angle: number): Vec => [0, -Math.cos(angle), -Math.sin(angle)];

// The reaching hand first rises straight off the mat by bending the elbow, then
// swings forward about the shoulder until the arm is long and nearly straight.
// The blade turns up and slides toward the ear with the arm.
function reachForward(resting: Vec, wrist: Vec, extension: number, trunk: Vec) {
  const lift = add(wrist, [0, 4 * smooth(clamp01(extension / .15)), 0]);
  const stage = smooth(clamp01((extension - .1) / .9));
  const shoulder = along(resting, trunk, 3 * stage);
  const start = [lift[1] - shoulder[1], lift[2] - shoulder[2]];
  const from = Math.atan2(start[1], -start[0]);
  const to = Math.PI / 2 - .06;
  const radius = Math.hypot(start[0], start[1]) * (1 - stage) + armReach * .999 * stage;
  const angle = from + (to - from) * stage;
  const target = add(shoulder, [0, -radius * Math.cos(angle), radius * Math.sin(angle)]);
  return reach(shoulder, target, [0, -Math.sin(angle), -Math.cos(angle)], lengths.upper, lengths.fore);
}

// The reaching knee first rises straight up as the pelvis shifts over the other
// knee, so it never slides on the mat. Then the hip extends and the knee straightens.
function reachBack(hip: Vec, extension: number): Half['leg'] {
  const stage = smooth(clamp01((extension - .1) / .9));
  const hipAngle = 1.53 * stage;
  const hike = 2 * smooth(clamp01(extension / .12)) * (1 - smooth(clamp01((hipAngle - .2) / .4)));
  const shinStart = Math.PI / 2 + Math.atan(shinDirection[1] / -shinDirection[2]);
  // The knee keeps its bend while the thigh starts to move, then straightens.
  const straighten = smooth(clamp01((stage - .3) / .7));
  const shinAngle = hipAngle + shinStart * (1 - straighten) + .1 * straighten;
  const raised = add(hip, [0, hike, 0]);
  return linked(raised, sagittal(hipAngle), sagittal(shinAngle), lengths.thigh, lengths.shin);
}

// Scapular push-up: the chest rises between fixed arms as the shoulder blades spread, sinks a
// little below the start as they draw together, then settles.
function bladeTravel(p: number) {
  if (p < .5) return smooth(p / .5);
  if (p < .88) return 1 - 1.43 * smooth((p - .5) / .38);
  return -.43 * (1 - smooth((p - .88) / .12));
}

// Upper-back rotation: the chest turns about the supporting shoulder, which stays over its hand.
const fullTurn = .85;
// The open hand's fingers curl so that their tips come to the head while the palm stays clear of it.
const cup = { knuckles: 1, fingers: .95 };

function chestTurn(amount: number, side: Side) {
  const turn = amount * fullTurn;
  const chest: Vec = [side * 13 * (Math.cos(turn) - 1), shoulderHeight + 13 * Math.sin(turn), neutralChestDepth];
  const headUp = unit([0, .35 + .25 * Math.sin(turn), 1]);
  const gaze = unit(add(down, add(scale(forward, .25), [side * Math.sin(turn), .35 * Math.sin(turn), 0])));
  return { turn, chest, headUp, gaze };
}

/** The part of `vector` at right angles to a unit `axis`. */
const across = (vector: Vec, axis: Vec) => sub(vector, scale(axis, vector[0] * axis[0] + vector[1] * axis[1] + vector[2] * axis[2]));

/** The opening arm: straight up off the mat, then out and up until the fingertips rest just behind the ear, elbow out. */
function openingArm(amount: number, side: Side): { arm: Limb; onHead: HandAim } {
  const { turn, chest, headUp, gaze } = chestTurn(amount, side);
  const outward: Vec = [side * Math.cos(turn), Math.sin(turn), 0];
  const shoulder = add(chest, scale(outward, 13));
  // The head's own axes: `face` out of the nose and `ear` out of this side.
  const face = unit(across(gaze, headUp));
  const ear = unit(across(across(outward, headUp), face));
  const onHeadAxes = (out: number, high: number, back: number) => add(add(scale(ear, out), scale(headUp, high)), scale(face, -back));
  const onHead: HandAim = { fingers: onHeadAxes(-.95, .31, .04), palm: onHeadAxes(-.27, -.74, -.62) };
  // The head's middle is 16 cm above the top of the spine and the ear sits just below it.
  const behindEar = add(chest, onHeadAxes(8.8, 15.4, 1.1));
  const atHead = sub(behindEar, fingertipAt([0, 0, 0], onHead, cup));
  const lifted = smooth(clamp01(amount / .1));
  const toHead = smooth(clamp01((amount - .08) / .92));
  // The hand travels wide of the head and comes in from the side.
  const swing = 20 * smooth(clamp01((amount - .08) / .12)) * Math.sin(Math.PI * amount);
  const target = add(mix([13 * side, wristHeight + 5 * lifted, neutralChestDepth], atHead, toHead), [side * swing, 0, 0]);
  const bend = mix([0, 0, -1], add(outward, [0, .5, -.33]), toHead);
  return { arm: reach(shoulder, target, bend, lengths.upper, lengths.fore), onHead };
}

const flatHand: HandAim = { fingers: forward, palm: down };
// The hand stays flat until the elbow has bent, then turns with the forearm on its way to the head.
const handReleased = .1;
const wrists = sides.map((side) => {
  const release = openingArm(handReleased, side), peak = openingArm(1, side);
  return { floor: readHand(release.arm, isRight(side), flatHand), head: readHand(peak.arm, isRight(side), peak.onHead) };
});

export function catSpine(bend: number): Vec[] {
  const total = lengths.trunk;
  const pelvis: Vec = [0, pelvisHeight, -25];
  // Equal-length chords along a circular arc. The neutral limit is a straight spine.
  return Array.from({ length: 9 }, (_, index): Vec => {
    const angle = bend * (index / 8 - .5);
    const radius = Math.abs(bend) > 1e-7 ? (total / 8) / (2 * Math.sin(bend / 16)) : 0;
    if (!radius) return add(pelvis, [0, 0, total * index / 8]);
    return add(pelvis, [0, radius * (Math.cos(angle) - Math.cos(bend / 2)), radius * (Math.sin(angle) + Math.sin(bend / 2))]);
  });
}

/** Carries the upper spine to a raised chest. The pelvis rides forward over the knees by what the longer path needs. */
function turnedSpine(straight: Vec[], chest: Vec) {
  const offset = sub(chest, straight[8]);
  const carried = (ride: number) => straight.map((point, index): Vec => {
    const upper = index > 2 ? smooth((index - 2) / 6) : 0;
    const lower = 1 - index / 8;
    const drop = lengths.thigh - Math.sqrt(lengths.thigh ** 2 - ride ** 2);
    return add(point, [offset[0] * upper, offset[1] * upper - drop * lower, offset[2] * upper + ride * lower]);
  });
  const length = (points: Vec[]) => points.slice(1).reduce((sum, point, i) => sum + distance(point, points[i]), 0);
  let [low, high] = [0, 12];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (length(carried(middle)) > lengths.trunk) low = middle; else high = middle;
  }
  return carried(offset[1] > 1e-9 ? high : 0);
}

export function quadruped(id: 10 | 11 | 12 | 20, progress: number): Pose {
  const { sign, amount } = bilateral(progress);
  const extension = amount;
  // Rounding goes further than the arch, which the cue keeps small.
  const bend = id === 12 ? -sign * amount * (sign < 0 ? .9 : .62) : 0;
  const bladePhase = id === 10 ? bladeTravel(progress) : 0;
  const curve = catSpine(bend);
  const zStart = curve[0][2];
  const baseChestY = curve.at(-1)![1];
  const rise = shoulderHeight - pelvisHeight;
  const pitch = Math.asin(rise / (curve.at(-1)![2] - zStart));
  const opened = id === 11 ? chestTurn(amount, sign) : undefined;
  const straight = curve.map(([x, y, z], index): Vec => {
    const scapShift = id === 10 ? bladePhase * 3.5 * (index / 8) : 0;
    const height = y - baseChestY + scapShift;
    const depth = z - zStart;
    return [x, baseChestY + height * Math.cos(pitch) + depth * Math.sin(pitch), zStart + depth * Math.cos(pitch) - height * Math.sin(pitch)];
  });
  const spine = opened ? turnedSpine(straight, opened.chest) : straight;
  const hipCenter = spine[0];
  const chest = spine[8];
  const baseChestDepth = zStart + (curve.at(-1)![2] - zStart) * Math.cos(pitch);
  const contacts: Vec[] = [];
  const headUp = opened?.headUp ?? unit(add([0, .35, 1], scale([0, -1, 0], bend * .68)));
  const gaze = opened?.gaze ?? unit(add(down, scale(forward, .25)));

  const pose = body((side: Side): Half => {
    const knee: Vec = [10 * side, kneeHeight, -25];
    const hip: Vec = [10 * side, hipCenter[1], hipCenter[2]];
    const working = id === 11 && side === sign;
    const shoulder: Vec = [13 * side, id === 10 || id === 11 ? shoulderHeight : chest[1], id === 10 ? baseChestDepth : chest[2]];
    const wrist: Vec = [13 * side, wristHeight, neutralChestDepth];
    const ankle = along(knee, shinDirection, lengths.shin);
    const plantedArm = reach(shoulder, wrist, [0, 0, -1], lengths.upper, lengths.fore);
    const plantedLeg: Half['leg'] = [hip, knee, ankle];

    const isBirdArm = id === 20 && side === sign;
    const isBirdLeg = id === 20 && side !== sign;
    const reachingArm = reachForward(shoulder, wrist, extension, sub(chest, hipCenter));
    const reachingLeg = reachBack(hip, extension);
    if ((!isBirdArm && !working) || amount === 0) contacts.push([wrist[0], 0, wrist[2]]);
    if (!isBirdLeg || amount === 0) contacts.push([knee[0], 0, knee[2] - 4]);
    const leg = isBirdLeg ? reachingLeg : plantedLeg;
    return {
      arm: working ? openingArm(amount, side).arm : isBirdArm ? reachingArm : plantedArm,
      leg,
      foot: along(leg[2], [0, -.03, -1], 13),
    };
  }, spine, headUp, gaze, contacts, id === 12 ? spine[4] : id === 20 ? spine[2] : chest);

  if (id === 11) {
    // Both feet and the supporting hand stay as planted.
    pose.hands = ['floor', 'floor'];
    const closing = smooth(clamp01((amount - .3) / .6));
    pose.handAims = sides.map((side, index): HandAim => {
      if (side !== sign || amount <= handReleased) return flatHand;
      const { floor, head } = wrists[index];
      return aimHand(pose.halves[index].arm, isRight(side), mixWrist(floor, head, smooth((amount - handReleased) / (1 - handReleased))));
    }) as [HandAim, HandAim];
    pose.handShapes = sides.map((side) => side === sign && closing
      ? { knuckles: cup.knuckles * closing, fingers: cup.fingers * closing } : undefined) as [HandShape | undefined, HandShape | undefined];
    pose.feet = ['free', 'free'];
    pose.footAims = [restingToes, restingToes];
    pose.soleAims = [restingSole, restingSole];
  }
  if (id === 10) pose.blades = sides.map(side => add(chest, [side * (6 + bladePhase * 4), 3, -9])) as [Vec, Vec];
  pose.floor = true;
  return pose;
}
