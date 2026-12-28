// Lunges on the mat: low lunge hip flexor stretch, half-kneeling ankle stretch and world's
// greatest stretch. Centimetres, y up (the mat surface is y = 0), the figure faces +z,
// halves[0] (at -x) is the figure's right side.
//
// Each side starts standing. The weight shifts over the front foot, which stays planted, and the other
// foot reaches back low over the mat. No one can balance on the front foot with the other foot 90 cm
// behind and the trunk upright, so the step ends as a real one does: in a short controlled fall onto
// the ball of the back foot, which catches the weight and brings it to rest between the feet. The
// back foot stays where it lands, on the ball ('toes' hint), and pushes off again to step in.
import { add, along, body, lengths, linked, reach, scale, sub, unit } from '../exercises/rig.ts';
import type { FootMode, HandAim, HandMode, HandShape, Half, Pose, Side, Vec } from '../exercises/rig.ts';
import { ballOfFoot } from '../exercises/upright.ts';
import { sagittalSpine, slerp, span, stance, standingHip } from './common.ts';
import { handSize } from '../three/hand.ts';
import { balance, blendLimb, centreOfMass, cross, cruise, hangingArm, lerp, radians, rotate, slerpAim, wristForPalm } from './ss-kit.ts';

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

interface BackFoot { ankle: Vec; toes: Vec; mode: FootMode; aim?: Vec }

/** The back foot on its ball at `ball` (z), the ball raised `height` cm, the heel turned up `theta` about it. */
function backFoot(front: Side, ball: number, theta: number, height = 0): BackFoot {
  const x = -front * stance.hipHalfWidth;
  const { ankle, toes } = onToes(theta);
  const at = (point: Vec): Vec => [x, point[1] + height, ball + point[2]];
  // The toes of a lifted foot are drawn straight, so close to the mat their tips reach it before the ball does.
  const airborne = height > tipBelow * Math.sin(theta) / 2 + .05;
  if (!airborne) return { ankle: at(ankle), toes: at(toes), mode: theta > 0 ? 'toes' : 'flat' };
  return { ankle: at(ankle), toes: at(toes), mode: 'free', aim: [0, -Math.sin(theta), Math.cos(theta)] };
}
/** The ball of the foot to the tip of the sole. */
const tipBelow = 6.1;

/** Sets the back foot's hint and aim on a pose. */
function applyBackFoot(pose: Pose, back: Side, foot: BackFoot) {
  pose.feet = back < 0 ? [foot.mode, 'flat'] : ['flat', foot.mode];
  if (foot.aim) pose.footAims = back < 0 ? [foot.aim, undefined] : [undefined, foot.aim];
}

/** The planted front leg. */
function frontLeg(side: Side, hip: Vec, kneeOut = 0) {
  const ankle: Vec = [side * stance.hipHalfWidth, stance.ankleHeight, 0];
  return { leg: reach(hip, ankle, [side * kneeOut, 0, 1], lengths.thigh, lengths.shin), foot: [ankle[0], 3, 15] as Vec };
}

const backLeg = (hip: Vec, foot: BackFoot) => ({ leg: reach(hip, foot.ankle, [0, -.4, 1], lengths.thigh, lengths.shin), foot: foot.toes });

/** Fingers of a hand resting on the hip: forward over the top of the pelvis, near the line of the forearm, and curled round to the front. */
const hipFingers: Vec = [0, -.42, .9];
const hipHand: HandShape = { knuckles: .45, fingers: .35 };

/** Forward tip of the pelvis when the chest leans `lean`. Reaching a leg back tips the pelvis further than the chest, the lower back arching a little. */
const pelvisTip = (lean: number) => lean > 0 ? 1.5 * lean : lean;

