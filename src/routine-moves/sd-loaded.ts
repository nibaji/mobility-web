// Standing dynamic moves with a load or a deep squat (registered in standing-dynamic.ts): the
// kettlebell swing, deep squat hip rotation, prying squat with weight shifts and plate around the
// world. Centimetres, y up, the standing figure faces +z, `halves[0]` (side -1) is its right.
import { add, along, forward, lengths, linked, midpoint, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { HandAim, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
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

// Deep squat hip rotation: in a deep squat with the feet wide and turned out, one hip at a time turns
// inward until that knee rests on the floor in front of the midline, then the knee comes back up
// over the foot; first the left, then the right. The other foot stays flat. The knee can only reach
// the floor with the shin almost level, further than an ankle tips, so the foot of the moving leg
// rolls onto its inner edge, which stays where it was planted. The pelvis turns a little toward the
// other side and moves forward and slightly up to follow the knee; the hands counterbalance in front.
export const hipDrop = {
  footX: 27, toeOut: 24 * deg, hip: [0, 28, -15] as Vec, lean: 34 * deg,
  /** Pelvis travel with the knee down: away from the moving side, up and forward. */
  travel: [5, 4.5, 9] as Vec, yaw: 20 * deg, upright: 10 * deg,
  /** Turn of the knee about the hip-ankle line that brings it to the floor, and the roll of the foot. */
  turn: 71 * deg, roll: 58 * deg,
  /** Half the width of the sole at its inner edge, about which the foot rolls. */
  edge: 4.6,
};

/** How far each knee is lowered, 0..1, as [right, left]. Only one leaves its place at a time. */
export const kneeDrop = (p: number): [number, number] => [
  span(p, .5, .63) * (1 - span(p, .7, .83)), span(p, .16, .29) * (1 - span(p, .36, .49))];

export function deepSquatHipRotation(p: number): Pose {
  const depth = span(p, 0, .14) * (1 - span(p, .86, 1));
  const drops = kneeDrop(p);
  const toward = drops[1] - drops[0], amount = Math.abs(toward);
  const back = span(depth, 0, .8), down = span(depth, .1, 1);
  const hip = add([0, 88 + (hipDrop.hip[1] - 88) * down, hipDrop.hip[2] * back],
    [-toward * hipDrop.travel[0], amount * hipDrop.travel[1], amount * hipDrop.travel[2]]);
  const lean = hipDrop.lean * span(depth, 0, .9) - hipDrop.upright * amount;
  const pelvis = frame(up, rotate(forward, up, -toward * hipDrop.yaw));
  const chestAhead = rotate(forward, up, -toward * hipDrop.yaw * .6);
  const axis = unit(add(scale(up, Math.cos(lean)), scale(chestAhead, Math.sin(lean))));
  const chest = along(hip, axis, lengths.trunk);
  const f = frame(axis, chestAhead);
  const legs = ([-1, 1] as const).map((side, i) => {
    const planted = foot(side, hipDrop.footX, hipDrop.toeOut);
    const heading = unit([planted.toe[0] - planted.ankle[0], 0, planted.toe[2] - planted.ankle[2]]);
    const medial: Vec = [-side * heading[2], 0, side * heading[0]];
    const roll = hipDrop.roll * drops[i];
    // The ankle swings over the inner edge of the sole, which stays on the floor.
    const { ankleHeight } = stance;
    const inward = hipDrop.edge * (1 - Math.cos(roll)) + ankleHeight * Math.sin(roll);
    const height = ankleHeight * Math.cos(roll) + hipDrop.edge * Math.sin(roll);
    const ankle = add([planted.ankle[0], height, planted.ankle[2]], scale(medial, inward));
    const hipJoint = at(hip, pelvis, [side * stance.hipHalfWidth, 0, 0]);
    const bend = rotate(heading, sub(ankle, hipJoint), side * hipDrop.turn * drops[i]);
    const sole = add(scale(up, -Math.cos(roll)), scale(medial, -Math.sin(roll)));
    return { leg: reach(hipJoint, ankle, bend, lengths.thigh, lengths.shin), foot: along(ankle, heading, stance.footLength), heading, sole };
  });
  const moving = drops.map((drop) => drop > 0);
  const pose = assemble({
    spine: [hip, midpoint(hip, chest), chest], chest: f, head: headOn(f, 26 * deg * depth), hands: ['wrap', 'wrap'],
    feet: [moving[0] ? 'free' : 'flat', moving[1] ? 'free' : 'flat'],
    legs: (side) => legs[side < 0 ? 0 : 1],
    arms: (side, shoulder) => prayer(side, shoulder, chest, f).arm,
    handAims: (side, arm) => prayer(side, arm[0], chest, f).aim,
    footAims: [moving[0] ? legs[0].heading : undefined, moving[1] ? legs[1].heading : undefined],
  });
  pose.soleAims = [moving[0] ? legs[0].sole : undefined, moving[1] ? legs[1].sole : undefined];
  return pose;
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
// Plate around the world: a halo. A small plate held at its sides circles close around the head,
// from in front of the face past one ear, behind the neck and past the other ear, once each way.
// The plate tips as it goes: it faces forward in front, lies over beside the head with the hand
// nearer the head higher, and hangs behind the neck with the elbows up. Hips, trunk and head stay still.
//
// The path is a short Fourier series in the angle t around the head (0 in front, a quarter turn at
// the figure's left), in centimetres from the point between the shoulders. The coefficients came
// from a search that kept the plate, hands and forearms clear of the head, neck and shoulders and
// the elbows and wrists within range. The left arm mirrors the right arm at -t.
export const halo = {
  /** A 24 cm plate, about 2.5 kg. A 45 cm plate cannot pass the head and shoulders on these arms. */
  radius: 12, grip: 13.8, wristBack: 4.5,
  // TABLE
  /** Plate centre: x as [sin t, sin 3t]; y and z as [1, cos t, cos 2t]. */
  x: [11.965, -5.936], y: [16.218, 5.156, -5.821], z: [2.529, 28.229, 5.501],
  /** Plate attitude in radians: pitch as [1, cos t, cos 2t]; yaw and roll as [sin t, sin 2t]. */
  pitch: [2.553, -1.653, -.246], yaw: [-.648, -.052], roll: [-.619, -.538],
  /** Direction the right elbow points, as [1, cos t, sin t, cos 2t, sin 2t] for x, y and z. */
  elbow: [[-1.746, 1.412, -2.263, -2.525, -.664],
    [.631, -7.172, 2.943, 3.162, .727],
    [.078, -1.592, -1.703, -1.502, .49]],
  /** Lift of the right shoulder as [1, cos t, sin t]. */
  lift: [.344, -.067, .359],
  // END
};

const series = (weights: readonly number[], terms: readonly number[]) => weights.reduce((sum, weight, i) => sum + weight * terms[i], 0);

/** Angle around the head: once toward the figure's left first, then once the other way. */
export const haloAngle = (p: number) => 2 * Math.PI * (p < .5 ? ramped(p, .01, .49, .1) : -ramped(p, .51, .99, .1));

/** Plate centre (from the chest point), the direction from the right hand to the left, and the face the fingers point along. */
export function haloPlate(t: number) {
  const even = [1, Math.cos(t), Math.cos(2 * t)], odd = [Math.sin(t), Math.sin(2 * t)];
  const centre: Vec = [series(halo.x, [Math.sin(t), Math.sin(3 * t)]), series(halo.y, even), series(halo.z, even)];
  const pitch = series(halo.pitch, even), yaw = series(halo.yaw, odd), roll = series(halo.roll, odd);
  const lateral = rotate([Math.cos(roll), Math.sin(roll), 0], up, yaw);
  const normal = across(rotate([0, Math.sin(pitch), Math.cos(pitch)], up, yaw), lateral);
  return { centre, lateral, normal };
}

export function plateAroundTheWorld(p: number): Pose {
  const t = haloAngle(p);
  const hip: Vec = [0, stance.ankleHeight + 82.6, 0];
  const body = trunk(hip, 0);
  const { centre, lateral, normal } = haloPlate(t);
  const plate = add(body.chest, centre);
  const pose = assemble({
    spine: body.spine, chest: body.frame, head: up, hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, 13, .15);
      return { leg: plantedLeg(at(hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side, shoulder) => {
      const own = -side * t;
      const terms = [1, Math.cos(own), Math.sin(own), Math.cos(2 * own), Math.sin(2 * own)];
      const [x, y, z] = halo.elbow.map((weights) => series(weights, terms));
      const wrist = add(plate, add(scale(lateral, side * halo.grip), scale(normal, -halo.wristBack)));
      return reach(add(shoulder, [0, series(halo.lift, terms), 0]), wrist, [-side * x, y, z], lengths.upper, lengths.fore);
    },
    // The plate's edge lies in the palms, and the fingers point across it.
    handAims: (side) => ({ fingers: normal, palm: scale(lateral, -side) }),
  });
  pose.held = { kind: 'plate', center: plate, normal, radius: halo.radius };
  return pose;
}
