// Standing dynamic moves with a load or a deep squat (registered in standing-dynamic.ts): the
// kettlebell swing, deep squat hip rotation, prying squat with weight shifts and plate around the
// world. Centimetres, y up, the standing figure faces +z, `halves[0]` (side -1) is its right.
import { add, along, forward, lengths, midpoint, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { HandAim, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { slerp as slerpDir, span, stance } from './common.ts';
import { across, assemble, at, foot, frame, plantedLeg, rotate } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';
import { heldSize } from '../three/equipment.ts';
import { handSize } from '../three/hand.ts';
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
// Kettlebell swing: from the bell on the floor just in front of the feet, a hike back and two
// swings to chest height, then the bell goes back to the floor. The hips hinge back (shins near
// vertical, back flat, knees soft) and drive forward; the arms stay straight and only steer.
// Between chest height and the thighs the bell is a free pendulum on the arms, until the forearms
// meet the thighs, which stop it. Each part of the way from the top to the hike is a short cosine
// series. The numbers came from a search over the equations of motion of the body and a 16 kg bell:
// the arms add little to the bell's own swing, and the push of the ground stays under the feet, so
// the hips go back as the bell goes forward.
export const swing = {
  footX: 26, toeOut: 22 * deg,
  top: { hipY: 88.6, hipZ: -2.6, lean: -5.0 * deg, arm: 76.0 * deg },
  hike: { hipY: 81.8, hipZ: -19.5, lean: 55.3 * deg, arm: -31.0 * deg },
  /** Hands on the handle of a bell that stands on the floor. */
  floor: { hipY: 57.6, hipZ: -23.3, lean: 55.6 * deg, arm: 12.2 * deg },
  /** Shape of the way from the top (0) to the hike (1), as weights of the second to fourth cosine. */
  shape: { hipY: [0.0099, -0.007, -0.0075], hipZ: [0.0017, -0.0187, 0.0078], lean: [-0.0772, -0.0097, 0.0065], arm: [-0.0504, 0.0025, 0.001] },
  /** Seconds: hands on the bell, hike, half a swing (top to hike or hike to top), and back to the floor. */
  beat: { set: 1.2, hike: .9, half: 0.717, park: .9, rest: .3 },
  /** Wrists either side of the midline, and the length of the nearly straight arms. */
  wristX: 3.6, armSpan: 54.9,
  /** From the wrist to the handle in the closed fingers, along the fingers and toward the palm, and on to the centre of the bell. */
  grip: [8.2, 3.2], bell: heldSize.kettlebell.grip * 100,
};
type SwingPart = keyof typeof swing.shape;

const swings = 2;
/** Seconds for the whole loop. */
export const swingLoop = () => {
  const { set, hike, half, park, rest } = swing.beat;
  return set + hike + 2 * swings * half + park + rest;
};
/** Seconds at which the first hike ends and the last one begins. */
export const swingSpan = () => {
  const start = swing.beat.set + swing.beat.hike;
  return [start, start + 2 * swings * swing.beat.half] as const;
};

/** Share of the loop at the top of the first swing. */
export const swingTop = () => (swingSpan()[0] + swing.beat.half) / swingLoop();

/** Share of the way from the top to the hike, `u` (0..1) through half a swing; still at both ends. */
function swingShare(part: SwingPart, u: number) {
  const x = Math.PI * u, [c2, c3, c4] = swing.shape[part];
  return (1 - Math.cos(x)) / 2 + c2 * (1 - Math.cos(2 * x)) + c3 * (Math.cos(x) - Math.cos(3 * x)) + c4 * (1 - Math.cos(4 * x));
}

/** Hip height and depth, trunk lean and arm angle (from hanging, positive forward) `t` seconds into the loop. */
export function swingState(t: number): Record<SwingPart, number> {
  const { top, hike, floor, beat } = swing;
  const [start, end] = swingSpan();
  const mix = (at: (part: SwingPart) => number) => ({ hipY: at('hipY'), hipZ: at('hipZ'), lean: at('lean'), arm: at('arm') });
  if (t <= start || t >= end) {
    const lifted = t <= start ? span(t, beat.set, start) : 1 - span(t, end, end + beat.park);
    return mix((part) => floor[part] + (hike[part] - floor[part]) * lifted);
  }
  // Even on the way up and down.
  const u = Math.abs(((t - start) / beat.half) % 2 - 1);
  return mix((part) => top[part] + (hike[part] - top[part]) * swingShare(part, u));
}

export const kettlebellSwing = (p: number): Pose => swingPose(swingState(p * swingLoop()));

const handleGrip = { knuckles: 1.35, fingers: 1.5, thumbIn: .7 };

export function swingPose({ hipY, hipZ, lean, arm: armAngle }: Record<SwingPart, number>): Pose {
  const hip: Vec = [0, hipY, hipZ];
  const { spine, frame: chestFrame } = trunk(hip, lean);
  const direction: Vec = [0, -Math.cos(armAngle), Math.sin(armAngle)];
  // Overhand grip: the palm faces back toward the body as the arm hangs and down as it rises.
  const palm: Vec = [0, -direction[2], direction[1]];
  const pose = assemble({
    spine, chest: chestFrame, head: headOn(chestFrame, 24 * deg * Math.max(0, lean) / swing.hike.lean), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, swing.footX, swing.toeOut);
      return { leg: plantedLeg(at(hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side, shoulder) => {
      const across_ = swing.wristX - stance.shoulderHalfWidth;
      const target = add(shoulder, add([side * across_, 0, 0], scale(direction, Math.sqrt(swing.armSpan ** 2 - across_ ** 2))));
      // Straight arms: the elbow keeps only the 7 degrees of bend that 54.9 cm of reach leaves.
      return reach(shoulder, target, add(scale(direction, -1), [side, 0, 0]), lengths.upper, lengths.fore);
    },
    // Side by side on the handle: the hands stay parallel while the forearms slant in.
    handAims: () => ({ fingers: direction, palm }),
    handShapes: () => handleGrip,
  });
  const wrists = midpoint(pose.halves[0].arm[2], pose.halves[1].arm[2]);
  const handle = add(wrists, add(scale(direction, swing.grip[0]), scale(palm, swing.grip[1])));
  pose.held = { kind: 'kettlebell', center: along(handle, direction, swing.bell), normal: scale(direction, -1) };
  return pose;
}

// ---------------------------------------------------------------------------------------------
// Deep squats. Feet wider than the hips with the toes turned out; in the bottom position the thighs
// sit below parallel, the shins lean forward over the toes with the heels flat, and the trunk leans
// forward so the weight stays over the middle of the feet. A hip bends about 130 degrees, so at the
// bottom the pelvis stays more upright than the chest and the lower back rounds a little.
export const squat = {
  footX: 18.8, toeOut: 21 * deg,
  stand: [0, 89.2, 0] as Vec,
  deep: { hip: [0, 31.2, -20] as Vec, pelvis: 19.4 * deg, chest: 44.6 * deg },
};

/**
 * A spine that bends evenly from the pelvis, leaning `low` radians forward, to the chest, leaning `high`.
 * `pelvisAhead` and `chestAhead` are the directions they face; the whole trunk tips `tilt` radians toward +x.
 */
function bowed(hip: Vec, low: number, high: number, tilt = 0, pelvisAhead: Vec = forward, chestAhead: Vec = pelvisAhead) {
  const segments = 8;
  const axis = (share: number) => {
    const lean = low + (high - low) * share;
    const ahead = slerpDir(pelvisAhead, chestAhead, share);
    return rotate(add(scale(up, Math.cos(lean)), scale(ahead, Math.sin(lean))), forward, -tilt);
  };
  const spine: Vec[] = [hip];
  for (let k = 0; k < segments; k++) spine.push(along(spine[k], axis((k + .5) / segments), lengths.trunk / segments));
  return { spine, chest: spine[segments], frame: frame(axis(1), chestAhead) };
}

interface SquatState {
  depth: number;
  /** Knees tip toward each other (positive) or press outward (negative), radians about the hip-ankle line. */
  knees: [number, number];
  /** Sideways shift of the hips (cm toward +x) and extra sinking. */
  shift?: number;
  sink?: number;
}

function squatBody({ depth, knees, shift = 0, sink = 0 }: SquatState) {
  const { stand, deep } = squat;
  const t = depth;
  // The hips travel down and back along a gentle curve: back first, then down.
  const back = span(t, 0, .8), drop = span(t, .1, 1);
  const hip: Vec = [shift, stand[1] + (deep.hip[1] - stand[1]) * drop - sink, stand[2] + (deep.hip[2] - stand[2]) * back];
  const lean = span(t, 0, .9) * (1 + .1 * Math.sin(Math.PI * t));
  const tilt = -shift * .006;
  const body = bowed(hip, deep.pelvis * lean, deep.chest * lean, tilt);
  const level = frame(rotate(up, forward, -tilt * .5), forward);
  const legs = (side: Side) => {
    const { ankle, toe } = foot(side, squat.footX, squat.toeOut);
    const hipJoint = at(hip, level, [side * stance.hipHalfWidth, 0, 0]);
    const heading = unit([toe[0] - ankle[0], 0, toe[2] - ankle[2]]);
    // The knee turns about the hip-ankle line: inward for a positive tip.
    const bend = rotate(heading, sub(ankle, hipJoint), side * knees[side < 0 ? 0 : 1]);
    return { leg: reach(hipJoint, ankle, bend, lengths.thigh, lengths.shin), foot: toe };
  };
  return { hip, ...body, legs };
}

/** Prayer hands in front of the sternum: wrists together, fingers up and forward, palms pressed. */
function prayer(side: Side, shoulder: Vec, chest: Vec, f: Frame): { arm: Limb; aim: HandAim } {
  const wrist = at(chest, f, [side * handSize.palmFace, -17, 19]);
  const arm = reach(shoulder, wrist, at([0, 0, 0], f, [side, -1, -.2]), lengths.upper, lengths.fore);
  const fingers = unit(at([0, 0, 0], f, [0, 1, .35]));
  return { arm, aim: { fingers, palm: across(scale(f.lat, -side), fingers) } };
}

// Deep squat hip rotation: in a deep squat with the feet wide and turned out, one hip at a time turns
// inward until that knee rests on the floor, then the knee comes back up over the foot; first the
// left, then the right. The other foot stays flat. The hips first shift over the staying foot, which
// takes the weight off the moving leg. The knee can only reach the floor with the shin almost level,
// further than an ankle tips, so the foot of the moving leg rolls onto its inner edge and turns in
// with the shin about the ball of the foot, which stays where it was planted. The pelvis turns
// toward the staying side to follow the knee; the hands counterbalance in front.
export const hipDrop = {
  footX: 23.51, toeOut: 25.10 * deg, hip: [0, 26.59, -16.44] as Vec, pelvis: 14.82 * deg, chest: 44.33 * deg,
  /** Pelvis travel with the knee down: toward the staying side, up and forward (cm). `upright` is how much less the pelvis and chest lean. */
  travel: [13.98, 0.33, 4.76] as Vec, yaw: 35.68 * deg, upright: [27.61 * deg, 1.99 * deg],
  /** Turn of the knee about the hip-ankle line that brings it to the floor, the roll of the foot and its turn about the ball. */
  turn: 44.35 * deg, roll: 66.72 * deg, pivot: 7.66 * deg,
  /** Half the width of the sole at its inner edge, about which the foot rolls, and the ball of the foot ahead of the ankle. */
  edge: 4.6, ball: 10,
};

/** Share of the loop by which the weight shifts before the knee goes down, and stays over after it is up. */
const shiftLead = .05;
/** How far each knee is lowered, 0..1, as [right, left]. Only one leaves its place at a time. */
export const kneeDrop = (p: number, lead = 0): [number, number] => [
  span(p, .54 - lead, .67 - lead) * (1 - span(p, .72 + lead, .85 + lead)), span(p, .20 - lead, .33 - lead) * (1 - span(p, .38 + lead, .51 + lead))];

export function deepSquatHipRotation(p: number): Pose {
  return hipDropPose(span(p, 0, .14) * (1 - span(p, .87, 1)), kneeDrop(p), kneeDrop(p, shiftLead / 2));
}

/** The pose at one depth of the squat, with each knee lowered by `drops` and the weight shifted by `shifts`. */
export function hipDropPose(depth: number, drops: [number, number], shifts: [number, number]): Pose {
  const toward = shifts[1] - shifts[0], amount = Math.abs(toward);
  const back = span(depth, 0, .8), down = span(depth, .1, 1);
  const hip = add([0, 88 + (hipDrop.hip[1] - 88) * down, hipDrop.hip[2] * back],
    [-toward * hipDrop.travel[0], amount * hipDrop.travel[1], amount * hipDrop.travel[2]]);
  const lean = span(depth, 0, .9);
  const pelvisAhead = rotate(forward, up, -toward * hipDrop.yaw), chestAhead = rotate(forward, up, -toward * hipDrop.yaw * .6);
  const { spine, chest, frame: f } = bowed(hip, hipDrop.pelvis * lean - hipDrop.upright[0] * amount, hipDrop.chest * lean - hipDrop.upright[1] * amount, 0, pelvisAhead, chestAhead);
  const pelvis = frame(up, pelvisAhead);
  const legs = ([-1, 1] as const).map((side, i) => {
    const planted = foot(side, hipDrop.footX, hipDrop.toeOut);
    const start = unit([planted.toe[0] - planted.ankle[0], 0, planted.toe[2] - planted.ankle[2]]);
    const inward = (heading: Vec): Vec => [-side * heading[2], 0, side * heading[0]];
    // The inner edge under the ball of the foot stays on its spot on the floor.
    const spot = add([planted.ankle[0], 0, planted.ankle[2]], add(scale(start, hipDrop.ball), scale(inward(start), hipDrop.edge)));
    const heading = rotate(start, up, -side * hipDrop.pivot * drops[i]);
    const medial = inward(heading);
    const roll = hipDrop.roll * drops[i];
    const lateral = stance.ankleHeight * Math.sin(roll) - hipDrop.edge * Math.cos(roll);
    const ankle = add(add(spot, scale(heading, -hipDrop.ball)), add(scale(medial, lateral), [0, stance.ankleHeight * Math.cos(roll) + hipDrop.edge * Math.sin(roll), 0]));
    const hipJoint = at(hip, pelvis, [side * stance.hipHalfWidth, 0, 0]);
    const bend = rotate(heading, sub(ankle, hipJoint), side * hipDrop.turn * drops[i]);
    const sole = add(scale(up, -Math.cos(roll)), scale(medial, -Math.sin(roll)));
    return { leg: reach(hipJoint, ankle, bend, lengths.thigh, lengths.shin), foot: along(ankle, heading, stance.footLength), heading, sole };
  });
  const moving = drops.map((drop) => drop > 0);
  const pose = assemble({
    spine, chest: f, head: headOn(f, 30 * deg * depth), hands: ['wrap', 'wrap'],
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
export const pry = { knees: -6.5 * deg, shift: 9.1, sink: .8, elbowGap: 7.5, counter: 5.5 * deg, reach: [2.7, 4], palms: handSize.palmFace };
export function pryingSquat(p: number): Pose {
  const depth = span(p, 0, .15) * (1 - span(p, .88, 1));
  const prying = span(p, .04, .16) * (1 - span(p, .87, .99));
  // Toward the left foot (+x), back, toward the right foot, back.
  const shiftWave = Math.sin(2 * Math.PI * ramped(p, .26, .8, .1));
  const shift = pry.shift * shiftWave;
  const sink = pry.sink * Math.abs(shiftWave);
  // Each knee turns against the sway so it stays over its foot: the loaded knee would drift out, the other in.
  const knees: [number, number] = [pry.knees * prying - pry.counter * shiftWave, pry.knees * prying + pry.counter * shiftWave];
  const body = squatBody({ depth, knees, shift, sink });
  const legs = ([-1, 1] as const).map((side) => body.legs(side));
  const arms = pryArms(body.chest, body.frame, legs, prying * depth);
  return assemble({
    spine: body.spine, chest: body.frame, head: headOn(body.frame, 28 * deg * depth), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => legs[side < 0 ? 0 : 1],
    arms: (side) => arms[side < 0 ? 0 : 1],
    // The fingers follow the forearms, so the wrists only bend back against each other.
    handAims: (side) => {
      const along_ = add(sub(arms[0][2], arms[0][1]), sub(arms[1][2], arms[1][1]));
      const { aim } = prayer(side, arms[0][0], body.chest, body.frame);
      const fingers = slerpDir(aim.fingers, across(along_, body.frame.lat), prying * depth);
      return { fingers, palm: across(scale(body.frame.lat, -side), fingers) };
    },
  });
}

/**
 * The arms of the prying squat: each elbow presses on the inside of its knee and the palms stay
 * pressed together in front of the chest, `pry.palms` either side of one point that both forearms reach.
 */
function pryArms(chest: Vec, f: Frame, legs: readonly { leg: Limb }[], amount: number): [Limb, Limb] {
  const arms = ([-1, 1] as const).map((side, i) => {
    // The shoulders reach down and forward so the elbows get to the knees.
    const shoulder = at(chest, f, [side * stance.shoulderHalfWidth, -pry.reach[0] * amount, pry.reach[1] * amount]);
    const relaxed = prayer(side, shoulder, chest, f).arm;
    // Knee radius plus elbow radius medial of the end of the thigh, a little above it.
    const [hip, knee] = legs[i].leg;
    const inside = add(along(knee, sub(hip, knee), 2), [-side * pry.elbowGap, 3, 0]);
    const elbow = along(shoulder, slerpDir(sub(relaxed[1], shoulder), sub(inside, shoulder), amount), lengths.upper);
    return { shoulder, elbow, palm: scale(f.lat, side * pry.palms) };
  });
  // The point between the palms lies on the circle where both forearms meet it.
  const [from, to] = arms.map(({ elbow, palm }) => sub(elbow, palm));
  const middle = midpoint(from, to), half = Math.hypot(...sub(to, from)) / 2;
  const ahead = at(chest, f, [0, -17 + 9 * amount, 19 + 5 * amount]);
  const hands = add(middle, scale(across(sub(ahead, middle), sub(to, from)), Math.sqrt(lengths.fore ** 2 - half ** 2)));
  return arms.map(({ shoulder, elbow, palm }): Limb => [shoulder, elbow, add(hands, palm)]) as [Limb, Limb];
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
  radius: 12, grip: 12 + handSize.palmFace, wristBack: 7.6,
  /** The fingers close over the far face and the thumb over the near one. */
  hand: { knuckles: 1.45, fingers: .25, thumbIn: .5 },
  /** Plate centre: x as [sin t, sin 3t]; y and z as [1, cos t, cos 2t]. */
  x: [12.288, -3.792], y: [16.594, 5.369, -6.029], z: [1.836, 27.569, 6.657],
  /** Plate attitude in radians: pitch as [1, cos t, cos 2t]; yaw and roll as [sin t, sin 2t]. */
  pitch: [2.59, -1.623, -0.334], yaw: [-0.664, -0.121], roll: [-0.601, -0.444],
  /** Direction the right elbow points, as [1, cos t, sin t, cos 2t, sin 2t] for x, y and z. */
  elbow: [[-2.089, 2.148, -1.677, -2.615, -1.385],
    [0.411, -6.173, 4.127, 3.572, 0.522],
    [-0.027, -1.032, -1.587, -1.583, 0.202]],
  /** Lift of the right shoulder as [1, cos t, sin t]. */
  lift: [0.919, -0.194, 0.606],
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

export const plateAroundTheWorld = (p: number): Pose => haloPose(haloAngle(p));

/** The pose with the plate at angle `t` around the head. */
export function haloPose(t: number): Pose {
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
    handShapes: () => halo.hand,
  });
  pose.held = { kind: 'plate', center: plate, normal, radius: halo.radius };
  return pose;
}