/** An upright lunge with the hands on the hips, the trunk leaning `lean` radians forward. */
function uprightLunge(front: Side, pelvis: Vec, foot: BackFoot, lean: number): Pose {
  const back = -front as Side;
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const spine = sagittalSpine(pelvis, pelvisTip(lean), lean - pelvisTip(lean));
  const chest = spine.at(-1)!;
  const face: Vec = [0, -axis[2], axis[1]];
  // The hands tip with the pelvis.
  const tip = pelvisTip(lean);
  const fingers = rotate(hipFingers, [1, 0, 0], tip);
  const pose = body((side: Side): Half => {
    const shoulder = add(chest, [side * stance.shoulderHalfWidth, 0, 0]);
    // Hands on the hips: palms on the sides of the pelvis, elbows out and back.
    const { wrist } = wristForPalm(add(pelvis, rotate([side * 13.6, 15.5, -1.5], [1, 0, 0], tip)), [side, 0, 0], fingers);
    const arm = reach(shoulder, wrist, rotate([side * .9, -.2, -1], [1, 0, 0], lean), lengths.upper, lengths.fore);
    const hip = add(pelvis, [side * stance.hipHalfWidth, 0, 0]);
    return { arm, ...side === front ? frontLeg(side, hip) : backLeg(hip, foot) };
  }, spine, axis, face, [], pelvis);
  pose.floor = true;
  pose.hands = ['hang', 'hang'];
  pose.handAims = [{ fingers, palm: [1, 0, 0] }, { fingers, palm: [-1, 0, 0] }];
  pose.handShapes = [hipHand, hipHand];
  applyBackFoot(pose, back, foot);
  return pose;
}

type Build = (pelvis: Vec, foot: BackFoot, lean: number) => Pose;

interface Stride {
  front: Side;
  /** z of the ball of the back foot once landed (the front ankle is at 0). */
  ball: number;
  /** Heel angle about the ball at landing and once the weight has settled. */
  land: number;
  theta: number;
  /** How far the heel gives toward the floor as the foot takes the weight. */
  giving: number;
  /** Pelvis and forward trunk lean as the back foot lands. */
  landing: Vec;
  lean: number;
  /** Pelvis and trunk lean once the weight has settled between the feet. */
  start: Vec;
  startLean: number;
}

/** Seconds into the step when the toes of the back foot touch, when its ball lands, when it starts to take the weight, and when the weight has stopped. */
const touch = 2.98, touchdown = 3.06, caught = 3.07, stopped = 3.74;
/** Where the centre of mass waits over the front foot, just ahead of the heel. */
const weightOver = -4.5;
/** How fast a body this tall topples over a planted foot (per second): the square root of gravity over the height of its centre of mass, here a little slower as the pressure moves to the heel. */
const topple = Math.sqrt(981 / 97);

/**
 * Height of the centre of mass over the feet, front to back, `t` seconds into a step back. It eases
 * to the back of the front foot. Then the front foot presses just ahead of it, and it topples back
 * freely, passing `landing` as the other foot lands, which then slows it to rest at `rest`.
 */
function weightPath(t: number, landing: number, rest: number) {
  const over = weightOver, press = 1;
  const begin = touchdown - Math.acosh(1 + (over - landing) / press) / topple;
  if (t < begin) return lerp(.5, over, span(t, 0, begin));
  const falling = (time: number) => over - press * (Math.cosh(topple * (time - begin)) - 1);
  if (t < caught) return falling(t);
  // The catch builds up smoothly from nothing.
  const x = Math.min(1, (t - caught) / (stopped - caught));
  const speed = -press * topple * Math.sinh(topple * (caught - begin)) * (stopped - caught);
  return falling(caught) + speed * x * (1 - x) ** 3 * (1 + 3 * x) + (rest - falling(caught)) * x ** 3 * (10 - 15 * x + 6 * x * x);
}

/**
 * A long step back, `t` seconds in, for a figure drawn by `build`; stepping in runs the same path the
 * other way. No one can stand on the front foot with the other this far behind and the trunk upright,
 * so the last part of the step is a short controlled fall onto the back foot, as in walking: the
 * centre of mass leaves the front foot only as fast as gravity takes it.
 */
