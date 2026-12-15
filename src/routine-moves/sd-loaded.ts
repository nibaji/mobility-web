// Standing dynamic moves with a load or a deep squat (registered in standing-dynamic.ts): the
// kettlebell swing, deep squat hip rotation, prying squat with weight shifts and plate around the
// world. Centimetres, y up, the standing figure faces +z, `halves[0]` (side -1) is its right.
import { add, along, forward, lengths, linked, midpoint, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { HandAim, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { heldSize } from '../three/equipment.ts';
import { slerp as slerpDir, span, stance } from './common.ts';
import { across, assemble, at, foot, frame, plantedLeg, rotate } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';
import { ramped } from './sd-simple.ts';

const deg = Math.PI / 180;

/** A straight spine from the hip centre, leaning forward `lean` radians and sideways `tilt` radians (toward +x). */
function trunk(hip: Vec, lean: number, tilt = 0) {
  const axis = rotate([0, Math.cos(lean), Math.sin(lean)], forward, -tilt);
  const chest = along(hip, axis, lengths.trunk);
  return { spine: [hip, midpoint(hip, chest), chest] as Vec[], chest, frame: frame(axis, forward) };
}

/** The head in line with the trunk, extended `lift` radians so the eyes look ahead. */
const headOn = (f: Frame, lift: number) => rotate(f.up, f.lat, -lift);

// ---------------------------------------------------------------------------------------------
// Kettlebell swing: one swing from the top. Feet wider than the hips, toes turned out. From
// chest height the bell falls with the body tall; as the forearms reach the hips the hips hinge
// back (shins stay near vertical, back flat, knees soft) and the bell is hiked high between the
// thighs; then the hips drive forward, the body stands tall and the bell floats up to chest
// height on straight arms. A hinge, not a squat: most of the bend is at the hips.
export const swing = {
  footX: 21, toeOut: 18 * deg,
  top: { hipY: 89.1, hipZ: 1.5, lean: -3 * deg, arm: 72 * deg },
  hike: { hipY: 83, hipZ: -23, lean: 54 * deg, arm: -24 * deg },
  // Grip: wrists 4.5 cm either side of the midline; the bell centre lies along the arms beyond the hands.
  wristX: 4.5, bellBeyondWrists: 13.5, armSpan: 54.9,
};

export function swingPhase(p: number) {
  // The bell falls over the first half and rises over the second. The hinge comes late on the way
  // down (after the forearms meet the hips) and leaves early on the way up (the hips drive first).
  const down = p <= .5;
  const travel = down ? span(p, 0, .5) : 1 - span(p, .5, 1);
  const hinge = down ? span(p, .2, .5) : 1 - span(p, .5, .82);
  return { travel, hinge };
}

export function kettlebellSwing(p: number): Pose {
  const { travel, hinge } = swingPhase(p);
  const { top, hike } = swing;
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const hip: Vec = [0, mix(top.hipY, hike.hipY, hinge), mix(top.hipZ, hike.hipZ, hinge)];
  const lean = mix(top.lean, hike.lean, hinge);
  const { spine, frame: chestFrame } = trunk(hip, lean);
  const armAngle = mix(top.arm, hike.arm, travel);
  const direction: Vec = [0, -Math.cos(armAngle), Math.sin(armAngle)];
  const armOf = (shoulder: Vec): Limb => {
    const ahead = add(shoulder, scale(direction, swing.armSpan));
    const side = Math.sign(shoulder[0]);
    const target = along(shoulder, sub([side * swing.wristX, ahead[1], ahead[2]], shoulder), swing.armSpan);
    // Straight arms: the elbow keeps only the 7 degrees of bend that 54.6 cm of reach leaves.
    return reach(shoulder, target, add(scale(direction, -1), [side, 0, 0]), lengths.upper, lengths.fore);
  };
  const pose = assemble({
    spine, chest: chestFrame, head: headOn(chestFrame, 18 * deg * hinge), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, swing.footX, swing.toeOut);
      return { leg: plantedLeg(at(hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (_side, shoulder) => armOf(shoulder),
    handAims: (_side, arm) => {
      const fingers = unit(sub(arm[2], arm[1]));
      // Overhand grip: the palm faces back toward the body as the arm hangs and down as it rises.
      return { fingers, palm: across([0, -fingers[2], fingers[1]], fingers) };
    },
  });
  const wrists = midpoint(pose.halves[0].arm[2], pose.halves[1].arm[2]);
  const along_ = unit(sub(wrists, midpoint(pose.halves[0].arm[0], pose.halves[1].arm[0])));
  pose.held = { kind: 'kettlebell', center: along(wrists, along_, swing.bellBeyondWrists), normal: scale(along_, -1) };
  return pose;
}

// ---------------------------------------------------------------------------------------------
// Deep squats. Feet a little wider than the hips with the toes turned out; in the bottom
// position the thighs sit below parallel, the shins lean about 40 degrees forward over the toes
// with the heels flat, and the trunk leans forward so the weight stays over the middle of the feet.
export const squat = {
  footX: 17, toeOut: 20 * deg,
  stand: { hip: [0, 89.2, 0] as Vec, lean: 0 },
  deep: { hip: [0, 28, -16] as Vec, lean: 36 * deg },
};

interface SquatState {
  depth: number;
  /** Knees tip toward each other (positive) or press outward (negative), radians about the hip-ankle line. */
  knees: number | [number, number];
  /** Sideways shift of the hips (cm toward +x) and extra sinking. */
  shift?: number;
  sink?: number;
}

function squatBody({ depth, knees, shift = 0, sink = 0 }: SquatState) {
  const { stand, deep } = squat;
  const t = depth;
  // The hips travel down and back along a gentle curve: back first, then down.
  const back = span(t, 0, .8), drop = span(t, .1, 1);
  const hip: Vec = [shift, stand.hip[1] + (deep.hip[1] - stand.hip[1]) * drop - sink, stand.hip[2] + (deep.hip[2] - stand.hip[2]) * back];
  const lean = deep.lean * span(t, 0, .9) * (1 + .1 * Math.sin(Math.PI * t));
  const tilt = -shift * .006;
  const body = trunk(hip, lean, tilt);
  const level = frame(rotate(up, forward, -tilt * .5), forward);
  const legs = (side: Side) => {
    const { ankle, toe } = foot(side, squat.footX, squat.toeOut);
    const tip = Array.isArray(knees) ? knees[side < 0 ? 0 : 1] : knees;
    const hipJoint = at(hip, level, [side * stance.hipHalfWidth, 0, 0]);
    const heading = unit([toe[0] - ankle[0], 0, toe[2] - ankle[2]]);
    const axis = sub(ankle, hipJoint);
    // The knee turns about the hip-ankle line: inward for a positive tip.
    const bend = rotate(heading, axis, side * tip);
    return { leg: reach(hipJoint, ankle, bend, lengths.thigh, lengths.shin), foot: toe };
  };
  return { hip, lean, ...body, legs };
}

/** Prayer hands in front of the sternum: wrists together, fingers up and forward, palms pressed. */
function prayer(side: Side, shoulder: Vec, chest: Vec, f: Frame): { arm: Limb; aim: HandAim } {
  const wrist = at(chest, f, [side * 2.6, -17, 19]);
  const arm = reach(shoulder, wrist, at([0, 0, 0], f, [side, -1, -.2]), lengths.upper, lengths.fore);
  const fingers = unit(at([0, 0, 0], f, [0, 1, .35]));
  return { arm, aim: { fingers, palm: across([-side, 0, 0], fingers) } };
}

// Deep squat hip rotation: sink into the deep squat with the hands together at the chest, let both
// knees tip gently toward each other and back out twice, then stand.
export const hipRotation = { inward: 14 * deg };
export function deepSquatHipRotation(p: number): Pose {
  const depth = span(p, 0, .16) * (1 - span(p, .86, 1));
  const tip = (t: number) => Math.sin(Math.PI * t) ** 2;
  const rock = p > .2 && p < .82 ? tip(ramped(p, .2, .82, .1) * 2) : 0;
  const body = squatBody({ depth, knees: hipRotation.inward * rock, sink: 1.5 * rock });
  return assemble({
    spine: body.spine, chest: body.frame, head: headOn(body.frame, 28 * deg * depth), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: body.legs,
    arms: (side, shoulder) => prayer(side, shoulder, body.chest, body.frame).arm,
    handAims: (side, arm) => prayer(side, arm[0], body.chest, body.frame).aim,
  });
}

// Prying squat with weight shifts: in the deep squat the elbows press against the insides of the
// knees with the hands together, prying the knees out; the hips then shift toward one foot,
// sinking into that hip, back through the middle and toward the other foot, then the figure stands.
export const pry = { knees: -9 * deg, shift: 7, sink: 2.5, elbowGap: 8.5, counter: 14 * deg };
export function pryingSquat(p: number): Pose {
  const depth = span(p, 0, .15) * (1 - span(p, .88, 1));
  const prying = span(p, .12, .24) * (1 - span(p, .8, .9));
  // Toward the left foot (+x), back, toward the right foot, back.
  const shiftWave = Math.sin(2 * Math.PI * ramped(p, .26, .8, .1));
  const shift = pry.shift * shiftWave;
  const sink = pry.sink * Math.abs(shiftWave);
  // Each knee turns against the sway so it stays over its foot: the loaded knee would drift out, the other in.
  const knees: [number, number] = [pry.knees * prying - pry.counter * shiftWave, pry.knees * prying + pry.counter * shiftWave];
  const body = squatBody({ depth, knees, shift, sink });
  const legs = ([-1, 1] as const).map((side) => body.legs(side));
  const pose = assemble({
    spine: body.spine, chest: body.frame, head: headOn(body.frame, 28 * deg * depth), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => legs[side < 0 ? 0 : 1],
    arms: (side, shoulder) => pryArm(side, shoulder, body.chest, body.frame, legs[side < 0 ? 0 : 1].leg, prying * depth),
    handAims: (side, arm) => {
      const { aim } = prayer(side, arm[0], body.chest, body.frame);
      return aim;
    },
  });
  return pose;
}

/** The arm of the prying squat: hands together in front of the chest, the elbow pressing on the inside of the knee. */
function pryArm(side: Side, shoulder: Vec, chest: Vec, f: Frame, leg: Limb, amount: number): Limb {
  const relaxed = prayer(side, shoulder, chest, f).arm;
  if (amount === 0) return relaxed;
  // The elbow aims at the inside of the knee: knee radius plus elbow radius medial of the joint, a little above it.
  const inside = add(leg[1], [-side * pry.elbowGap, 2.5, 0]);
  const elbow = along(shoulder, sub(inside, shoulder), lengths.upper);
  const hands = add(chest, [side * 2.8, -11, 13]);
  const pressed: Limb = [shoulder, elbow, along(elbow, sub(hands, elbow), lengths.fore)];
  // Blend the segment directions from the relaxed prayer so lengths hold.
  const upper = slerpDir(sub(relaxed[1], relaxed[0]), sub(pressed[1], pressed[0]), amount);
  const fore = slerpDir(sub(relaxed[2], relaxed[1]), sub(pressed[2], pressed[1]), amount);
  return linked(shoulder, upper, fore, lengths.upper, lengths.fore);
}

// ---------------------------------------------------------------------------------------------
// Plate around the world: the plate is held at its sides in front of the chest, pressed out and
// up, then circled slowly in front of the body (over the head, out to one side, down in front of
// the hips, out to the other side and back up), once each way, and returned to the chest. Hips and
// feet stay still; the trunk leans a few degrees away from the plate to balance it.
export const plateCircle = { centre: [0, 128, 44] as Vec, radius: 20, grip: heldSize.plate.radius * 100 + 1.8, wristBack: 4.5 };

export function platePath(p: number) {
  const out = span(p, 0, .1) * (1 - span(p, .9, 1));
  const way = p < .5 ? 1 : -1;
  const angle = way * 2 * Math.PI * (p < .5 ? ramped(p, .1, .49, .12) : ramped(p, .51, .9, .12));
  const onCircle = add(plateCircle.centre, [plateCircle.radius * Math.sin(angle), plateCircle.radius * Math.cos(angle), 0]);
  return { out, onCircle, angle };
}

export function plateAroundTheWorld(p: number): Pose {
  const { out, onCircle } = platePath(p);
  const hip: Vec = [0, stance.ankleHeight + 82.6, 0];
  const atChest = add(hip, [0, lengths.trunk - 18, 27]);
  const centre = add(atChest, scale(sub(onCircle, atChest), out));
  const tilt = -.1 * (centre[0] / plateCircle.radius) * deg * 30;
  const body = trunk(hip, 2 * deg * out, tilt);
  const wrist = (side: Side): Vec => add(centre, [side * plateCircle.grip, 0, -plateCircle.wristBack]);
  const pose = assemble({
    spine: body.spine, chest: body.frame, head: up, hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, 13, .15);
      return { leg: plantedLeg(at(hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side, shoulder) => reach(shoulder, wrist(side), [side, -1.2, -.4], lengths.upper, lengths.fore),
    handAims: (side, arm) => {
      const fingers = unit(add(sub(arm[2], arm[1]), [0, 0, .4]));
      return { fingers, palm: across([-side, 0, 0], fingers) };
    },
  });
  pose.held = { kind: 'plate', center: centre, normal: forward };
  return pose;
}

