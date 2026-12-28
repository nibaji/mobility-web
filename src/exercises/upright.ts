import { add, along, bilateral, body, down, forward, lengths, linked, mix, pulse, reach, smooth, sub, up } from './rig.ts';
import type { Half, HandAim, HandShape, Pose, Side, Vec } from './rig.ts';
import { aimHand, isRight, mixWrist, readHand } from './hand-aim.ts';
import { handSize } from '../three/hand.ts';

// The side view uses these dimensions to show surface contact at the padded forearm and hand.
export const wallDepth = 24;
export const sideDepthScale = 1.18;
export const elbowRadius = 5;
export const handRadius = 3.3;
const wallElbowDepth = wallDepth - elbowRadius / sideDepthScale;
const wallHandDepth = wallDepth - handRadius / sideDepthScale;

function levelFoot(ankle: Vec, x: number, z: number): Vec {
  const span = Math.hypot(x, z);
  const nx = span < .5 ? 0 : x / span;
  const nz = span < .5 ? 1 : z / span;
  const drop = Math.min(2.2, Math.max(0, ankle[1] - 1));
  const reach = Math.sqrt(Math.max(1, 15 * 15 - drop * drop));
  return [ankle[0] + nx * reach, ankle[1] - drop, ankle[2] + nz * reach];
}

export const ballOfFoot = 10;

function heelToeFoot(rock: number): { ankle: Vec; toes: Vec; contact: Vec } {
  // Constant foot vector from ankle [0,6,0] to toes [0,3,15] (length sqrt(234)).
  if (rock < 0) {
    // The rearfoot turns about the ball of the foot; the rendered toes stay flat.
    const theta = -rock;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const turn = (y: number, z: number): Vec => [0, (ballOfFoot - z) * sin + y * cos, ballOfFoot + (z - ballOfFoot) * cos + y * sin];
    return { ankle: turn(6, 0), toes: turn(3, 15), contact: [0, 0, ballOfFoot] };
  }
  const theta = rock;
  return {
    ankle: [0, 3 + 3 * Math.cos(theta), -3 * Math.sin(theta)],
    toes: [0, 3 + 15 * Math.sin(theta), 15 * Math.cos(theta)],
    contact: [0, 0, -3.8],
  };
}