function stepBack({ front, ball, land, theta, giving, landing, lean, start, startLean }: Stride, build: Build, t: number) {
  // Then the trunk comes up and the legs lengthen.
  const rise = span(t, caught + .12, stopped + .8);
  const away = cruise((t - .4) / (touchdown - .4));
  const lifted = 6.5 * span(t, .55, 1) * (1 - Math.min(1, Math.max(0, (t - touch + .5) / .5)) ** 4);
  const trunk = lerp(lean * span(t, .6, touchdown), startLean, rise);
  const height = lerp(lerp(standingHip, landing[1], span(t, .2, 2.65)), start[1], rise);
  const landed = centreOfMass(build(landing, backFoot(front, ball, land), lean));
  const rest = centreOfMass(build(start, backFoot(front, ball, theta), startLean));
  // Seen from above, the weight moves back along the line between the feet.
  const back = weightPath(t, landed[2], rest[2]);
  const side = front * (stance.hipHalfWidth - .5) * span(t, 0, 1);
  const target = [lerp(side, rest[0], Math.max(0, (back - weightOver) / (rest[2] - weightOver))), back] as const;
  let foot = backFoot(front, ballOfFoot, 0);
  let shift: Vec = [0, 0, 0];
  for (let i = 0; i < 5; i++) {
    const held = balance(([x, , z]) => build([x, height, z], foot, trunk), target, [true, true], shift);
    shift = held.shift;
    if (lifted <= 0 && t < touchdown / 2) break;
    // The ankle bends up as far as is comfortable; past that the heel rises with the shin.
    const [, knee, ankle] = held.pose.halves[front < 0 ? 1 : 0].leg;
    const tilt = Math.atan2(knee[2] - ankle[2], knee[1] - ankle[1]);
    const pitch = lerp(softPositive(tilt - freeAnkle, radians(3)) * span(t, .5, .9), land + softPositive(tilt - freeAnkle - land, radians(2)) * (1 - span(t, touch - .2, touch)), span(t, touch - .6, touch - .1));
    // Taking the weight, the heel first gives toward the floor, then rises as the knee bends.
    const give = giving * span(t, touch, touch + .15) * (1 - span(t, touch + .15, touch + .35));
    const heel = lerp(pitch, theta, span(t, touch + .1, stopped - .1)) - give;
    // The foot goes no further back than the leg can reach.
    const free = onToes(heel).ankle;
    const [hip] = held.pose.halves[front < 0 ? 1 : 0].leg;
    const reachable = hip[2] - Math.sqrt(longestLeg ** 2 - (hip[1] - free[1] - lifted) ** 2) - free[2];
    const wanted = lerp(ballOfFoot, ball, away);
    foot = backFoot(front, reachable + softPositive(wanted - reachable, lerp(4, .9, span(t, 2.3, touchdown))), heel, lifted);
  }
  return { pelvis: [shift[0], height, shift[2]] as Vec, foot, lean: trunk };
}

/** Hip to ankle with the knee all but straight. */
const longestLeg = 83.2;
/** How far an ankle bends up with no weight on it. */
const freeAnkle = radians(24);
/** `x` where it is positive and 0 where it is negative, rounded over about `width` in between. */
const softPositive = (x: number, width: number) => width * Math.log(1 + Math.exp(x / width));

/** Heel angle of the long back leg in a held lunge. */
const longHeel = radians(38);
const tuckedTheta = radians(72);

/** Loop lengths in milliseconds; each loop does both sides. */
export const lungeDurations = { low: 30000, kneel: 28000, greatest: 30000 };
const [lowSeconds, kneelSeconds, greatestSeconds] = [lungeDurations.low, lungeDurations.kneel, lungeDurations.greatest].map((ms) => ms / 2000);

/** Seconds into the step back at `u` of a side lasting `seconds`; the step in runs back to 0. */
const stepTime = (u: number, seconds: number) => Math.min(u, 1 - u) * seconds;

// Low lunge hip flexor stretch, right foot forward then left, with the back knee off the floor.
// From standing the left leg steps back into a long lunge, about 93 cm from ankle to ankle, on the
// ball of the foot. The trunk comes upright, then the pelvis tucks slightly (the trunk leans back
// about 3 degrees) and sinks forward and down over a front shin that ends about vertical. The back hip
// is then close to 30 degrees extended, the end of the normal range, so at this length the back knee
// has to stay bent, about 37 degrees, well above the mat. The hands rest on the hips. It holds, eases
// back and steps in.
const low = {
  ball: -88.6, theta: radians(48), land: radians(35), giving: radians(5), landing: [0, 59.6, -28.2] as Vec, lean: radians(23), start: [0, 70.5, -41.2] as Vec, startLean: 0,
  sunk: [0, 67.6, -36.9] as Vec, tuck: radians(3),
};

