// The squat tab's lifts and accessories on /powerlifting: the back squat, the calf raise and the Spanish
// squat here, the seated machines in lift-squat-machines.ts. Centimetres, y up, the figure faces +z.
import { add, along, forward, lengths, midpoint, reach, scale, up } from '../exercises/rig.ts';
import type { GymPiece, Pose, Side, Vec } from '../exercises/rig.ts';
import { barbell } from '../three/gym.ts';
import { routineViews, span, stance } from './common.ts';
import { closedGrip, gripAt, seatedMachines } from './lift-squat-machines.ts';
import type { RoutineMove } from './registry.ts';
import { assemble, at, foot, frame, plantedLeg, rotate } from './sd-kit.ts';
import { hangingArm } from './sd-simple.ts';
import { onToes } from './ss-lunges.ts';

const deg = Math.PI / 180;

/** A straight trunk of the rig's length leaning `lean` radians forward from the hip centre. */
function trunk(hip: Vec, lean: number) {
  const axis: Vec = [0, Math.cos(lean), Math.sin(lean)];
  const chest = along(hip, axis, lengths.trunk);
  return { spine: [hip, midpoint(hip, chest), chest] as Vec[], chest, frame: frame(axis, forward) };
}

/** Planted legs under level hips, each knee over its toes. */
const legsUnder = (hip: Vec, footX: number, toeOut: number) => (side: Side) => {
  const { ankle, toe } = foot(side, footX, toeOut);
  return { leg: plantedLeg(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
};

// ---------------------------------------------------------------------------------------------
// Back squat, high bar. The bar rests on the upper back behind the neck and travels straight up and
// down over the middle of the feet; the hips are placed from the bar, so the trunk leans as far as
// that needs. At the bottom the hip joints are just below the knees.
export const backSquat = {
  footX: 19, toeOut: 22 * deg, kg: 60,
  /** The bar in the chest's frame (up, forward), and how far ahead of the ankles it stays. */
  bar: [2.6, -8.2], midfoot: 5.5, gripX: 41,
  stand: { hip: 88.6, lean: 7 * deg }, deep: { hip: 37.5, lean: 34 * deg },
  /** The shoulders draw back to make the shelf for the bar. */
  shoulder: [0, -3.5],
  /** Direction of the elbows from the shoulders (out and forward for one part down), and the outward tilt of the hands. */
  elbow: [.3, -.6], tilt: .51,
};

const squatDepth = (p: number) => span(p, .12, .5) * (1 - span(p, .54, .86));

export function backSquatPose(depth: number): Pose {
  const { stand, deep, bar, shoulder, elbow, footX, toeOut } = backSquat;
  const lean = stand.lean + (deep.lean - stand.lean) * span(depth, 0, 1.05) / span(1, 0, 1.05);
  const hipY = stand.hip + (deep.hip - stand.hip) * depth;
  const fromHip = (lengths.trunk + bar[0]) * Math.sin(lean) + bar[1] * Math.cos(lean);
  const hip: Vec = [0, hipY, backSquat.midfoot - fromHip];
  const body = trunk(hip, lean);
  const centre = at(body.chest, body.frame, [0, bar[0], bar[1]]);
  // The palms press forward and a little up into the bar, the wrists under it in line with the forearms.
  const aim = (side: Side) => {
    const fingers = rotate(rotate(body.frame.up, body.frame.lat, -.1), body.frame.fwd, -side * backSquat.tilt);
    return { fingers, palm: body.frame.fwd };
  };
  const pose = assemble({
    spine: body.spine, chest: body.frame, head: rotate(body.frame.up, body.frame.lat, -.55 * lean), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: legsUnder(hip, footX, toeOut),
    arms: (side, rest) => {
      const { fingers, palm } = aim(side);
      const grip = add(centre, [side * backSquat.gripX, 0, 0]);
      const wrist = add(grip, add(scale(fingers, -gripAt[0]), scale(palm, -gripAt[1])));
      return reach(add(rest, at([0, 0, 0], body.frame, [0, shoulder[0], shoulder[1]])), wrist, at([0, 0, 0], body.frame, [side * elbow[0], -1, elbow[1]]), lengths.upper, lengths.fore);
    },
    handAims: aim, handShapes: () => closedGrip,
  });
  pose.gym = barbell(centre);
  pose.loads = [{ kg: backSquat.kg, center: centre }];
  return pose;
}

// ---------------------------------------------------------------------------------------------
// Standing calf raise and hold: the weight moves over the balls of the feet, the heels rise as high as
// they go, stay there, and come down slowly before the weight settles back.
export const calfRaise = { top: 50 * deg, ball: 10, toeOut: 5 * deg, hip: 89.7, rest: 1.5, over: 10.4 };

function calfRaisePose(p: number): Pose {
  const { top, ball, toeOut } = calfRaise;
  const theta = top * span(p, .1, .27) * (1 - span(p, .64, .88));
  const over = span(p, .02, .15) * (1 - span(p, .84, .97));
  const { ankle, toes } = onToes(theta);
  const hip: Vec = [0, calfRaise.hip + ankle[1] - stance.ankleHeight, calfRaise.rest + (calfRaise.over - calfRaise.rest) * over];
  const body = trunk(hip, 0);
  return assemble({
    spine: body.spine, chest: body.frame, head: up, hands: ['hang', 'hang'], feet: ['toes', 'toes'],
    legs: (side) => {
      const turned = (point: Vec): Vec => {
        const z = ball + point[2];
        return [side * (stance.hipHalfWidth + z * Math.sin(toeOut)), point[1], z * Math.cos(toeOut)];
      };
      const [from, to] = [turned(ankle), turned(toes)];
      return { leg: plantedLeg(add(hip, [side * stance.hipHalfWidth, 0, 0]), from, to), foot: to };
    },
    arms: hangingArm,
  });
}

// ---------------------------------------------------------------------------------------------
// Spanish squat hold: a band round a post in front pulls the backs of the knees forward, so the shins
// stay upright and the trunk tall while the hips sit well behind the feet.
export const spanish = {
  footX: 14, toeOut: 8 * deg, stand: { hip: 88.6, z: -1, lean: 3 * deg }, deep: { knee: 76 * deg, shin: 3 * deg, lean: 12 * deg },
  post: { z: 78, radius: 4, height: 120 }, band: { radius: 1.5, behind: 6.6 },
  /** Forward pull of the band in newtons, standing and at the bottom: it tightens as the knees move back. */
  tension: [40, 375],
};

function spanishSquat(p: number): Pose {
  const depth = span(p, .06, .28) * (1 - span(p, .72, .95));
  const { stand, deep, post, band, footX, toeOut } = spanish;
  // Half-way positions follow the shin and thigh angles, so the shins stay upright all the way.
  const thigh = deep.knee - deep.shin;
  const low: Vec = [0, stance.ankleHeight + lengths.shin * Math.cos(deep.shin) + lengths.thigh * Math.cos(thigh),
    lengths.shin * Math.sin(deep.shin) - lengths.thigh * Math.sin(thigh)];
  const angle = depth * Math.PI / 2;
  const hip: Vec = [0, low[1] + (stand.hip - low[1]) * Math.cos(angle), stand.z + (low[2] - stand.z) * Math.sin(angle)];
  const body = trunk(hip, stand.lean + (deep.lean - stand.lean) * depth);
  const raised = span(depth, 0, .6);
  const pose = assemble({
    spine: body.spine, chest: body.frame, head: rotate(body.frame.up, body.frame.lat, -.7 * deep.lean * depth), hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    legs: legsUnder(hip, footX, toeOut),
    arms: (side, shoulder) => {
      const rest = hangingArm(side, shoulder)[2];
      const ahead = add(shoulder, [-side * 3, -1, 53.5]);
      // The hands swing up on an arc about the shoulders.
      const swing = raised * Math.PI / 2;
      const from = add(rest, scale(shoulder, -1)), to = add(ahead, scale(shoulder, -1));
      return reach(shoulder, add(shoulder, add(scale(from, Math.cos(swing)), scale(to, Math.sin(swing)))), [side, -1, -.3], lengths.upper, lengths.fore);
    },
  });
  const [right, left] = pose.halves.map(({ leg }) => leg[1]);
  // It lies in the crease of the knee, which moves down the calf as the knee folds.
  const y = (right[1] + left[1]) / 2 - 3 - 5.5 * Math.sin(angle), z = (right[2] + left[2]) / 2 - band.behind;
  const outside = Math.abs(left[0]) + 6.6;
  const strand = (from: Vec, to: Vec): GymPiece => ({ name: 'band', shape: 'rod', from, to, radius: band.radius, tone: 'cable', role: 'drawn' });
  pose.gym = [
    { name: 'post', shape: 'rod', from: [0, 0, post.z], to: [0, post.height, post.z], radius: post.radius, tone: 'frame', role: 'solid' },
    { name: 'post base', shape: 'disc', center: [0, 1.5, post.z], axis: up, radius: 20, thickness: 3, tone: 'iron', role: 'solid' },
    ...[-1.4, 1.4].flatMap((dy) => {
      const back = ([-1, 1] as const).map((side): Vec => [side * (outside - 4), y + dy, z]);
      const front = ([-1, 1] as const).map((side): Vec => [side * outside, y + dy, z + 5]);
      const far = ([-1, 1] as const).map((side): Vec => [side * (post.radius + band.radius), 47 + dy, post.z]);
      const round = ([-1, 1] as const).map((side): Vec => [side * post.radius * .6, 47 + dy, post.z + post.radius + band.radius]);
      return [strand(back[0], back[1]), strand(back[0], front[0]), strand(back[1], front[1]), strand(front[0], far[0]), strand(front[1], far[1]),
        strand(far[0], round[0]), strand(far[1], round[1]), strand(round[0], round[1])];
    }),
  ];
  // Both ends of the loop pull at the backs of the knees.
  const newtons = spanish.tension[0] + (spanish.tension[1] - spanish.tension[0]) * Math.sin(angle);
  pose.pulls = [{ newtons, at: [0, y, z], toward: [0, 47, post.z] }];
  return pose;
}

export const squatLifts: readonly RoutineMove[] = [
  { key: 'back-squat', duration: 6000, pose: (p) => backSquatPose(squatDepth(p)), views: [routineViews.oblique, routineViews.side, routineViews.rearOblique], still: .52 },
  { key: 'standing-calf-raise-and-hold', duration: 8000, pose: calfRaisePose, views: [routineViews.side, routineViews.oblique, routineViews.rearOblique], still: .45 },
  { key: 'spanish-squat-hold', duration: 11000, pose: spanishSquat, views: [routineViews.side, routineViews.oblique, routineViews.rearOblique], still: .5 },
  ...seatedMachines,
];
