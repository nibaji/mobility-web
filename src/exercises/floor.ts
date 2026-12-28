import { aimHand, isRight, readHand } from './hand-aim.ts';
import { along, bilateral, body, down, lengths, midpoint, pulse, reach, smooth, sub, unit, up } from './rig.ts';
import type { Half, HandAim, Pose, Side, Vec } from './rig.ts';

// Joint-centre height of the lying trunk and thighs. The trunk and thigh surfaces
// flatten into the mat by no more than a few millimetres.
const lying = 9;
const restingWrist = 4.2;
const thighDrop = .065;
const shinRise = .045;
// From the middle of the sole to its outer edge.
const soleEdge = 4.6;

// Prone I, Y, T, W: each beat lifts the arms in one shape, moves to the next shape
// while they are still lifted, and sets them down vertically in that new shape.
export const prone = { rise: .3, hold: .5, change: .85, rest: .96 };

function proneBeat(local: number) {
  const lift = local < prone.rise ? smooth(local / prone.rise)
    : local < prone.hold ? 1
    : smooth(Math.max(0, (prone.rest - local) / (prone.rest - prone.hold)));
  const transition = smooth(Math.min(1, Math.max(0, (local - prone.hold) / (prone.change - prone.hold))));
  return { lift, transition };
}

export function floorPose(id: 1 | 9 | 13 | 14 | 21, p: number): Pose {
  const onBack = id === 1 || id === 13;
  const amount = pulse(p);
  const { sign, amount: unilateral } = bilateral(p);
  const hipCenter: Vec = [0, lying, -28];
  const chest: Vec = [0, lying, 23];
  const contacts: Vec[] = [[0, 0, 23], [0, 0, -28], [0, 0, 42]];
  const aims: HandAim[] = [];
  let effortPoint: Vec = chest;

  const pose = body((side: Side): Half => {
    const shoulder: Vec = [13 * side, lying, 23];
    const lift = id === 14 && side === sign ? unilateral : 0;
    const hip: Vec = [10 * side, lying, -28];
    let arm = linkedArm(shoulder, side);
    if (onBack) contacts.push([arm[2][0], 0, arm[2][2]]);
    if (id === 9 || id === 21) {
      const segment = id === 9 ? Math.min(3, Math.floor(p * 4)) : 3;
      const local = id === 9 ? p * 4 - segment : p;
      const beat = id === 9 ? proneBeat(local) : { lift: pulse(local), transition: 0 };
      const liftAmount = beat.lift;
      const raise = id === 21 ? .14 : .19;
      const headings = [0, .63, Math.PI / 2, 1.9];
      const from = headings[segment];
      const to = headings[(segment + 1) % 4];
      const transition = beat.transition;
      const angle = from + (to - from) * transition;
      const bend = segment === 3 ? 1 - transition : segment === 2 ? transition : 0;
      // The blade turns up and slides toward the ear when the arm is overhead, settles down and back for the W,
      // and draws toward the spine as the arm lifts.
      const overhead = Math.cos(angle);
      const raised: Vec = [shoulder[0], shoulder[1] + 1.2 * liftAmount, shoulder[2] + (overhead > 0 ? 3.5 * smooth(overhead) : 2.5 * overhead)];
      const elbow = along(raised, [side * Math.sin(angle), liftAmount * raise - .16, Math.cos(angle)], lengths.upper);
      // The hand lies on its little-finger side, so the wrist rests half a palm's width above the mat.
      const hang = (restingWrist - (shoulder[1] - .16 * lengths.upper)) / lengths.fore;
      arm = [raised, elbow, along(
        elbow,
        [side * Math.sin(angle) * (1 - bend) + side * .1 * bend, liftAmount * (raise + .035) + hang, Math.cos(angle) * (1 - bend) + bend],
        lengths.fore,
      )];
      const right = isRight(side);
      const fore = unit(sub(arm[2], elbow));
      // Thumbs point to the ceiling. In the W that is close to the end of the forearm's turn, so they lean in a little.
      const thumbsUp: HandAim = { fingers: fore, palm: [-side * fore[2], 0, side * fore[0]] };
      const { turn } = readHand(arm, right, thumbsUp);
      const relaxedTurn = turn - Math.max(0, turn - 1.35) * smooth(Math.min(1, bend / .3));
      aims.push(bend ? aimHand(arm, right, { turn: relaxedTurn, back: 0, thumbward: 0 }) : thumbsUp);
    }
    if (id === 14) {
      arm = linkedArm(shoulder, side, true);
      contacts.push([arm[2][0], 0, arm[2][2]]);
    }

    let leg: Half['leg'] = [hip, along(hip, [0, -thighDrop, -1], 43), [0, 0, 0]];
    // Face down, the shin rises to the ankle so the top of the foot and toes can rest on the mat.
    leg[2] = along(leg[1], [0, shinRise, -1], 41);

    const workingOpen = id === 13 && side === sign ? unilateral * .85 : 0;
    if (onBack) {
      const pole: Vec = [side * Math.sin(workingOpen), Math.cos(workingOpen), 0];
      leg = reach(hip, [side * 14, 6, -83], pole, 43, 41);
      // The open knee rolls the foot onto its outer edge. The edge stays where it is on the mat and the ankle
      // travels over it, which in turn sets how far the shin leans: settle the two together.
      for (let i = 0; i < 6 && workingOpen; i++) {
        const [, knee, ankle] = leg;
        const roll = Math.min(.62, Math.max(0, side * Math.atan2(knee[0] - ankle[0], knee[1] - ankle[1])));
        leg = reach(hip, [side * (14 + soleEdge * (1 - Math.cos(roll)) + 6 * Math.sin(roll)), 6 * Math.cos(roll) + soleEdge * Math.sin(roll), -83], pole, 43, 41);
      }
      contacts.push([side * 14, 0, -83]);
    }
    if (id === 14 && side === sign) {
      // The shin rises to a little short of upright.
      const bend = lift * 1.4;
      const thighDir: Vec = [0, -thighDrop, -1];
      const angle = bend + Math.atan(shinRise);
      const shinDir: Vec = [0, Math.sin(angle), -Math.cos(angle)];
      const knee = along(hip, thighDir, 43);
      leg = [hip, knee, along(knee, shinDir, 41)];
    }
    if (id === 13 && side === sign) effortPoint = hip;
    if (id === 14 && side === sign) effortPoint = midpoint(leg[0], leg[1]);

    const footDir: Vec = [0, -.06, -1];
    const foot = along(leg[2], footDir, 14);
    return { arm, leg, foot };
  }, [hipCenter, chest], onBack ? [0, -1.47, 20.95] : [0, 1.75, 20.93], onBack ? up : down, contacts, chest);

  if (id === 1) {
    const nod = .07 - .14 * amount;
    pose.crown = along(chest, [0, -Math.sin(nod), Math.cos(nod)], 21);
    pose.face = [0, Math.cos(nod), Math.sin(nod)];
    effortPoint = along(chest, [0, 0, 1], 10);
  }
  if (aims.length) {
    pose.hands = ['open', 'open'];
    pose.handAims = [aims[0], aims[1]];
    pose.feet = ['kneel', 'kneel'];
  }
  pose.effort = effortPoint;
  pose.floor = true;
  return pose;
}

function linkedArm(shoulder: Vec, side: Side, tPose = false): Half['arm'] {
  if (tPose) {
    const elbow = along(shoulder, [side, -.16, 0], lengths.upper);
    return [shoulder, elbow, along(elbow, [side, -.085, 0], lengths.fore)];
  }
  const elbow = along(shoulder, [side * .13, -.18, -1], lengths.upper);
  return [shoulder, elbow, along(elbow, [0, -.07, -1], lengths.fore)];
}
