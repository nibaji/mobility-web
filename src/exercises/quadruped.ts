import { add, along, armReach, bilateral, body, down, forward, lengths, linked, mix, reach, scale, sides, pulse, smooth, unit } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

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
const sagittal = (angle: number): Vec => [0, -Math.cos(angle), -Math.sin(angle)];

// The reaching hand first rises straight off the mat by bending the elbow, then
// swings forward about the shoulder until the arm is long and nearly straight.
function reachForward(shoulder: Vec, wrist: Vec, extension: number) {
  const lift = add(wrist, [0, 4 * smooth(clamp01(extension / .15)), 0]);
  const stage = smooth(clamp01((extension - .1) / .9));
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

export function quadruped(id: 10 | 11 | 12 | 20, progress: number): Pose {
  const { sign, amount } = bilateral(progress);
  const extension = amount;
  const bend = id === 12 ? -sign * amount * .9 : 0;
  const bladePhase = id === 10 ? pulse(progress) : 0;
  const curve = catSpine(bend);
  const zStart = curve[0][2];
  const baseChestY = curve.at(-1)![1];
  const rise = shoulderHeight - pelvisHeight;
  const pitch = Math.asin(rise / (curve.at(-1)![2] - zStart));
  const turn = id === 11 ? amount * .85 : 0;
  const supShoulderX = -13 * sign;
  const chestRotX = id === 11 ? supShoulderX + 13 * sign * Math.cos(turn) : 0;
  const chestRotDY = id === 11 ? 13 * Math.sin(turn) : 0;
  const spine = curve.map(([x, y, z], index): Vec => {
    const thoracicWeight = id === 11 && index > 2 ? smooth((index - 2) / 6) : 0;
    const scapShift = id === 10 ? bladePhase * 2.5 * (index / 8) : 0;
    const height = y - baseChestY + scapShift;
    const depth = z - zStart;
    return [
      x + chestRotX * thoracicWeight,
      baseChestY + height * Math.cos(pitch) + depth * Math.sin(pitch) + chestRotDY * thoracicWeight,
      zStart + depth * Math.cos(pitch) - height * Math.sin(pitch),
    ];
  });
  const hipCenter = spine[0];
  const chest = spine[8];
  const baseChestHeight = baseChestY + rise;
  const baseChestDepth = zStart + (curve.at(-1)![2] - zStart) * Math.cos(pitch);
  const contacts: Vec[] = [];
  const headUp = unit(add(
    [id === 11 ? sign * .35 * Math.sin(turn) : 0, .35 + (id === 11 ? .25 * Math.sin(turn) : 0), 1],
    scale([0, -1, 0], bend * .68),
  ));
  const gaze = id === 11
    ? unit(add(down, add(scale(forward, .25), [sign * Math.sin(turn), .35 * Math.sin(turn), 0])))
    : unit(add(down, scale(forward, .25)));
  const headCenter = along(chest, headUp, 18);

  const pose = body((side: Side): Half => {
    const knee: Vec = [10 * side, kneeHeight, -25];
    const hip: Vec = [10 * side, hipCenter[1], hipCenter[2]];
    const working = id === 11 && side === sign;
    const shoulder: Vec = id === 11
      ? working
        ? [supShoulderX + 26 * sign * Math.cos(turn), baseChestHeight + 26 * Math.sin(turn), chest[2]]
        : [supShoulderX, baseChestHeight, chest[2]]
      : [13 * side, id === 10 ? shoulderHeight : chest[1], id === 10 ? baseChestDepth : chest[2]];
    const wrist: Vec = [13 * side, wristHeight, neutralChestDepth];
    const ankle = along(knee, shinDirection, lengths.shin);
    const plantedArm = reach(shoulder, wrist, [0, 0, -1], lengths.upper, lengths.fore);
    const plantedLeg: Half['leg'] = [hip, knee, ankle];

    // The hand first rises straight off the mat, then travels out and up to the side
    // of the head. The path depends only on the amount, so p=0.5 and the loop wrap are continuous.
    const lifted = smooth(clamp01(amount / .12));
    const toHead = smooth(clamp01((amount - .06) / .94));
    const handTarget = add(mix(
      add(wrist, [0, 4 * lifted, 0]),
      add(headCenter, [side * 10.6 * Math.cos(turn), 10.6 * Math.sin(turn) + 1, -3]),
      toHead,
    ), [side * 18 * lifted ** 3 * Math.sin(Math.PI * amount), 0, 0]);
    const bendDir: Vec = mix([0, 0, -1], [side * Math.cos(turn), Math.sin(turn) + .6, -.25], toHead);
    const rotating = reach(shoulder, handTarget, bendDir, lengths.upper, lengths.fore);

    const isBirdArm = id === 20 && side === sign;
    const isBirdLeg = id === 20 && side !== sign;
    const reachingArm = reachForward(shoulder, wrist, extension);
    const reachingLeg = reachBack(hip, extension);
    if ((!isBirdArm && !working) || amount === 0) contacts.push([wrist[0], 0, wrist[2]]);
    if (!isBirdLeg || amount === 0) contacts.push([knee[0], 0, knee[2] - 4]);
    const leg = isBirdLeg ? reachingLeg : plantedLeg;
    return {
      arm: working ? rotating : isBirdArm ? reachingArm : plantedArm,
      leg,
      foot: along(leg[2], [0, -.03, -1], 13),
    };
  }, spine, headUp, gaze, contacts, id === 12 ? spine[4] : id === 20 ? spine[2] : chest);

  if (id === 10) pose.blades = sides.map(side => add(chest, [side * (6 + bladePhase * 4), 3, -9])) as [Vec, Vec];
  pose.floor = true;
  return pose;
}