export function lowLungeHipFlexor(p: number): Pose {
  const front: Side = p < .5 ? -1 : 1;
  const u = p < .5 ? p * 2 : p * 2 - 1;
  const sink = span(u, .3, .4) * (1 - span(u, .6, .7));
  const build: Build = (pelvis, foot, lean) => uprightLunge(front, pelvis, foot, lean);
  const stepped = stepBack({ front, ...low }, build, stepTime(u, lowSeconds));
  const pelvis = add(stepped.pelvis, scale(sub(low.sunk, low.start), sink));
  // The heel presses back as the leg lengthens.
  const foot = sink > 0 ? backFoot(front, low.ball, lerp(low.theta, longHeel, sink)) : stepped.foot;
  const pose = build(pelvis, foot, stepped.lean - low.tuck * sink);
  // Felt at the front of the back hip.
  pose.effort = add(pose.halves[front < 0 ? 1 : 0].leg[0], [0, -4, 7]);
  return pose;
}

// Half-kneeling ankle stretch, right foot forward then left. The left leg steps back and its knee
// lowers to the mat, toes tucked under. Keeping the front heel down, the knee travels forward over the toes as
// the pelvis glides forward, holds and returns.
const kneelBall = -73;
const kneeling = { ball: kneelBall, theta: radians(46), land: radians(34), giving: radians(6), landing: [0, 66, -20] as Vec, lean: radians(15), start: [0, 66, -30] as Vec, startLean: 0 };
/** Where the back knee rests once the toes are tucked under it. */
const kneelZ = (() => {
  const tucked = onToes(tuckedTheta).ankle;
  return kneelBall + tucked[2] + Math.sqrt(lengths.shin ** 2 - (kneelKnee - tucked[1]) ** 2);
})();

export function halfKneelingAnkle(p: number): Pose {
  const front: Side = p < .5 ? -1 : 1;
  const u = p < .5 ? p * 2 : p * 2 - 1;
  const lower = span(u, .27, .37) * (1 - span(u, .63, .73));
  const glide = radians(21) * span(u, .38, .46) * (1 - span(u, .55, .63));
  const build: Build = (at, foot, lean) => uprightLunge(front, at, foot, lean);
  const stepped = stepBack({ front, ...kneeling }, build, stepTime(u, kneelSeconds));
  const down: Vec = [0, kneelKnee + lengths.thigh * Math.cos(glide), kneelZ + lengths.thigh * Math.sin(glide)];
  const pelvis = add(scale(stepped.pelvis, 1 - lower), scale(down, lower));
  const foot = lower > 0 ? backFoot(front, kneelBall, lerp(kneeling.theta, tuckedTheta, lower)) : stepped.foot;
  const pose = build(pelvis, foot, stepped.lean);
  const backKnee = pose.halves[front < 0 ? 1 : 0].leg[1];
  pose.contacts = lower > .99 ? [[backKnee[0], 0, backKnee[2]]] : [];
  // Felt in the calf and at the front of the ankle of the front leg.
  const [, knee, ankle] = pose.halves[front < 0 ? 0 : 1].leg;
  pose.effort = add(add(scale(knee, .35), scale(ankle, .65)), [0, 0, -5]);
  return pose;
}

// World's greatest stretch, right foot forward then left. From standing the other leg steps back
// into a long, deep lunge, back knee lifted, heel raised. Once the back foot has the weight, the trunk
// folds down inside the front leg and both hands go to the floor inside the front
// foot, shoulder-width apart. The pelvis stops tipping where the front hip runs out of room (about
// 125 degrees) and the spine rounds for the rest. The chest then turns toward the front knee over
// the supporting arm, lengthening as it goes, while the front-side arm reaches to the ceiling. The
// shoulder line turns about 72 degrees: the pelvis rolls 22 of them and the trunk and shoulder
// blades twist the other 50. It returns, the hands come up, and the figure steps in and rises.
const deep = {
  step: { ball: -88.8, land: radians(35.5), theta: radians(50), giving: radians(2.5), landing: [0, 59.4, -28] as Vec, lean: radians(23), settled: [3, 65, -35.5] as const, startLean: radians(22) },
  pelvis: [5, 57.6, -30.2] as const, aside: 9, tip: radians(51), round: radians(83), roundTurned: radians(57),
  turn: radians(72), roll: radians(22), handZ: 18,
};