// Rail wrists sit just above the bar and behind it, so the palm rests on top and the fingers
// curl down over the far edge. The elbow keeps a relaxed bend as the body shifts and rocks.
export const sideRailHand: Vec = [-34, 108, 19.5];
export const frontRailHand = (side: Side): Vec => [18 * side, 108, 35.5];
const railGrip: HandShape = { knuckles: .75, fingers: .7, thumbIn: .25 };
// Hanging fingers are never quite straight.
const relaxed: HandShape = { knuckles: .25, fingers: .4 };
// Wall slide: the hand starts at shoulder height with the elbow bent about 80 degrees and
// slides up until the elbow is almost straight and the arm is about 130 degrees overhead.
const wallSlideLow = 141;
const wallSlideHigh = 178.5;
// The palm and fingers lie flat on the wall.
const wallPalmDepth = wallDepth - handSize.palmFace;
const singleSlideStance = wallPalmDepth - 42;
// The forearm slide stands where the shoulders stay a little behind the chest.
const forearmSlideStance = wallElbowDepth - Math.sqrt(lengths.upper ** 2 - 12 ** 2 - 3 ** 2) + 2;
// Wand-assisted external rotation: how far each forearm turns about its upper arm.
const wandTurn = .95;
// Neck turn to each side, about 65 degrees.
const neckTurn = 1.13;
// Sideways pelvis travel that carries body weight over the supporting foot.
const stanceShift = 10.5;
const standingHeight = 83.6;
// A wave that peaks at `high` a quarter of the way round and `-low` at three quarters,
// with no change of speed where it crosses zero.
const wave = (cycle: number, high: number, low: number) => {
  const s = Math.sin(cycle);
  return (high + low) / 2 * s + (high - low) / 2 * s * s;
};
// One-arm slide: which way each elbow points with the hand on the hip and on the wall, and how the hand lies there.
const hipElbow = (side: Side): Vec => [side, 0, -.5];
const wallElbow = (side: Side): Vec => [side * .1, -1, .12];
const palmOnHip = (side: Side): HandAim => ({ fingers: [0, -.6, .8], palm: [-side, 0, 0] });
const palmOnWall: HandAim = { fingers: up, palm: forward };
// Forward and back leg swing: hip angles at the two ends (34 degrees in front, 20 behind) and the share of
// the swing each pass takes. A longer pass takes longer, by the square root as in a pendulum, so the leg turns
// round at each end with the same pull on both sides and never stops or snaps.
// It starts and ends at the thigh's slight forward angle in soft-kneed standing.
const swingFront = .6, swingBack = -.35, swingRest = .096;
const passes = [swingFront - swingRest, swingFront - swingBack, swingRest - swingBack].map(Math.sqrt);
const passTotal = passes.reduce((sum, pass) => sum + pass, 0);
function pendulum(t: number) {
  const ends = [swingRest, swingFront, swingBack, swingRest];
  let start = 0;
  for (const [k, pass] of passes.entries()) {
    const share = pass / passTotal;
    if (t <= start + share || k === 2) return ends[k] + (ends[k + 1] - ends[k]) * (1 - Math.cos(Math.PI * Math.min(1, (t - start) / share))) / 2;
    start += share;
  }
  return swingRest;
}
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function upright(id: number, p: number): Pose {
  const cycle = 2 * Math.PI * p;
  const pulseAmount = pulse(p);
  const local = p < .5 ? p * 2 : (p - .5) * 2;
  // +1 is the figure's left. The side rail stands at -1; drills 16 and 17 face a rail and use both hands.
  const sideMoving: Side = id === 16 || id === 17 ? (p < .5 ? 1 : -1) : (p < .5 ? -1 : 1);
  const singleLeg = id >= 15 && id <= 17;
  // Shift the weight first, then move the free leg, then shift back to both feet.
  const weight = singleLeg ? smooth(Math.min(1, local / .2, (1 - local) / .2)) : 0;
  const move = clamp01((local - .12) / .76);
  const gateOpening = .9 * smooth(clamp01((move - .2) / .35)) * smooth(clamp01((1 - move) / .35));
  const swing = id === 16
    ? -Math.sin(move * 2 * Math.PI) * Math.sin(move * Math.PI)
    : 0;
  const frontRail = id === 16 || id === 17;
  const standingSupport = singleLeg || id === 19;
  const seated = id === 2 || id === 3 || id === 18;
  // Heel and toe raise: the weight moves over the balls of the feet (or the heels) first, then
  // the heels rise until the rearfoot turns 40 degrees, or the toes rise 17 degrees.
  const half = Math.min(local, 1 - local);
  const heels = p < .5;
  const carried = id === 19 ? smooth(Math.min(1, half / .2)) : 0;
  const raised = id === 19 ? smooth(clamp01((half - .1) / .36)) : 0;
  const rock = raised * (heels ? -.7 : .3);
  const { ankle: rotatingAnkle, toes: rotatingToes, contact: rockContact } = heelToeFoot(rock);
  // Stand far enough from the wall that a one-arm slide can keep a soft elbow.
  const placeZ = id === 7 ? singleSlideStance : id === 8 ? forearmSlideStance : 0;
  const shiftX = -sideMoving * stanceShift * weight;
  const lean = carried * (heels ? 10 : -4.5) - carried * rotatingAnkle[2];
  const hipCenter: Vec = seated ? [0, 51, -13] : [
    shiftX,
    rotatingAnkle[1] + Math.sqrt(standingHeight ** 2 - shiftX ** 2 - lean ** 2),
    rotatingAnkle[2] + lean + placeZ,
  ];

  const chest = add(hipCenter, [0, 51, 0]);
  // Looking down and up tips the crown and the face through the same angle, so they stay at right angles.
  const nod = id === 2 ? wave(cycle, .75, .44) : 0;
  const crownDirection: Vec = id === 2 ? [0, Math.cos(nod), Math.sin(nod)] : up;
  const face: Vec = id === 3
    ? [Math.sin(neckTurn * Math.sin(cycle)), 0, Math.cos(neckTurn * Math.sin(cycle))]
    : id === 2
      ? [0, -Math.sin(nod), Math.cos(nod)]
      : forward;
  const contact: Vec[] = [];
  let circling: { toes: Vec; sole: Vec } | undefined;
  let handAims: [HandAim, HandAim] | undefined;

  const pose = body((side): Half => {
    const hip = add(hipCenter, [side * 10, 0, 0]);
    const roll = (id === 4 || id === 5) ? smooth(Math.min(1, p * 8, (1 - p) * 8)) : 0;
    // Shoulders lift much further than they can press down.
    const rollY = roll * wave(cycle, 5.5, 1.5);
    let shoulder = add(chest, [
      13 * side,
      rollY,
      roll * 2 * (1 - Math.cos(cycle)) * (id === 4 ? 1 : -1),
    ]);
    // Hanging arms angle out just enough for the hands to pass beside the thighs.
    let arm = linked(shoulder, [side * .13, -1, 0], [side * .17, -1, .06], lengths.upper, lengths.fore);

    if (id === 6) {
      // Elbows stay by the sides, just in front of the ribs so the forearm that turns in
      // clears the belly, bent to a right angle, with both hands on the stick.
      // The working forearm turns outward and the guiding forearm turns in by the same
      // angle, so the hands keep their spacing on the stick.
      const { sign, amount } = bilateral(p);
      const turn = wandTurn * amount * (side === sign ? 1 : -1);
      arm = linked(shoulder, [side * .12, -1, .07], [side * Math.sin(turn), 0, Math.cos(turn)], lengths.upper, lengths.fore);
    }
    if (id === 7) {
      // The next hand reaches the wall before the other leaves, so contact never drops.
      const span = (t: number, start: number, end: number) => smooth(clamp01((t - start) / (end - start)));
      const low = wallSlideLow;
      const high = wallSlideHigh;
      let slide: number;
      let presence: number;
      if (side === -1) {
        slide = p < .44 ? pulse(p / .44) : 0;
        presence = p < .56 ? 1
          : p < .72 ? 1 - span(p, .56, .72)
          : p < .87 ? span(p, .72, .87)
          : 1;
      } else {
        presence = p < .40 ? 0
          : p < .56 ? span(p, .40, .56)
          : p < .87 ? 1
          : 1 - span(p, .87, 1);
        slide = p > .58 && p < .84 ? pulse((p - .58) / .26) : 0;
      }
      const onWall: Vec = [12 * side, low + (high - low) * slide, wallPalmDepth];
      const atHip: Vec = [16 * side, 98, placeZ];
      // Between hip and wall the hand swings a little outward, so the forearm travels straight ahead.
      const target = add(mix(atHip, onWall, presence), [side * 7 * Math.sin(Math.PI * presence), 0, 0]);
      // The shoulder blade turns up with the arm.
      shoulder = add(shoulder, [0, 3 * slide, 0]);
      // The elbow points out while the hand rests on the hip, and down on the wall.
      arm = reach(shoulder, target, mix(hipElbow(side), wallElbow(side), smooth(presence)), lengths.upper, lengths.fore);
      const turned = smooth(clamp01(presence * 1.15));
      const aim = presence === 1 ? palmOnWall : aimHand(arm, isRight(side), mixWrist(
        readHand(reach(shoulder, atHip, hipElbow(side), lengths.upper, lengths.fore), isRight(side), palmOnHip(side)),
        readHand(reach(shoulder, [12 * side, low, wallPalmDepth], wallElbow(side), lengths.upper, lengths.fore), isRight(side), palmOnWall),
        turned,
      ));
      handAims = side === -1 ? [aim, aim] : [handAims![0], aim];
      if (presence === 1) contact.push([arm[2][0], arm[2][1], wallDepth]);
    }
    if (id === 8) {
      // Keep the forearm on its vertical wall track. Allow the shoulder girdle
      // to elevate and glide as the fixed-length upper arm passes horizontal.
      const rise = -12 + 31 * pulseAmount;
      const outward = 3 + 2 * pulseAmount;
      const depth = Math.sqrt(lengths.upper ** 2 - rise ** 2 - outward ** 2);
      shoulder = [side * (13 + pulseAmount), chest[1] + 3 * pulseAmount, wallElbowDepth - depth];
      const elbow: Vec = [shoulder[0] + side * outward, shoulder[1] + rise, wallElbowDepth];
      const forearmDepth = wallHandDepth - wallElbowDepth;
      arm = [shoulder, elbow, [elbow[0], elbow[1] + Math.sqrt(lengths.fore ** 2 - forearmDepth ** 2), wallHandDepth]];
      contact.push([elbow[0], elbow[1], wallDepth], [arm[2][0], arm[2][1], wallDepth]);
    }
    if (frontRail) {
      arm = reach(shoulder, frontRailHand(side), [side, -1, -.3], lengths.upper, lengths.fore);
      contact.push(arm[2]);
    } else if (standingSupport && side === -1) {
      arm = reach(shoulder, sideRailHand, [-.6, -1, -.3], lengths.upper, lengths.fore);
      contact.push(arm[2]);
    } else if (standingSupport) {
      // The free hand hangs clear of the thigh.
      arm = linked(shoulder, [.2, -1, 0], [.18, -1, .06], lengths.upper, lengths.fore);
    }

    let ankle = add(rotatingAnkle, [10 * side, 0, placeZ]);
    let leg = reach(hip, ankle, [0, 0, 1], 43, 41);
    let foot = id === 19 ? add(rotatingToes, [10 * side, 0, 0]) : along(ankle, [0, -.17, 1], 15);

    if (seated) {
      if (id === 18) {
        const restingAnkle: Vec = [10 * side, 6, 41];
        leg = reach(hip, restingAnkle, [0, 1, 1], 43, 41);
        ankle = leg[2];
        foot = along(ankle, [0, -.2, 1], 15);
      } else {
        leg = linked(hip, [0, -.1, 1], [0, -1, 0], 43, 41);
        ankle = leg[2];
        foot = along(ankle, [0, -.17, 1], 15);
      }
    }

    if (singleLeg && side === sideMoving) {
      const ramp = id === 15 ? .2 : id === 16 ? .15 : .25;
      const lifted = smooth(Math.min(1, move / ramp, (1 - move) / ramp));
      // Abducting by this much keeps the free foot under its own side while the pelvis is shifted.
      const base = Math.atan(-shiftX / standingHeight);
      const legDirection = (sideways: number, forwardAngle: number): Vec => [
        Math.sin(sideways),
        -Math.cos(sideways) * Math.cos(forwardAngle),
        Math.cos(sideways) * Math.sin(forwardAngle),
      ];
      let swung: Half['leg'];
      if (id === 15) {
        // The thigh swings like a pendulum over a soft knee, which opens a little toward the front.
        const hipAngle = pendulum(move);
        const kneeBend = .48 - .2 * smooth(clamp01(hipAngle / swingFront));
        swung = linked(hip, legDirection(base, hipAngle), legDirection(base, hipAngle - kneeBend), 43, 41);
      } else if (id === 16) {
        // A pendulum from the hip: the shin follows the thigh, a little bent, passing in front.
        const abduction = base + side * swing * .6;
        const inFront = .08 + .39 * smooth(Math.min(1, move / .12, Math.max(0, .8 - move) / .25));
        swung = linked(hip, legDirection(abduction, inFront), legDirection(abduction, inFront - .24), 43, 41);
      } else {
        // Lift the knee in front, open the hip while it is up, then lower and close together.
        const yaw = side * gateOpening;
        const flex = 1.35 * smooth(Math.min(1, move / .4, (1 - move) / .4));
        const tDir: Vec = [Math.sin(yaw) * Math.sin(flex) + Math.sin(base), -Math.cos(flex), Math.cos(yaw) * Math.sin(flex)];
        const kneeAim: Vec = [Math.sin(yaw), 0, Math.cos(yaw) * Math.max(0, Math.sin(flex))];
        const sDir: Vec = [kneeAim[0] * .08 + Math.sin(base), -1, kneeAim[2] * .08];
        swung = linked(hip, tDir, sDir, 43, 41);
      }
      const rise = id === 15 ? 0 : id === 16 ? 3 : 4;
      const target = add(mix(ankle, swung[2], lifted), [0, rise * lifted, 0]);
      leg = reach(hip, target, mix(sub(leg[1], hip), sub(swung[1], hip), lifted), 43, 41);
      ankle = leg[2];
      // The open-gate foot turns out with the hip; the swings keep it facing forward.
      const turnOut = id === 17 ? side * gateOpening : 0;
      foot = lifted === 0 ? along(ankle, [0, -.17, 1], 15) : levelFoot(ankle, Math.sin(turnOut), Math.cos(turnOut));
    } else if (!(id === 18 && side === sideMoving)) {
      const contactPoint: Vec = id === 19 ? rockContact : [0, 0, ankle[2]];
      contact.push(add(contactPoint, [side * 10, 0, 0]));
    }

    if (id === 18 && side === sideMoving) {
      const lift = smooth(Math.min(1, local / .14, (1 - local) / .14));
      const u = Math.max(0, Math.min(1, (local - .14) / .72));
      const circle = u <= .5
        ? 2 * Math.PI * smooth(u * 2)
        : 2 * Math.PI * (1 - smooth((u - .5) * 2));
      const radius = lift * 10;
      const elevatedAnkle = mix([10 * side, 6, 41], [10 * side, 15, 49], lift);
      leg = reach(hip, elevatedAnkle, [0, 1, 1], 43, 41);
      ankle = leg[2];
      // The toes travel a little further out than in. The sole turns in with the toes and out with them, as an ankle does.
      const sideways = Math.sin(circle) * side;
      const footDir = mix([0, 0, 1], [side * (.04 + .54 * sideways) * radius / 10, (.31 - Math.cos(circle) * .53) * radius / 10, 1], lift);
      // The toe point sits below the ankle, so its line drops a little more than the sole does.
      foot = along(ankle, add(footDir, [0, -.2, 0]), 15);
      const roll = (sideways < 0 ? -.35 : -.15) * sideways * lift;
      circling = { toes: footDir, sole: [-side * Math.sin(roll), -Math.cos(roll), 0] };
    }

    if (seated) {
      const thigh = mix(hip, leg[1], .44);
      // Elbows hang close to the ribs so the wrists stay in line with the forearms.
      arm = reach(shoulder, add(thigh, [0, 9.25, 0]), [side * .3, -1, -.5], lengths.upper, lengths.fore);
      contact.push([arm[2][0], arm[2][1] - 1.8, arm[2][2] + 3]);
    }
    return { arm, leg, foot };
  }, [hipCenter, chest], crownDirection, face, contact, chest);

  if (id === 2 || id === 3) pose.effort = along(chest, crownDirection, 9);
  else if (id === 6) pose.effort = pose.halves[p < .5 ? 0 : 1].arm[0];
  else if (id === 7) pose.effort = pose.halves[p < .5 ? 0 : 1].arm[0];
  else if (id >= 15 && id <= 17) pose.effort = pose.halves[sideMoving === -1 ? 0 : 1].leg[0];
  else if (id === 18) pose.effort = pose.halves[sideMoving === -1 ? 0 : 1].leg[2];
  else if (id === 19) pose.effort = add(pose.halves[0].leg[1], [0, -20, 0]);

  if (handAims) {
    pose.hands = ['hang', 'hang'];
    pose.handAims = handAims;
  }
  if (circling) {
    // The hands stay on the thighs, in line with them.
    const working = sideMoving === -1 ? 0 : 1;
    pose.hands = ['hang', 'hang'];
    pose.handAims = pose.halves.map(({ leg }): HandAim => ({ fingers: sub(leg[1], leg[0]), palm: down })) as [HandAim, HandAim];
    pose.feet = working ? ['flat', 'free'] : ['free', 'flat'];
    pose.footAims = working ? [undefined, circling.toes] : [circling.toes, undefined];
    pose.soleAims = working ? [undefined, circling.sole] : [circling.sole, undefined];
  }
  if (id === 4 || id === 5) pose.handShapes = [relaxed, relaxed];
  if (standingSupport) pose.handShapes = [railGrip, frontRail ? railGrip : relaxed];
  if (id === 6) pose.wand = [pose.halves[0].arm[2], pose.halves[1].arm[2]];
  if (id === 7 || id === 8) pose.prop = 'wall';
  if (seated) pose.prop = 'chair';
  if (standingSupport) pose.prop = frontRail ? 'frontRail' : 'rail';
  return pose;
}
