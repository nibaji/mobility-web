// Lunges on the mat: low lunge hip flexor stretch, half-kneeling ankle stretch and world's
// greatest stretch. Centimetres, y up (the mat surface is y = 0), the figure faces +z,
// halves[0] (at -x) is the figure's right side.
//
// Each side starts standing. The front foot stays planted; the other leg steps back (a reverse
// lunge) and lands on the ball of the foot. Only the half-kneeling ankle stretch then lowers the
// back knee to the mat, with the toes tucked under; the other two keep it lifted. The rig's 'kneel' foot (top of the foot on the mat)
// cannot turn into a lifted or planted foot without the shoe flipping over, so the back foot
// stays on its toes ('toes' hint) throughout.
import { add, along, body, lengths, linked, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { ballOfFoot } from '../exercises/upright.ts';
import { slerp, span, stance, standingHip } from './common.ts';
import { lerp, radians, rotate, slerpAim, wristForPalm } from './ss-kit.ts';

/** Kneeling knee joint height: the kneecap rests on the mat. */
export const kneelKnee = 5.6;

/** Ankle and toe points (relative to the ball of the foot) with the heel raised `theta` about the ball, as in the catalogue heel raise. */
export function onToes(theta: number) {
  const [c, s] = [Math.cos(theta), Math.sin(theta)];
  // The flat foot's ankle sits 6 cm up and 10 cm behind the ball, its toe point 3 cm up and 5 cm ahead.
  return {
    ankle: [0, ballOfFoot * s + stance.ankleHeight * c, -ballOfFoot * c + stance.ankleHeight * s] as Vec,
    toes: [0, -5 * s + 3 * c, 5 * c + 3 * s] as Vec,
  };
}

/** Points of a straight spine from the pelvis to the chest. */
function line(from: Vec, to: Vec, segments = 8): Vec[] {
  return Array.from({ length: segments + 1 }, (_, i) => add(from, scale(sub(to, from), i / segments)));
}

interface BackStep {
  front: Side;
  /** 0 standing, 1 landed on the ball of the back foot. */
  step: number;
  /** z of the back foot's ball when landed. */
  ball: number;
  /** Heel angle about the ball once landed. */
  theta: number;
  landTheta: number;
}

/** The back leg's ankle and toe point, its foot hint and, in the air, its toe aim. */
function backFoot({ front, step, ball, theta, landTheta }: BackStep) {
  const x = -front * stance.hipHalfWidth;
  const standing = { ankle: [x, stance.ankleHeight, 0] as Vec, toes: [x, 3, 15] as Vec };
  if (step <= 0) return { ...standing, mode: 'flat' as FootMode, aim: undefined };
  const landed = onToes(landTheta);
  const at = (point: Vec): Vec => [x, point[1], ball + point[2]];
  if (step >= 1) {
    const now = onToes(theta);
    return { ankle: at(now.ankle), toes: at(now.toes), mode: 'toes' as FootMode, aim: undefined };
  }
  // In the air: the ankle travels back in a low arc while the foot points down to the landing angle.
  const ankle = add(add(scale(standing.ankle, 1 - step), scale(at(landed.ankle), step)), [0, 6 * Math.sin(Math.PI * step), 0]);
  // The toe point sits 11.3 degrees below the sole line, as in the flat and raised foot.
  const pitch = landTheta * step;
  const neutral = Math.atan(.2);
  const aim: Vec = [0, -Math.sin(pitch), Math.cos(pitch)];
  return { ankle, toes: along(ankle, [0, -Math.sin(pitch + neutral), Math.cos(pitch + neutral)], Math.hypot(3, 15)), mode: 'free' as FootMode, aim };
}

/** Sets the back foot's hint and aim on a pose. */
function applyBackFoot(pose: Pose, back: Side, foot: ReturnType<typeof backFoot>) {
  const feet: [FootMode, FootMode] = ['flat', 'flat'];
  feet[back < 0 ? 0 : 1] = foot.mode;
  pose.feet = feet;
  if (foot.aim) pose.footAims = back < 0 ? [foot.aim, undefined] : [undefined, foot.aim];
}

/** An upright lunge with the hands on the hips: the front foot planted at z = 0, the back foot as given. */
function uprightLunge(front: Side, pelvis: Vec, foot: ReturnType<typeof backFoot>, tuck: number): Pose {
  const back = -front as Side;
  const axis = unit([0, Math.cos(tuck), -Math.sin(tuck)]);
  const chest = along(pelvis, axis, lengths.trunk);
  const face = unit([0, -axis[2], axis[1]]);
  const pose = body((side: Side): Half => {
    const shoulder = add(chest, [side * stance.shoulderHalfWidth, 0, 0]);
    // Hands on the hips: palms on the sides of the pelvis, fingers forward and down, elbows out and back.
    const { wrist } = wristForPalm(add(pelvis, [side * 14.4, 9, 0]), [side, 0, 0], [0, -.1, 1]);
    const arm = reach(shoulder, wrist, [side, -.2, -.8], lengths.upper, lengths.fore);
    const hip = add(pelvis, [side * stance.hipHalfWidth, 0, 0]);
    if (side === front) {
      const ankle: Vec = [side * stance.hipHalfWidth, stance.ankleHeight, 0];
      return { arm, leg: reach(hip, ankle, [0, 0, 1], lengths.thigh, lengths.shin), foot: [ankle[0], 3, 15] };
    }
    return { arm, leg: reach(hip, foot.ankle, [0, -.4, 1], lengths.thigh, lengths.shin), foot: foot.toes };
  }, line(pelvis, chest), axis, face, [], pelvis);
  pose.floor = true;
  pose.hands = ['hang', 'hang'];
  pose.handAims = [{ fingers: [0, -.1, 1], palm: [1, 0, 0] }, { fingers: [0, -.1, 1], palm: [-1, 0, 0] }];
  applyBackFoot(pose, back, foot);
  return pose;
}

interface Kneeling {
  front: Side;
  step: number;
  /** 0 standing lunge, 1 back knee on the mat. */
  lower: number;
  /** Back thigh angle forward of vertical while kneeling. */
  glide: number;
  /** Front ankle distance ahead of the kneeling knee. */
  reachZ: number;
  tuck: number;
}

const tuckedTheta = radians(72);
const landTheta = radians(38);

/** Geometry of a kneeling lunge whose front ankle is at z = 0 and whose kneeling knee is `reachZ` behind it. */
function kneelingStance(reachZ: number) {
  const tucked = onToes(tuckedTheta);
  const knee = -reachZ;
  const drop = kneelKnee - tucked.ankle[1];
  const ankleZ = knee - Math.sqrt(lengths.shin ** 2 - drop ** 2);
  return { knee, ball: ankleZ - tucked.ankle[2] };
}

/** Standing, a reverse lunge onto the ball of the back foot, then the back knee lowered to the mat; hands on the hips. */
export function kneelingLunge({ front, step, lower, glide, reachZ, tuck }: Kneeling): Pose {
  const back = -front as Side;
  const { knee: kneeZ, ball } = kneelingStance(reachZ);
  const kneeling: Vec = [0, kneelKnee + lengths.thigh, kneeZ];
  // Between the step and kneeling, a standing lunge with the pelvis between the feet.
  const lunging: Vec = [0, 62, kneeZ * .9];
  let pelvis = add(add([0, standingHip, 0], scale(sub(lunging, [0, standingHip, 0]), step)), scale(sub(kneeling, lunging), lower));
  // Kneeling, the pelvis glides forward over the back knee.
  pelvis = add(pelvis, [0, lengths.thigh * (Math.cos(glide) - 1), lengths.thigh * Math.sin(glide)]);
  const foot = backFoot({ front, step, ball, theta: lerp(landTheta, tuckedTheta, lower), landTheta });
  const pose = uprightLunge(front, pelvis, foot, tuck);
  const backKnee = pose.halves[back < 0 ? 0 : 1].leg[1];
  pose.contacts = lower > .99 ? [[backKnee[0], 0, backKnee[2]]] : [];
  return pose;
}

/** One side of a kneeling lunge loop: step back, lower the knee, glide, hold, glide back, rise, step in. */
function kneelingSide(front: Side, u: number, reachZ: number, glideAngle: number, tuck: number) {
  const step = span(u, .01, .22) * (1 - span(u, .8, .99));
  const lower = span(u, .22, .36) * (1 - span(u, .68, .8));
  const glide = span(u, .38, .48) * (1 - span(u, .58, .68));
  return kneelingLunge({ front, step, lower, glide: glideAngle * glide, reachZ, tuck: tuck * glide });
}

// Low lunge hip flexor stretch, right foot forward then left, with the back knee off the floor.
// From standing the left leg steps back into a long lunge on the ball of the foot, heel high. The
// pelvis tucks slightly (the trunk leans back about 4 degrees) and sinks forward and down while the
// front shin stays close to vertical and the back leg lengthens behind, its knee still lifted.
// The trunk stays upright with the hands on the hips. It holds, eases back and steps in.
const low = { ball: -102.5, theta: radians(44), start: [0, 63, -43] as Vec, sunk: [0, 56, -36] as Vec, tuck: radians(4) };

export function lowLungeHipFlexor(p: number): Pose {
  const front: Side = p < .5 ? -1 : 1;
  const u = p < .5 ? p * 2 : p * 2 - 1;
  const step = span(u, .01, .26) * (1 - span(u, .76, .99));
  const sink = span(u, .28, .44) * (1 - span(u, .6, .74));
  const foot = backFoot({ front, step, ball: low.ball, theta: low.theta, landTheta: low.theta });
  const standing: Vec = [0, standingHip, 0];
  const pelvis = add(add(standing, scale(sub(low.start, standing), step)), scale(sub(low.sunk, low.start), sink));
  const pose = uprightLunge(front, pelvis, foot, low.tuck * sink);
  // Felt at the front of the back hip.
  pose.effort = add(pose.halves[front < 0 ? 1 : 0].leg[0], [0, -4, 7]);
  return pose;
}

// Half-kneeling ankle stretch, right foot forward then left. The left leg steps back and its knee
// lowers to the mat, toes tucked under. Keeping the front heel down, the knee travels forward over the toes as
// the pelvis glides forward, holds and returns.
export function halfKneelingAnkle(p: number): Pose {
  const front: Side = p < .5 ? -1 : 1;
  const pose = kneelingSide(front, p < .5 ? p * 2 : p * 2 - 1, 36, radians(24), 0);
  // Felt in the calf and at the front of the ankle of the front leg.
  const [, knee, ankle] = pose.halves[front < 0 ? 0 : 1].leg;
  pose.effort = add(add(scale(knee, .35), scale(ankle, .65)), [0, 0, -5]);
  return pose;
}

// World's greatest stretch, right foot forward then left. From standing the other leg steps back
// into a deep lunge, back knee lifted and the leg long, heel raised. The trunk hinges down inside
// the front leg and both hands go to the floor inside the front foot, shoulder-width apart. The
// chest then turns toward the front knee about 80 degrees, pivoting over the supporting arm, while
// the front-side arm reaches to the ceiling; it returns, the hands come up, and the figure rises
// and steps back in.
const deep = { ball: -108, theta: radians(40), pelvis: [0, 52, -40] as Vec, inside: 7, turn: radians(75) };

function greatestSide(front: Side, u: number): Pose {
  const back = -front as Side;
  const step = span(u, .005, .185) * (1 - span(u, .81, .999));
  const sink = span(u, .07, .22) * (1 - span(u, .81, .96));
  const hinge = span(u, .145, .355) * (1 - span(u, .77, .95));
  const turn = span(u, .365, .6) * (1 - span(u, .605, .835));
  const foot = backFoot({ front, step, ball: deep.ball, theta: deep.theta, landTheta: deep.theta });
  // The pelvis travels back and down into the lunge and shifts inside the front leg as the trunk folds.
  const lungeHip: Vec = [0, 62, -48];
  let pelvis = add(add([0, standingHip, 0], scale(sub(lungeHip, [0, standingHip, 0]), step)), scale(sub(deep.pelvis, lungeHip), sink));
  pelvis = add(pelvis, [back * deep.inside * hinge, 0, 0]);
  // Hands on the floor inside the front foot, shoulder-width apart, level with the middle of the foot.
  const handZ = 9;
  const frontHand: Vec = [front * (stance.hipHalfWidth - 11), 1.8, handZ];
  const backHand: Vec = [front * (stance.hipHalfWidth - 37), 1.8, handZ];
  // The supporting shoulder stands over its hand with the arm almost straight.
  const supportFolded = add(backHand, [0, 53.5, -3]);
  const upright = along(pelvis, [0, 1, 0], lengths.trunk);
  const chestFolded = add(supportFolded, [front * stance.shoulderHalfWidth, 0, 0]);
  const chestDown = add(upright, scale(sub(chestFolded, upright), hinge));
  // Turning: the shoulder line rotates about the trunk's long axis through the supporting shoulder.
  const longAxis = unit(sub(chestDown, pelvis));
  const supportShoulder = add(chestDown, [back * stance.shoulderHalfWidth, 0, 0]);
  const angle = front * deep.turn * turn;
  const lateral = rotate([front, 0, 0], longAxis, angle);
  const chest = add(supportShoulder, scale(lateral, stance.shoulderHalfWidth));
  const reachShoulder = add(supportShoulder, scale(lateral, 2 * stance.shoulderHalfWidth));
  const face = rotate(slerp([0, 0, 1], [0, -1, 0], hinge), longAxis, angle);
  const crown = unit(slerp([0, 1, 0], longAxis, hinge));
  const pose = body((side: Side): Half => {
    const shoulder = side === back ? supportShoulder : reachShoulder;
    // In the deep lunge the hanging arms stay clear of the thighs.
    const out = .12 * sink;
    const hanging = linked(shoulder, [side * (.1 + out), -1, 0], [side * (.17 + out), -1, .06], lengths.upper, lengths.fore);
    // The wrist swings forward, in front of the knee, on its way to the floor (a quadratic curve).
    const wide = side === back ? .25 : 0;
    const forward = linked(shoulder, [side * (.1 + wide), -.5, .85], [side * (.05 + wide), -.2, 1], lengths.upper, lengths.fore)[2];
    const floorHand = side === front ? frontHand : backHand;
    const t = hinge;
    let wrist = add(add(scale(hanging[2], (1 - t) ** 2), scale(forward, 2 * t * (1 - t))), scale(floorHand, t * t));
    // The elbow stays softly bent on the way, never snapping straight.
    const span0 = sub(wrist, shoulder);
    wrist = along(shoulder, span0, Math.min(Math.hypot(...span0), lengths.upper + lengths.fore - .3 - 3 * Math.sin(Math.PI * t)));
    if (side === front && turn > 0) {
      // The front-side arm lifts off the floor and swings up to the ceiling along the turned shoulder line.
      // The hand lifts off the floor as the arm swings up, staying just short of straight.
      const down = sub(add(wrist, [0, 12 * Math.min(1, turn / .4), 0]), shoulder);
      const swing = turn;
      const dir = slerp(unit(down), lateral, swing);
      wrist = along(shoulder, dir, Math.min(lengths.upper + lengths.fore - 1, lerp(Math.hypot(...down), 54, swing) - 16 * Math.sin(Math.PI * swing)));
    }
    const arm = reach(shoulder, wrist, [side * .3, .2, -1], lengths.upper, lengths.fore);
    const hip = add(pelvis, [side * stance.hipHalfWidth, 0, 0]);
    if (side === front) {
      const ankle: Vec = [side * stance.hipHalfWidth, stance.ankleHeight, 0];
      // The knee tracks out over the foot while the pelvis shifts inside the front leg.
      return { arm, leg: reach(hip, ankle, [side * .16 * hinge, 0, 1], lengths.thigh, lengths.shin), foot: [ankle[0], 3, 15] };
    }
    return { arm, leg: reach(hip, foot.ankle, [0, -.4, 1], lengths.thigh, lengths.shin), foot: foot.toes };
  }, line(pelvis, chest), crown, face, [], pelvis);
  pose.floor = true;
  const frontIndex = front < 0 ? 0 : 1;
  const hint: [HandMode, HandMode] = ['hang', 'hang'];
  if (hinge >= 1) hint[1 - frontIndex] = 'floor';
  if (hinge >= 1 && turn <= 0) hint[frontIndex] = 'floor';
  pose.hands = hint;
  const flat: HandAim = { fingers: [0, 0, 1], palm: [0, -1, 0] };
  pose.handAims = pose.halves.map(({ arm }, i): HandAim => {
    const side: Side = i === 0 ? -1 : 1;
    const down = slerpAim({ fingers: unit(sub(arm[2], arm[1])), palm: [-side, 0, 0] }, flat, hinge);
    if (i !== frontIndex || turn <= 0) return down;
    // Reaching up: palm facing out to the front-leg side, thumb toward the head.
    return slerpAim(down, { fingers: lateral, palm: [front, 0, 0] }, turn);
  }) as [HandAim, HandAim];
  applyBackFoot(pose, back, foot);
  // Felt at the front of the back hip and through the upper back as the chest turns.
  pose.effort = turn > .5 ? add(chest, scale(longAxis, -12)) : add(pose.halves[back < 0 ? 0 : 1].leg[0], [0, -4, 7]);
  return pose;
}

export function worldsGreatestStretch(p: number): Pose {
  return p < .5 ? greatestSide(-1, p * 2) : greatestSide(1, p * 2 - 1);
}
