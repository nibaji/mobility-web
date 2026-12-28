// Accessories of the bench tab: weighted dip, dumbbell lateral raise, reverse pec fly machine and
// cable triceps pushdown. Centimetres, y up, facing +z.
import { add, along, distance, lengths, midpoint, scale, sub, unit } from '../exercises/rig.ts';
import type { GymPiece, HandAim, Pose, Side, Vec } from '../exercises/rig.ts';
import { dumbbell } from '../three/gym.ts';
import { stance } from './common.ts';
import { armTo, barGrip, deg, heldBy, lerp, lifter, standingHeight, wristFor } from './lift-bench-kit.ts';
import { keyframes } from './mat-lib.ts';
import { across, at, centreOfMass, foot, frame, plantedLeg } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';

const ahead: Vec = [0, 0, 1];

/** A straight trunk from the hip centre, leaning forward `lean` radians. */
function trunk(hip: Vec, lean: number) {
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const chest = along(hip, axis, lengths.trunk);
  return { spine: [hip, midpoint(hip, chest), chest] as Vec[], chest: frame(axis, ahead) };
}

const tipped = (angle: number): Vec => [0, Math.cos(angle), Math.sin(angle)];

// ---------------------------------------------------------------------------------------------
// Weighted dip: straight arms between two parallel bars, then the elbows bend back until the upper
// arms are about level, with the trunk leaning forward. Only the hands carry the body, so its centre
// of mass (with the plate) stays over them: the whole figure slides until it does.
export const dip = {
  bar: { x: 26, y: 122, radius: 1.6, half: 34 },
  /** Shoulder-to-wrist distance with straight arms and at the bottom. */
  arm: { high: 54.7, low: 32.5 }, lean: { high: 8 * deg, low: 37 * deg },
  plate: { kg: 15, radius: 16, thickness: 4 },
};

const dipStation: readonly GymPiece[] = ([-1, 1] as const).flatMap((side): GymPiece[] => {
  const { x, y, radius, half } = dip.bar;
  const post = (z: number): GymPiece => ({ name: 'dip post', shape: 'rod', from: [side * x, 0, z], to: [side * x, y, z], radius: 2.2, tone: 'frame', role: 'solid' });
  return [
    { name: 'dip bar', shape: 'rod', from: [side * x, y, -half], to: [side * x, y, half], radius, tone: 'steel', role: 'hang' },
    post(-half + 3), post(half - 3),
    { name: 'dip base', shape: 'box', center: [side * x, 2, 0], size: [7, 4, 2 * half + 14], tone: 'frame', role: 'solid' },
  ];
}).concat([
  { name: 'dip brace', shape: 'rod', from: [-dip.bar.x, 40, -dip.bar.half + 3], to: [dip.bar.x, 40, -dip.bar.half + 3], radius: 2, tone: 'frame', role: 'solid' },
]);

/** A belt round the waist and two chains from its front to a plate that hangs in front of the thighs. */
function beltAndPlate(hip: Vec, f: Frame): GymPiece[] {
  const around = 14;
  const point = (k: number): Vec => {
    const angle = k / around * 2 * Math.PI;
    return at(hip, f, [Math.sin(angle) * 14.8, 5 + 1.5 * Math.cos(angle), Math.cos(angle) * 9.1]);
  };
  const belt = Array.from({ length: around }, (_, k): GymPiece =>
    ({ name: 'belt', shape: 'rod', from: point(k), to: point(k + 1), radius: 1.5, tone: 'iron', role: 'drawn' }));
  const centre = plateCentre(hip, f), { radius, thickness } = dip.plate;
  const eye: Vec = [0, centre[1] + radius - 3, centre[2]];
  return [...belt,
    ...([-2, 2] as const).map((k): GymPiece => ({ name: 'belt chain', shape: 'rod', from: point(k), to: eye, radius: .6, tone: 'steel', role: 'drawn' })),
    { name: 'belt plate', shape: 'disc', center: centre, axis: ahead, radius, thickness, tone: 'iron', role: 'solid' }];
}

