import { add, along, bilateral, body, down, forward, lengths, mix, reach, scale, sides, smooth, unit } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

export function catSpine(bend: number): Vec[] {
  const total = lengths.trunk;
  const pelvis: Vec = [0, 48, -25];
  // Equal-length chords along a circular arc. The neutral limit is a straight spine.
  return Array.from({ length: 9 }, (_, index): Vec => {
    const angle = bend * (index / 8 - .5);
    const radius = Math.abs(bend) > 1e-7 ? (total / 8) / (2 * Math.sin(bend / 16)) : 0;
    if (!radius) return add(pelvis, [0, 0, total * index / 8]);
    return add(pelvis, [0, radius * (Math.cos(angle) - Math.cos(bend / 2)), radius * (Math.sin(angle) + Math.sin(bend / 2))]);
  });
}

export function quadruped(id: 10 | 11 | 12 | 20, progress: number, variant: string): Pose {
  const { sign, amount } = bilateral(progress);
  const magnitude = variant === 'partial' ? .45 : 1;
  const mistake = variant === 'mistake';
  const extension = amount * magnitude;
  const bend = id === 12
    ? -sign * amount * (mistake ? 1.32 : .9) * magnitude
    : id === 20 && mistake
      ? -.38 * extension
      : 0;
  const bladePhase = id === 10 && !mistake ? (progress < .25 || progress >= .75 ? 0 : 1) : 0;
  const curve = catSpine(bend);
  const zStart = curve[0][2];
  const pitch = Math.asin(3.65 / (curve.at(-1)![2] - zStart));
  const turn = id === 11 ? amount * (mistake ? 1.15 : .82) * magnitude : 0;
  const chestShiftX = id === 11 ? -sign * 4 * Math.sin(turn) : 0;
  const spine = curve.map(([x, y, z], index): Vec => {
    const thoracicWeight = id === 11 && index > 3 ? (index - 3) / 5 : 0;
    const hipSway = id === 11 && mistake ? -sign * 5 * amount * (1 - index / 8) : 0;
    const scapShift = id === 10 ? (bladePhase * 1.4 - (mistake ? 1.2 : 0)) * (index / 8) * magnitude : 0;
    const height = y - 48 + scapShift;
    const depth = z - zStart;
    return [
      x + chestShiftX * thoracicWeight + hipSway,
      48 + height * Math.cos(pitch) + depth * Math.sin(pitch),
      zStart + depth * Math.cos(pitch) - height * Math.sin(pitch),
    ];
  });
  const hipCenter = spine[0];
  const chest = spine[8];
  const contacts: Vec[] = [];
  const headUp = unit(add(
    [id === 11 ? sign * .22 * Math.sin(turn) : 0, .35, 1],
    scale([0, -1, 0], bend * .68),
  ));
  const gaze = id === 11
    ? unit(add(down, add(scale(forward, .25), [sign * Math.sin(turn * .85), .25 * Math.sin(turn), 0])))
    : unit(add(down, scale(forward, .25)));
  const liftFactor = id === 11 ? smooth(amount) : 0;
  const headCenter = along(chest, headUp, 18);

  const pose = body((side: Side): Half => {
    const knee: Vec = [10 * side, 5, -25];
    const hip: Vec = id === 11 && mistake
      ? along(knee, [hipCenter[0] + 10 * side - knee[0], 43, 0], lengths.thigh)
      : [10 * side, hipCenter[1], hipCenter[2]];
    const working = id === 11 && side === sign;
    const shoulder: Vec = id === 11
      ? [
          chest[0] + 13 * side * Math.cos(turn),
          chest[1] + 13 * side * Math.sin(sign * turn) * (working ? 1 : .42),
          chest[2],
        ]
      : [13 * side, chest[1], chest[2]];
    const wrist: Vec = [13 * side, 3, 28];
    const ankle = along(knee, [0, -.03, -1], lengths.shin);
    const plantedArm = reach(shoulder, wrist, [0, 0, -1], lengths.upper, lengths.fore);
    const plantedLeg: Half['leg'] = [hip, knee, ankle];

    // Place hand at side of head/temple and blend elbow bend smoothly so p=0.5 and loop wraps are continuous.
    const handTarget = mix(
      wrist,
      add(headCenter, [side * 9 * Math.cos(turn) + side * 2, 4 + 5 * Math.sin(turn), 1]),
      liftFactor,
    );
    const bendDir: Vec = mix([0, 0, -1], [side, 1, -.2], liftFactor);
    const rotating = reach(shoulder, handTarget, bendDir, lengths.upper, lengths.fore);

    const isBirdArm = id === 20 && side === sign;
    const isBirdLeg = id === 20 && side !== sign;
    const reachingArm = reach(shoulder, add(wrist, [0, 45 * extension, 47 * extension]), [0, 0, -1], 25, 24);
    const reachingLeg = reach(hip, add(plantedLeg[2], [0, (mistake ? 60 : 43) * extension, -42 * extension]), [0, -1, 0], 43, 41);
    if ((!isBirdArm && !working) || amount === 0) contacts.push(wrist);
    if (!isBirdLeg || amount === 0) contacts.push([knee[0], 0, knee[2]]);
    const leg = isBirdLeg ? reachingLeg : plantedLeg;
    return {
      arm: working ? rotating : isBirdArm ? reachingArm : plantedArm,
      leg,
      foot: along(leg[2], [0, 0, -1], 13),
    };
  }, spine, headUp, gaze, contacts, id === 12 ? spine[4] : id === 20 ? spine[2] : chest);

  if (id === 10) pose.blades = sides.map(side => add(chest, [side * (6 + bladePhase * 4 * magnitude), 3, -9])) as [Vec, Vec];
  pose.floor = true;
  return pose;
}
