import { add, along, bilateral, body, down, midpoint, mix, pulse, reach, smooth, up } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

export function floorPose(id: 1 | 9 | 13 | 14 | 21, p: number, variant: string): Pose {
  const onBack = id === 1 || id === 13;
  const amount = pulse(p) * (variant === 'partial' ? .45 : 1);
  const { sign, amount: unilateral } = bilateral(p);
  const smaller = variant === 'partial' ? .45 : 1;
  const mistake = variant === 'mistake';
  const hipCenter: Vec = [0, 8, -28];
  const chest: Vec = [0, 8, 23];
  const contacts: Vec[] = [[0, 0, 23], [0, 0, -28], [0, 0, 42]];
  let effortPoint: Vec = chest;

  const pose = body((side: Side): Half => {
    const shoulder: Vec = [13 * side, 8, 23];
    const lift = id === 14 && side === sign ? unilateral * smaller : 0;
    const pelvicRoll = id === 13 && mistake ? (side === sign ? -3.5 : 4.5) * unilateral : 0;
    const hip: Vec = [10 * side, 8 + lift * 12 + pelvicRoll, -28];
    let arm = linkedArm(shoulder, side);
    if (onBack) contacts.push([arm[2][0], 0, arm[2][2]]);
    if (id === 9 || id === 21) {
      const segment = id === 9 ? Math.min(3, Math.floor(p * 4)) : 3;
      const local = id === 9 ? p * 4 - segment : p;
      const liftAmount = pulse(local) * smaller;
      const headings = [0, .63, Math.PI / 2, 1.9];
      const from = headings[segment];
      const to = headings[(segment + 1) % 4];
      // Widen transition to 32% of each beat so I -> Y -> T -> W glides smoothly without a 575 ms whip.
      const transition = id === 21 ? 0 : smooth(Math.max(0, (local - .68) / .32));
      const angle = from + (to - from) * transition;
      const bend = segment === 3 ? 1 - transition : segment === 2 ? transition : 0;
      // Shrugging in prone pulls shoulders toward ears (+Z) and upward (+Y), isolated to Ex 09.
      const shrugOffset: Vec = id === 9 && mistake ? [0, 8 * liftAmount, 5 * liftAmount] : [0, 0, 0];
      const raisedShoulder = add(shoulder, shrugOffset);
      arm = [
        raisedShoulder,
        along(raisedShoulder, [side * Math.sin(angle), liftAmount * .36 - .16, Math.cos(angle)], 25),
        [0, 0, 0],
      ];
      arm[2] = along(
        arm[1],
        [side * Math.sin(angle) * (1 - bend) - side * .19 * bend, liftAmount * .36 - .085, Math.cos(angle) * (1 - bend) + bend],
        24,
      );
    }
    if (id === 14) {
      arm = linkedArm(shoulder, side, true);
      contacts.push([arm[2][0], 0, arm[2][2]]);
    }

    let leg: Half['leg'] = [hip, along(hip, [0, -.08, -1], 43), [0, 0, 0]];
    leg[2] = along(leg[1], [0, -.04, -1], 41);

    if (onBack) {
      const foot: Vec = [side * 14, 3, -83];
      const workingOpen = id === 13 && side === sign ? unilateral * smaller * (mistake ? 1.45 : .62) : 0;
      const compensatoryDrift = id === 13 && mistake && side !== sign ? -sign * unilateral * .18 : 0;
      const opening = workingOpen + compensatoryDrift;
      leg = reach(hip, foot, [side * Math.sin(opening), Math.cos(opening), 0], 43, 41);
      contacts.push([foot[0], 0, foot[2]]);
    }
    if (id === 14 && side === sign) {
      const bend = lift * (mistake ? 1.3 : .9);
      const thighDir = mix([0, -.08, -1], [0, Math.sin(bend) * .24, -1], Math.min(1, lift * 2));
      const shinDir = mix([0, -.04, -1], [0, .94, .34], Math.min(1, bend));
      const knee = along(hip, thighDir, 43);
      leg = [hip, knee, along(knee, shinDir, 41)];
    }
    if (id === 13 && side === sign) effortPoint = hip;
    if (id === 14 && side === sign) effortPoint = midpoint(leg[0], leg[1]);

    const foot = along(leg[2], [0, -.06, -1], 14);
    return { arm, leg, foot };
  }, [hipCenter, chest], onBack ? [0, -1.47, 20.95] : [0, 1.75, 20.93], onBack ? up : down, contacts, chest);

  if (id === 1) {
    pose.face = [0, 1, (mistake ? -.65 : -.24) * amount];
    if (mistake) pose.crown = add(pose.crown, [0, 10 * amount, -3 * amount]);
    effortPoint = along(chest, [0, 0, 1], 10);
  }
  if (id === 21 && mistake) {
    pose.crown = add(pose.crown, [0, 12 * amount, 0]);
    pose.face = along([0, 0, 0], [0, -1, .55 * amount], 1);
  }
  pose.effort = effortPoint;
  pose.floor = true;
  return pose;
}

function linkedArm(shoulder: Vec, side: Side, tPose = false): Half['arm'] {
  if (tPose) {
    const elbow = along(shoulder, [side, -.16, 0], 25);
    return [shoulder, elbow, along(elbow, [side, -.085, 0], 24)];
  }
  const elbow = along(shoulder, [side * .13, -.18, -1], 25);
  return [shoulder, elbow, along(elbow, [0, -.07, -1], 24)];
}