function plateCentre(hip: Vec, f: Frame): Vec {
  const front = at(hip, f, [0, 5, 9]);
  return [0, front[1] - 30, Math.max(front[2], hip[2] + 12)];
}

export function weightedDip(p: number): Pose {
  const [depth] = keyframes(p, [[0, [0]], [.08, [0]], [.46, [1]], [.54, [1]], [.86, [0]], [1, [0]]]);
  const { bar, plate } = dip;
  const lean = lerp(dip.lean.high, dip.lean.low, depth);
  const shoulder: Vec = [14, lerp(-1.5, 1.5, depth), lerp(0, 1.5, depth)];
  const reached = lerp(dip.arm.high, dip.arm.low, depth);
  // The bar crosses the palm and the fingers close over its outer side, thumbs forward.
  const slant = 60 * deg, grip = 6;
  const aimOf = (side: Side): HandAim => ({ fingers: [side * Math.cos(slant), -Math.sin(slant), 0], palm: [-side * Math.sin(slant), -Math.cos(slant), 0] });
  const wristOf = (side: Side) => wristFor([side * bar.x, bar.y + bar.radius - 1.4, 0], aimOf(side), grip);

  function hang(z: number) {
    const f = frame(tipped(lean), ahead);
    const offset = add(scale(f.up, lengths.trunk + shoulder[1]), scale(f.fwd, shoulder[2]));
    const wrist = wristOf(1), wide = wrist[0] - shoulder[0];
    // `z` is how far the shoulders are in front of the hands.
    const hip: Vec = [0, wrist[1] + Math.sqrt(reached ** 2 - wide ** 2 - z ** 2) - offset[1], z - offset[2]];
    const body = trunk(hip, lean);
    const thigh = lerp(4, -4, depth) * deg, fold = 68 * deg;
    return lifter({
      ...body, shoulder, head: tipped(lean - 14 * deg * depth), feet: 'free',
      arm: (side, joint) => ({ arm: armTo(joint, wristOf(side), [side * .25, .2, -1]), aim: aimOf(side) }),
      leg: (side) => {
        const top: Vec = [side * stance.hipHalfWidth, hip[1], hip[2]];
        const knee = along(top, [0, -Math.cos(thigh), Math.sin(thigh)], lengths.thigh);
        const shin = thigh - fold;
        const ankle = along(knee, [-side * .05, -Math.cos(shin), Math.sin(shin)], lengths.shin);
        return { leg: [top, knee, ankle], foot: along(ankle, [0, Math.sin(shin), Math.cos(shin)], stance.footLength) };
      },
      gym: () => [...dipStation, ...beltAndPlate(hip, body.chest)],
      loads: () => [{ kg: plate.kg, center: plateCentre(hip, body.chest) }],
    });
  }

  let z = 8 * depth, pose = hang(z);
  for (let i = 0; i < 10; i++) {
    const share = plate.kg / 70;
    z -= (centreOfMass(pose)[2] + pose.loads![0].center[2] * share) / (1 + share);
    pose = hang(z);
  }
  return pose;
}

// ---------------------------------------------------------------------------------------------
// Dumbbell lateral raise: the arms rise a little in front of the plane of the body to shoulder
// height with soft elbows, palms turning from the thighs to the floor.
export const raise = { low: 15 * deg, high: 92 * deg, plane: 14 * deg, footX: 12, armSpan: 54.5 };

