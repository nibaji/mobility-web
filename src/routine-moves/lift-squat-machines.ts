// The seated machines of the squat tab: leg curl, hip adduction and hip abduction. One seat, back pad,
// frame and pair of handles serves all three; each move adds its own lever and pads. Centimetres, y up,
// the figure sits facing +z with its hip centre at x = 0, z = 0.
import { add, along, down, forward, lengths, reach, scale, up } from '../exercises/rig.ts';
import type { GymPiece, Pose, Side, Vec } from '../exercises/rig.ts';
import { routineViews, span, stance } from './common.ts';
import { across, assemble, at, frame, rotate } from './sd-kit.ts';
import type { RoutineMove } from './registry.ts';

const deg = Math.PI / 180;

/** Fingers and thumb closed round a bar. */
export const closedGrip = { knuckles: 1.35, fingers: 1.5, thumbIn: .7 };
/** From the wrist to the middle of a bar in the closed fingers: along the fingers and toward the palm. */
export const gripAt = [8.2, 3.2] as const;

const machine = {
  hip: 60, seatTop: 51.7, seatThick: 8, seatBack: -14, seatFront: 29,
  /** The trunk leans back on the pad by this much. */
  recline: 12 * deg,
  handle: { x: 25, y: 57, back: -17, front: 1, grip: -7 },
};

const box = (name: string, center: Vec, size: Vec, tone: GymPiece['tone'], role: GymPiece['role'] = 'solid', pitch?: number): GymPiece =>
  ({ name, shape: 'box', center, size, tone, role, ...pitch === undefined ? {} : { pitch } });
const rod = (name: string, from: Vec, to: Vec, radius: number, tone: GymPiece['tone'], role: GymPiece['role'] = 'solid'): GymPiece =>
  ({ name, shape: 'rod', from, to, radius, tone, role });
const disc = (name: string, center: Vec, axis: Vec, radius: number, thickness: number, tone: GymPiece['tone']): GymPiece =>
  ({ name, shape: 'disc', center, axis, radius, thickness, tone, role: 'solid' });

const leanBack: Vec = [0, Math.cos(machine.recline), -Math.sin(machine.recline)];
const trunkFrame = frame(leanBack, forward);

/** Seat, back pad, frame, handles and a weight stack whose upper plates have risen `lift` cm. */
function seat(lift: number): GymPiece[] {
  const { hip, seatTop, seatThick, seatBack, seatFront, handle } = machine;
  const middle = (seatBack + seatFront) / 2, under = seatTop - seatThick;
  // The face of the pad lies against the back, 8.8 cm behind the line of the spine.
  const padCentre = at([0, hip, 0], trunkFrame, [0, 29, -8.8 - 3.5]);
  const plates = 9, plate = 4, stackZ = -52, base = 9;
  return [
    box('machine seat', [0, seatTop - seatThick / 2, middle], [40, seatThick, seatFront - seatBack], 'pad', 'support'),
    box('machine back pad', padCentre, [34, 50, 7], 'pad', 'support', -machine.recline),
    box('machine post', [0, under / 2, -6], [9, under, 9], 'frame'),
    box('machine foot', [0, 2.5, -20], [9, 5, 84], 'frame'),
    box('machine foot', [0, 2.5, -6], [52, 5, 9], 'frame'),
    rod('back pad strut', [0, under - 3, -14], at([0, hip, 0], trunkFrame, [0, 34, -17]), 2.2, 'frame'),
    ...([-1, 1] as const).flatMap((side) => [
      rod('machine handle', [side * handle.x, handle.y, handle.back], [side * handle.x, handle.y, handle.front], 1.5, 'steel', 'grip'),
      rod('handle bracket', [side * handle.x, handle.y, handle.back], [side * 15, under + 2, handle.back + 4], 1.5, 'frame'),
      rod('stack guide', [side * 9, 5, stackZ], [side * 9, 128, stackZ], 1.2, 'steel'),
    ]),
    box('stack top', [0, 129, stackZ], [26, 4, 10], 'frame'),
    ...Array.from({ length: plates }, (_, i) =>
      box('stack plate', [0, base + (i + .5) * plate + (i >= 5 ? lift : 0), stackZ], [24, plate - .5, 12], 'iron')),
    rod('stack cable', [0, base + plates * plate + lift, stackZ], [0, 127, stackZ], .5, 'cable', 'drawn'),
  ];
}