interface Greatest { front: Side; /** Pelvis centre. */ pelvis: Vec; foot: BackFoot; lean: number; fold: number; turn: number; swing: number }

function greatestPose({ front, pelvis, foot, lean, fold, turn, swing }: Greatest): Pose {
  const back = -front as Side;
  const tip = lerp(pelvisTip(lean), deep.tip, fold);
  const round = lerp(lean - pelvisTip(lean), lerp(deep.round, deep.roundTurned, turn), fold);
  // Hands on the floor inside the front foot, shoulder-width apart, beside the toes.
  const frontHand: Vec = [front * (stance.hipHalfWidth - 11), handSize.palmFace, deep.handZ];
  const backHand: Vec = [front * (stance.hipHalfWidth - 35), handSize.palmFace, deep.handZ];
  const upright = sagittalSpine(pelvis, tip, round);
  // Folded, the chest is square and level. Turning, the shoulder line rotates about the axis of the
  // upper trunk and the chest swings over the supporting shoulder, which stays above its hand.
  const folded = sagittalSpine(pelvis, tip, lerp(0, deep.round, fold)).at(-1)!;
  const upper = tip + round;
  const chestAxis: Vec = [0, Math.cos(upper), Math.sin(upper)];
  const angle = front * deep.turn * turn;
  const turnedLine = rotate([front, 0, 0], chestAxis, angle);
  const over = add(add(folded, [back * stance.shoulderHalfWidth, 0, 0]), scale(turnedLine, stance.shoulderHalfWidth));
  // The whole trunk swings about the hips to bring the chest there; its length never changes.
  const from = unit(sub(upright.at(-1)!, pelvis)), to = unit(sub(over, pelvis));
  const swingAxis = cross(from, to), swingAngle = Math.asin(Math.min(1, Math.hypot(...swingAxis)));
  const carry = (v: Vec) => turn > 0 && swingAngle > 1e-9 ? rotate(v, swingAxis, swingAngle) : v;
  const spine = upright.map((point) => add(pelvis, carry(sub(point, pelvis))));
  const chest = spine.at(-1)!;
  const lateral = carry(turnedLine);
  const face = carry(rotate([0, -Math.sin(upper), Math.cos(upper)], chestAxis, angle));
  // The head stays in line with the upper back, chin a little lifted.
  const crown = rotate(carry(chestAxis), cross(face, chestAxis), -radians(12) * fold);
  // The pelvis rolls part of the way with the chest, about its own axis.
  const pelvisAxis = unit(sub(spine[1], spine[0]));
  const hipLine = rotate([1, 0, 0], pelvisAxis, front * deep.roll * turn);
  const pose = body((side: Side): Half => {
    // The shoulder blades slide a little toward the ears as the arms reach for the floor.
    const shoulder = add(add(chest, scale(lateral, side * front * stance.shoulderHalfWidth)), scale(carry(chestAxis), .5 * fold));
    // As the trunk leans, the arms hang a little forward, clear of the front knee.
    const ahead = Math.min(1, lean / deep.step.lean);
    const hanging = blendLimb(hangingArm(shoulder, side), linked(shoulder, [side * .12, -1, .3], [side * .05, -1, .5], lengths.upper, lengths.fore), ahead);
    const floorHand = side === front ? frontHand : backHand;
    let wrist = add(scale(hanging[2], 1 - fold), scale(floorHand, fold));
    // The elbow stays softly bent on the way, never snapping straight.
    const span0 = sub(wrist, shoulder);
    wrist = along(shoulder, span0, Math.min(Math.hypot(...span0), lengths.upper + lengths.fore - .15));
    let arm = reach(shoulder, wrist, [side * (side === front ? lerp(.5, 2.2, span(fold, .5, 1)) : .5), .1, -1], lengths.upper, lengths.fore);
    if (side === front && turn > 0) {
      // The front-side hand lifts off the floor, passes in front of the knee with the elbow bent,
      // and opens to the ceiling along the turned shoulder line.
      const forwardOf = add(shoulder, [side * 15, -1, 19]);
      const top = along(shoulder, add(lateral, [0, .1, -.05]), lengths.upper + lengths.fore - .2);
      const hand = add(add(scale(wrist, (1 - swing) ** 2), scale(forwardOf, 2 * swing * (1 - swing))), scale(top, swing ** 2));
      arm = reach(shoulder, hand, slerp([side * 2.2, .1, -1], [side, .7, -1.6], span(swing, 0, .75)), lengths.upper, lengths.fore);
    }
    const hip = add(pelvis, scale(hipLine, side * stance.hipHalfWidth));
    // The knee stays over the foot while the pelvis shifts inside the front leg.
    return { arm, ...side === front ? frontLeg(side, hip, .12 * fold) : backLeg(hip, foot) };
  }, spine, crown, face, [], pelvis);
  pose.floor = true;
  const frontIndex = front < 0 ? 0 : 1;
  const hint: [HandMode, HandMode] = ['hang', 'hang'];
  if (fold >= 1) hint[1 - frontIndex] = 'floor';
  if (fold >= 1 && turn <= 0) hint[frontIndex] = 'floor';
  pose.hands = hint;
  pose.handAims = pose.halves.map(({ arm }, i): HandAim => {
    const side: Side = i === 0 ? -1 : 1;
    const forearm = unit(sub(arm[2], arm[1]));
    const lifting = i === frontIndex && turn > 0;
    // Near the floor the fingertips stay down while the palm lowers onto them or peels off.
    const height = arm[2][1] - handSize.palmFace;
    const drop = Math.min(1.05, Math.max(0, height / (handSize.fingertip - 1) * .8));
    const tilt = drop < .8 ? Math.asin(drop) : Math.asin(.8) + (drop - .8) / .6;
    const dip = lifting ? .8 * Math.tanh(tilt / .8) : tilt;
    const floor: HandAim = { fingers: [0, -Math.sin(dip), Math.cos(dip)], palm: [0, -Math.cos(dip), -Math.sin(dip)] };
    // Reaching up, the palm faces the way the chest faces.
    const free: HandAim = { fingers: forearm, palm: lifting ? slerp([0, -.5, -1], face, swing) : slerp([-side, 0, 0], [0, 0, -1], .5 * Math.min(1, lean / deep.step.lean)) };
    return slerpAim(floor, free, lifting ? span(swing, 0, .46) : span(height, 4, 50));
  }) as [HandAim, HandAim];
  applyBackFoot(pose, back, foot);
  // Felt at the front of the back hip and through the upper back as the chest turns.
  pose.effort = turn > .5 ? add(chest, scale(unit(sub(chest, pelvis)), -12)) : add(pose.halves[back < 0 ? 0 : 1].leg[0], [0, -4, 7]);
  return pose;
}