export function dumbbellLateralRaise(p: number): Pose {
  const [t] = keyframes(p, [[0, [0]], [.06, [0]], [.4, [1]], [.5, [1]], [.94, [0]], [1, [0]]]);
  const hip: Vec = [0, standingHeight(raise.footX), 0];
  const body = trunk(hip, 2 * deg);
  const angle = lerp(raise.low, raise.high, t);
  const out = (side: Side): Vec => [side * Math.cos(raise.plane), 0, Math.sin(raise.plane)];
  return lifter({
    ...body, shoulder: [13.5, lerp(0, 2, t), 0], head: [0, 1, 0], feet: 'flat',
    arm: (side, shoulder) => {
      const line = add(scale(out(side), Math.sin(angle)), [0, -Math.cos(angle), 0]);
      const arm = armTo(shoulder, along(shoulder, line, raise.armSpan), [0, 0, -1]);
      const fingers = unit(sub(arm[2], arm[1]));
      return { arm, aim: { fingers, palm: across(add(scale(out(side), -Math.cos(angle)), [0, -Math.sin(angle), 0]), fingers) } };
    },
    leg: (side) => {
      const { ankle, toe } = foot(side, raise.footX, 10 * deg);
      return { leg: plantedLeg([side * stance.hipHalfWidth, hip[1], hip[2]], ankle, toe), foot: toe };
    },
    gym: (pose) => bells(pose).flatMap(({ center, axis }) => dumbbell(center, axis, 5.5)),
    loads: (pose) => bells(pose).map(({ center }) => ({ kg: 8, center })),
  });
}

/** Where each hand holds its dumbbell, and the direction of the handle across the palm. */
function bells(pose: Pose) {
  return pose.halves.map(({ arm }, i) => {
    const aim = pose.handAims![i]!, { fingers, palm } = aim;
    const axis: Vec = [fingers[1] * palm[2] - fingers[2] * palm[1], fingers[2] * palm[0] - fingers[0] * palm[2], fingers[0] * palm[1] - fingers[1] * palm[0]];
    return { center: heldBy(arm[2], aim), axis: unit(axis) };
  });
}

// ---------------------------------------------------------------------------------------------
// Reverse pec fly machine: the figure sits facing a chest pad. Each machine arm turns about an
// upright axis over a shoulder joint and carries a vertical handle, so the hands travel on level
// circles from straight ahead to out at the sides while the shoulder blades draw together.
export const fly = {
  seat: 44, hip: 52, foot: { x: 30, z: 35, toeOut: 25 * deg },
  pivot: { x: 14, y: 150 }, radius: 62, from: -2 * deg, to: 92 * deg, handle: 101,
  pad: { face: 8, low: 66, high: 98 },
};

const flyMachine: readonly GymPiece[] = (() => {
  const { seat, pad, pivot } = fly;
  const box = (name: string, center: Vec, size: Vec, tone: GymPiece['tone'], role: GymPiece['role'] = 'solid'): GymPiece => ({ name, shape: 'box', center, size, tone, role });
  return [
    box('machine seat', [0, seat - 3.5, -3], [32, 7, 32], 'pad', 'support'),
    box('seat post', [0, (seat - 7) / 2, -3], [8, seat - 7, 8], 'frame'),
    box('chest pad', [0, (pad.low + pad.high) / 2, pad.face + 3.5], [26, pad.high - pad.low, 7], 'pad', 'support'),
    box('pad bracket', [0, 80, 32], [6, 6, 36], 'frame'),
    box('machine base', [0, 3, 26], [10, 6, 66], 'frame'),
    box('rear foot', [0, 3, -6], [44, 6, 8], 'frame'),
    box('machine column', [0, 80, 54], [9, 160, 9], 'frame'),
    box('top beam', [0, 157, 26], [8, 7, 60], 'frame'),
    box('pivot beam', [0, 157, 0], [2 * pivot.x + 12, 7, 8], 'frame'),
    box('resting plates', [0, 27, 82], [26, 42, 16], 'iron'),
    box('stack frame', [-17, 80, 82], [5, 160, 12], 'frame'),
    box('stack frame', [17, 80, 82], [5, 160, 12], 'frame'),
    box('stack top', [0, 157, 74], [39, 7, 34], 'frame'),
    box('stack base', [0, 3, 78], [39, 6, 40], 'frame'),
  ];
})();