/** The figure on the seat holding the handles; the move supplies each leg. */
function seated(legs: (side: Side) => { leg: Pose['halves'][0]['leg']; foot: Vec; sole: Vec }, gym: GymPiece[], contacts: Vec[]): Pose {
  const { hip, handle } = machine;
  const hipCentre: Vec = [0, hip, 0], chest = along(hipCentre, leanBack, lengths.trunk);
  const placed = [legs(-1), legs(1)];
  const pose = assemble({
    spine: [hipCentre, along(hipCentre, leanBack, lengths.trunk / 2), chest], chest: trunkFrame, head: [0, 1, .02], face: forward,
    hands: ['wrap', 'wrap'], feet: ['free', 'free'],
    legs: (side) => placed[side < 0 ? 0 : 1],
    arms: (side, shoulder) => {
      const wrist: Vec = [side * (handle.x + gripAt[1]), handle.y + gripAt[0], handle.grip];
      return reach(shoulder, wrist, [side * .7, 0, -1.4], lengths.upper, lengths.fore);
    },
    handAims: (side) => ({ fingers: down, palm: [-side, 0, 0] }),
    handShapes: () => closedGrip,
  });
  pose.footAims = [across(toToe(placed[0]), placed[0].sole), across(toToe(placed[1]), placed[1].sole)];
  pose.soleAims = [placed[0].sole, placed[1].sole];
  pose.gym = gym;
  pose.contacts = contacts;
  return pose;
}
const toToe = ({ leg, foot }: { leg: Pose['halves'][0]['leg']; foot: Vec }): Vec => add(foot, scale(leg[2], -1));

// ---------------------------------------------------------------------------------------------
// Seated leg curl. The knees stay in line with the pivot; the lever on the figure's right carries a
// roller behind both ankles, so the roller circles the knees with the shins.
export const curl = {
  /** Knee bend with the legs out in front and with the heels pulled under, in radians. */
  open: 10 * deg, closed: 106 * deg,
  roller: { along: 34, behind: 8.1, radius: 4.8 }, pivotX: -27,
};
const curled = (p: number) => span(p, .06, .34) * (1 - span(p, .44, .92));

function legCurl(p: number): Pose {
  const share = curled(p);
  const bend = curl.open + (curl.closed - curl.open) * share;
  const { hip } = machine;
  const shin: Vec = [0, -Math.sin(bend), Math.cos(bend)];
  // Out of the back of the calf.
  const calf: Vec = [0, -Math.cos(bend), -Math.sin(bend)];
  const knee: Vec = [0, hip, lengths.thigh];
  const roller = add(knee, add(scale(shin, curl.roller.along), scale(calf, curl.roller.behind)));
  const atX = (x: number, point: Vec): Vec => [x, point[1], point[2]];
  const { pivotX } = curl;
  const clamp: Vec = [0, hip + 11.4, 33];
  const gym = [
    ...seat(share * 26),
    disc('leg curl pivot', atX(pivotX, knee), [1, 0, 0], 8, 5, 'iron'),
    rod('pivot arm', [pivotX, hip, knee[2]], [pivotX, 40, 8], 2, 'frame'),
    rod('pivot arm', [pivotX, 40, 8], [-12, 40, 8], 2, 'frame'),
    rod('leg curl lever', atX(pivotX, knee), atX(pivotX, roller), 1.8, 'steel'),
    rod('ankle roller bar', atX(pivotX, roller), atX(21, roller), 1.4, 'steel'),
    rod('ankle roller', atX(-20, roller), atX(20, roller), curl.roller.radius, 'pad'),
    rod('thigh pad', atX(-20, clamp), atX(20, clamp), 4.8, 'pad', 'support'),
    rod('thigh pad bar', atX(pivotX, clamp), atX(-20, clamp), 1.4, 'steel'),
    rod('thigh pad arm', atX(pivotX, clamp), atX(pivotX, knee), 1.8, 'steel'),
  ];
  return seated((side) => {
    const hipJoint: Vec = [side * stance.hipHalfWidth, hip, 0], kneeJoint = add(hipJoint, [0, 0, lengths.thigh]);
    const ankle = along(kneeJoint, shin, lengths.shin);
    // The toes point back toward the shins a little, 8 degrees past a right angle at the most relaxed.
    const toe = add(scale(calf, -Math.cos(8 * deg)), scale(shin, Math.sin(8 * deg)));
    return { leg: [hipJoint, kneeJoint, ankle], foot: along(ankle, toe, stance.footLength), sole: across(shin, toe) };
  }, gym, ([-1, 1] as const).map((side) => add([side * stance.hipHalfWidth, 0, 0], add(roller, add(scale(calf, -curl.roller.radius), scale(shin, -2))))));
}