function greatestSide(front: Side, u: number): Pose {
  const fold = span(u, .195, .36) * (1 - span(u, .689, .852));
  const turn = span(u, .355, .525) * (1 - span(u, .545, .715));
  const swing = cruise((u - .354) / .187) * (1 - cruise((u - .531) / .183));
  // The hips move inside the front leg only while the hands share the weight.
  const aside = span(u, .33, .4) * (1 - span(u, .65, .72));
  const still = { front, fold: 0, turn: 0, swing: 0 };
  const start: Vec = [front * deep.step.settled[0], deep.step.settled[1], deep.step.settled[2]];
  const stepped = stepBack({ front, ...deep.step, start }, (pelvis, foot, lean) => greatestPose({ ...still, pelvis, foot, lean }), stepTime(u, greatestSeconds));
  const lowered: Vec = [front * (deep.pelvis[0] - deep.aside * aside), deep.pelvis[1], deep.pelvis[2]];
  const pelvis = add(stepped.pelvis, scale(sub(lowered, start), fold));
  // The heel presses back as the hands take some of the weight.
  const foot = aside > 0 ? backFoot(front, deep.step.ball, lerp(deep.step.theta, longHeel, aside)) : stepped.foot;
  return greatestPose({ front, pelvis, foot, lean: stepped.lean, fold, turn, swing });
}

export function worldsGreatestStretch(p: number): Pose {
  return p < .5 ? greatestSide(-1, p * 2) : greatestSide(1, p * 2 - 1);
}