export function reversePecFly(p: number): Pose {
  const [open] = keyframes(p, [[0, [0]], [.05, [0]], [.4, [1]], [.5, [1]], [.95, [0]], [1, [0]]]);
  const { pivot, radius, handle } = fly;
  const hip: Vec = [0, fly.hip, 0];
  const body = trunk(hip, 0);
  const angle = lerp(fly.from, fly.to, open);
  const line = (side: Side): Vec => [side * Math.sin(angle), 0, Math.cos(angle)];
  const grip = (side: Side): Vec => add([side * pivot.x, handle, 0], scale(line(side), radius));
  const aimOf = (side: Side): HandAim => ({ fingers: line(side), palm: [-side * Math.cos(angle), 0, Math.sin(angle)] });
  return lifter({
    ...body, shoulder: [14, .5, lerp(1, -2, open)], head: [0, 1, 0], feet: 'flat',
    arm: (side, shoulder) => ({ arm: armTo(shoulder, wristFor(grip(side), aimOf(side)), add(scale(aimOf(side).palm, -1), [0, -.35, 0])), aim: aimOf(side) }),
    leg: (side) => {
      const { ankle, toe } = foot(side, fly.foot.x, fly.foot.toeOut, fly.foot.z);
      return { leg: plantedLeg([side * stance.hipHalfWidth, hip[1], hip[2]], ankle, toe, [0, 1, 0]), foot: toe };
    },
    // The arms lift the upper plates of the stack through the column.
    gym: () => [...flyMachine, { name: 'lifted plates', shape: 'box', center: [0, 63.5 + 24 * open, 82], size: [26, 30, 16], tone: 'iron', role: 'solid' }, ...([-1, 1] as const).flatMap((side): GymPiece[] => {
      const [x, , z] = grip(side);
      return [
        { name: 'machine pivot', shape: 'disc', center: [side * pivot.x, pivot.y, 0], axis: [0, 1, 0], radius: 5, thickness: 7, tone: 'steel', role: 'solid' },
        { name: 'machine arm', shape: 'rod', from: [side * pivot.x, pivot.y, 0], to: [x, pivot.y, z], radius: 2.2, tone: 'frame', role: 'solid' },
        { name: 'machine arm', shape: 'rod', from: [x, pivot.y + 2, z], to: [x, handle + 9, z], radius: 1.8, tone: 'frame', role: 'grip' },
        { name: 'machine handle', shape: 'rod', from: [x, handle + 9, z], to: [x, handle - 8, z], radius: 1.4, tone: 'iron', role: 'grip' },
      ];
    })],
  });
}

// ---------------------------------------------------------------------------------------------
// Cable triceps pushdown: the upper arms stay still beside the ribs while the forearms swing from
// just above level to straight down. The cable runs from the bar over a high pulley to the weight
// stack, which rises as far as the bar pulls the cable out.
export const pushdown = {
  footX: 12, hipZ: -4, lean: 9 * deg, upperArm: 10 * deg,
  /** Forearm angle from hanging, elbows bent and straight. */
  bent: 104 * deg, straight: 14 * deg,
  pulley: { y: 204, z: 47, radius: 5 }, stack: { z: 74, top: 78 },
};

export function cableTricepsPushdown(p: number): Pose {
  const [t] = keyframes(p, [[0, [0]], [.06, [0]], [.36, [1]], [.48, [1]], [.94, [0]], [1, [0]]]);
  return pushdownPose(lerp(pushdown.bent, pushdown.straight, t));
}