// ---------------------------------------------------------------------------------------------
// Hip adduction and abduction. Each leg rests on its own lever, which turns under the seat about the
// upright line through the hip joint: thigh, shin, foot, pad and foot peg all swing together.
export const swingOut = {
  /** Angle of each thigh from straight ahead, in radians. */
  adduction: { from: 42 * deg, to: 1 * deg }, abduction: { from: 3 * deg, to: 40 * deg },
  pad: { along: 35.5, radius: 7.5, thickness: 4 }, leverY: 39.5, arm: 36,
};

function hipMachine(kind: 'adduction' | 'abduction', share: number): Pose {
  const { from, to } = swingOut[kind];
  const angle = from + (to - from) * share;
  const { hip } = machine, { pad, leverY } = swingOut;
  // Pads on the insides of the knees to squeeze together, on the outsides to push apart.
  const outer = kind === 'adduction' ? -1 : 1;
  const beside = 5.9 + pad.thickness / 2;
  const place = (side: Side, [x, y, z]: Vec): Vec => {
    // `x` is outward from the leg's own line, `z` along the thigh.
    const turned = rotate([side * x, 0, z], up, side * angle);
    return [side * stance.hipHalfWidth + turned[0], y, turned[2]];
  };
  const ankleY = hip - lengths.shin, peg = ankleY - stance.ankleHeight - 1.8;
  const post = outer * (beside + pad.thickness / 2 + .4);
  const gym = [
    ...seat(share * 22),
    ...([-1, 1] as const).flatMap((side) => {
      const normal = rotate([1, 0, 0], up, side * angle);
      const elbow = place(side, [post, leverY, swingOut.arm]);
      return [
        disc('lever pivot', place(side, [0, leverY + 1, 0]), up, 5, 5, 'iron'),
        rod('knee lever', place(side, [0, leverY, 0]), elbow, 1.6, 'steel'),
        rod('knee pad post', elbow, place(side, [post, hip, swingOut.arm]), 1.3, 'steel'),
        disc('knee pad', place(side, [outer * beside, hip, pad.along]), normal, pad.radius, pad.thickness, 'pad'),
        rod('foot peg arm', elbow, place(side, [post, peg, 48]), 1.3, 'steel'),
        rod('foot peg', place(side, [post, peg, 48]), place(side, [-outer * 5, peg, 48]), 1.8, 'iron'),
      ];
    }),
  ];
  return seated((side) => {
    const ankle = place(side, [0, ankleY, lengths.thigh]);
    return { leg: [place(side, [0, hip, 0]), place(side, [0, hip, lengths.thigh]), ankle], foot: place(side, [0, ankleY, lengths.thigh + stance.footLength]), sole: down };
  }, gym, ([-1, 1] as const).map((side) => place(side, [outer * 5.5, hip, 38])));
}

const push = (p: number) => span(p, .06, .32) * (1 - span(p, .46, .92));

export const seatedMachines: readonly RoutineMove[] = [
  { key: 'seated-leg-curl', duration: 5600, pose: legCurl, views: [routineViews.side, routineViews.oblique, routineViews.front], still: .22 },
  { key: 'seated-hip-adduction', duration: 5200, pose: (p) => hipMachine('adduction', push(p)), views: [routineViews.oblique, routineViews.front, routineViews.overhead], still: .1 },
  { key: 'seated-hip-abduction', duration: 5200, pose: (p) => hipMachine('abduction', push(p)), views: [routineViews.oblique, routineViews.front, routineViews.overhead], still: .4 },
];