/** The pose with the forearms `swing` radians forward of hanging. */
function pushdownPose(swing: number, resting = restingCable): Pose {
  const { hipZ, lean, upperArm, footX } = pushdown;
  const hip: Vec = [0, standingHeight(footX, hipZ), hipZ];
  const body = trunk(hip, lean);
  return lifter({
    ...body, shoulder: [14, -1, 1], head: tipped(lean * .3), feet: 'flat',
    // The thumbs lie beside the fingers on top of the bar, as is common on a pushdown.
    hand: { ...barGrip, thumbIn: 0 },
    arm: (side, shoulder) => {
      const elbow = along(shoulder, [side * .09, -Math.cos(upperArm), Math.sin(upperArm)], lengths.upper);
      const wrist = along(elbow, [-side * .04, -Math.cos(swing), Math.sin(swing)], lengths.fore);
      const fingers: Vec = [0, -Math.cos(swing), Math.sin(swing)];
      return { arm: [shoulder, elbow, wrist], aim: { fingers, palm: [0, -fingers[2], fingers[1]] } };
    },
    leg: (side) => {
      const { ankle, toe } = foot(side, footX, 8 * deg);
      return { leg: plantedLeg([side * stance.hipHalfWidth, hip[1], hip[2]], ankle, toe), foot: toe };
    },
    gym: (pose) => cableTower(heldBy(pose.halves[0].arm[2], pose.handAims![0]!), resting),
  });
}

/** The eye of the bar held at `[_, y, z]`, where the cable is clipped, and the cable between it and the pulley. */
function cableEnd([, y, z]: Vec) {
  const eye: Vec = [0, y + 7, z], front: Vec = [0, pushdown.pulley.y, pushdown.pulley.z - pushdown.pulley.radius];
  return { eye, front, length: distance(eye, front) };
}

/** The tower and the bar held at `[_, y, z]`; the stack rises by the cable drawn out beyond `resting`. */
function cableTower(held: Vec, resting: number): GymPiece[] {
  const { pulley, stack } = pushdown, [, y, z] = held;
  const { eye, front, length } = cableEnd(held);
  const lift = Math.max(0, length - resting) + .5;
  const box = (name: string, center: Vec, size: Vec, tone: GymPiece['tone']): GymPiece => ({ name, shape: 'box', center, size, tone, role: 'solid' });
  const cable = (from: Vec, to: Vec): GymPiece => ({ name: 'cable', shape: 'rod', from, to, radius: .7, tone: 'cable', role: 'drawn' });
  return [
    { name: 'pushdown bar', shape: 'rod', from: [-24, y, z], to: [24, y, z], radius: 1.4, tone: 'steel', role: 'grip' },
    { name: 'bar eye', shape: 'rod', from: [0, y, z], to: eye, radius: 1, tone: 'steel', role: 'drawn' },
    cable(eye, front),
    cable([0, pulley.y + pulley.radius, pulley.z], [0, pulley.y + pulley.radius, stack.z]),
    cable([0, pulley.y + pulley.radius, stack.z], [0, stack.top + lift, stack.z]),
    { name: 'pulley', shape: 'disc', center: [0, pulley.y, pulley.z], axis: [1, 0, 0], radius: pulley.radius, thickness: 3, tone: 'iron', role: 'solid' },
    box('pulley arm', [0, pulley.y, (pulley.z + stack.z) / 2 + 2], [2, 4, stack.z - pulley.z], 'frame'),
    box('tower top', [0, pulley.y + 6.5, stack.z], [48, 7, 12], 'frame'),
    box('tower post', [-21, 105, stack.z], [6, 204, 10], 'frame'),
    box('tower post', [21, 105, stack.z], [6, 204, 10], 'frame'),
    box('tower base', [0, 3, stack.z], [54, 6, 34], 'frame'),
    box('resting plates', [0, 26, stack.z], [30, 40, 14], 'iron'),
    box('lifted plates', [0, 62 + lift, stack.z], [30, 31, 14], 'iron'),
  ];
}

/** The cable between the bar and the pulley with the elbows bent, when the stack rests. */
const restingCable = (() => {
  const { halves, handAims } = pushdownPose(pushdown.bent, 0);
  return cableEnd(heldBy(halves[0].arm[2], handAims![0]!)).length;
})();
