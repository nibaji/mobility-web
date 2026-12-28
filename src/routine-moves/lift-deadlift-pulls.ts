// Deadlift tab: the moves done standing or seated. See lift-deadlift-kit.ts for the grip and the equipment.
import { add, along, forward, lengths, midpoint, reach, scale, sub, unit, up } from '../exercises/rig.ts';
import type { GymPiece, Pose, Vec } from '../exercises/rig.ts';
import { barbell, dumbbell } from '../three/gym.ts';
import { slerp, span, stance } from './common.ts';
import { armNeeded, both, cableTower, deg, fist, flatBack, flatBackFrom, gripBar, headOn, last, lerp, rod, slab, straightArm } from './lift-deadlift-kit.ts';
import { across, assemble, at, cross, foot, frame, plantedLeg } from './sd-kit.ts';

const lateral: Vec = [1, 0, 0];

// Conventional deadlift. Everything follows the height of the bar, which travels up over the middle of
// the feet, close to the legs: the arms are straight, so the bar sets the height of the shoulders, and the lean of the back sets the hips.
// The back keeps its angle while the knees open; once the bar passes the knees the hips drive forward to meet it.
export const deadlift = {
  footX: 11, toeOut: 10 * deg, gripX: 24, kg: 60,
  floor: 22.5, lockout: 79.4,
  /**
   * Each row holds at one bar height: the lean of the back, the depth of the bar over the midfoot (it slides back up the thighs),
   * the shoulders ahead of the bar, and how far the loaded bar draws the shoulder blades round the ribs.
   */
  path: [
    { y: 22.5, lean: 58 * deg, bar: 10, ahead: 5, drawn: 5 },
    { y: 36, lean: 55 * deg, bar: 9.2, ahead: 4.8, drawn: 5 },
    { y: 50, lean: 46 * deg, bar: 7.6, ahead: 4.4, drawn: 4 },
    { y: 60, lean: 34 * deg, bar: 6.6, ahead: 1.9, drawn: 3 },
    { y: 70, lean: 17 * deg, bar: 7.4, ahead: -3.9, drawn: 1.2 },
    { y: 79.4, lean: 0, bar: 9.4, ahead: -9.4, drawn: 0 },
  ],
};

/** A smooth curve through one column of the path that never overshoots between its rows. */
function overHeight(column: 'lean' | 'bar' | 'ahead' | 'drawn', y: number) {
  const { path } = deadlift;
  const slopes = path.slice(1).map((row, i) => (row[column] - path[i][column]) / (row.y - path[i].y));
  // The harmonic mean of the slopes either side, or the one slope at the ends.
  const tangent = (i: number) => {
    if (i === 0) return slopes[0];
    if (i === slopes.length) return slopes[i - 1];
    const [before, after] = [slopes[i - 1], slopes[i]];
    return before * after <= 0 ? 0 : 2 * before * after / (before + after);
  };
  const i = Math.max(0, path.slice(0, -1).findLastIndex((row) => row.y <= y));
  const [from, to] = [path[i], path[i + 1]], width = to.y - from.y, t = (y - from.y) / width;
  return from[column] * (1 + 2 * t) * (1 - t) ** 2 + to[column] * t * t * (3 - 2 * t)
    + width * (tangent(i) * t * (1 - t) ** 2 - tangent(i + 1) * t * t * (1 - t));
}

export function deadliftAt(barY: number): Pose {
  const { gripX, footX, toeOut, kg } = deadlift;
  const barZ = overHeight('bar', barY);
  const center: Vec = [0, barY, barZ];
  const z = barZ + overHeight('ahead', barY);
  const shoulderY = last(barY + 30, barY + 70, (y) => armNeeded([stance.shoulderHalfWidth, y, z], [gripX, barY, barZ], lateral, -1) <= straightArm);
  const tilt = overHeight('lean', barY), blades = overHeight('drawn', barY);
  const back = flatBackFrom([0, shoulderY + blades * Math.sin(tilt), z - blades * Math.cos(tilt)], tilt);
  const grips = both((side) => gripBar([side * stance.shoulderHalfWidth, shoulderY, z], [side * gripX, barY, barZ], lateral, -1, [side * .6, 0, -1]));
  const pose = assemble({
    spine: back.spine, chest: back.frame, head: headOn(back.frame, .38 * tilt), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, footX, toeOut);
      return { leg: plantedLeg(at(back.spine[0], frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side) => grips[side < 0 ? 0 : 1].arm,
    handAims: (side) => grips[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  pose.gym = barbell(center);
  pose.loads = [{ kg, center }];
  pose.effort = add(back.spine[0], [0, 0, -8]);
  return pose;
}

export function conventionalDeadlift(p: number): Pose {
  const height = span(p, .08, .42) * (1 - span(p, .54, .94));
  return deadliftAt(lerp(deadlift.floor, deadlift.lockout, height));
}

// Straight-arm pulldown: a small hinge that stays still while straight arms sweep the bar from head height to the thighs.
const sweep = { lean: 24 * deg, hip: [0, 87, -9] as Vec, from: 108 * deg, to: 1 * deg, span: 54.7, gripX: 17, pulley: [0, 200, 92] as Vec, tower: 112 };

export function straightArmPulldown(p: number): Pose {
  const down = span(p, .06, .42) * (1 - span(p, .52, .97));
  const back = flatBack(sweep.hip, sweep.lean);
  // The arms swing about the shoulders, measured from hanging straight down.
  const angle = lerp(sweep.from, sweep.to, down);
  const direction: Vec = [0, -Math.cos(angle), Math.sin(angle)];
  const lift = lerp(2.5, -.5, down);
  const shoulders = both((side) => at(back.chest, back.frame, [side * stance.shoulderHalfWidth, lift, lerp(1.5, 0, down)]));
  const middle = midpoint(...shoulders);
  const out = last(40, 75, (d) => armNeeded(shoulders[1], add(along(middle, direction, d), [sweep.gripX, 0, 0]), lateral, -1) <= sweep.span);
  const bar = along(middle, direction, out);
  const grips = both((side) => gripBar(shoulders[side < 0 ? 0 : 1], add(bar, [side * sweep.gripX, 0, 0]), lateral, -1,
    add(scale(up, -direction[2]), [side * .8, 0, -Math.abs(direction[1])])));
  const pose = assemble({
    spine: back.spine, chest: back.frame, head: headOn(back.frame, 16 * deg), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, 12, 8 * deg);
      return { leg: plantedLeg(at(sweep.hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side) => grips[side < 0 ? 0 : 1].arm,
    handAims: (side) => grips[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  const ring = along(bar, sub(sweep.pulley, bar), 5);
  pose.gym = [rod('cable bar', add(bar, [-27, 0, 0]), add(bar, [27, 0, 0]), 1.4, 'steel', 'grip'),
    rod('bar hook', bar, ring, .9, 'steel', 'drawn'), ...cableTower(sweep.tower, sweep.pulley, ring, 45)];
  pose.effort = at(back.chest, back.frame, [0, -16, -8]);
  return pose;
}

// Landmine row: astride a bar that pivots on the floor behind the feet, with a V handle under its loaded end.
const landmine = {
  pivot: [0, 3, -150] as Vec, handle: 168, length: 220, plate: 196, plateRadius: 16, kg: 20,
  /** The grips hang under the bar, either side of it. */
  gripX: 7, drop: 6, lean: 52 * deg, hip: [0, 73, -27] as Vec, footX: 24, toeOut: 20 * deg,
  low: 46.6, high: 72,
};

export function landmineRow(p: number): Pose {
  const pulled = span(p, .06, .4) * (1 - span(p, .5, .94));
  const { pivot, handle, length, plate, plateRadius, gripX, drop, lean, hip, footX, toeOut, low, high, kg } = landmine;
  const rise = Math.asin((lerp(low, high, pulled) - pivot[1]) / handle);
  const bar: Vec = [0, Math.sin(rise), Math.cos(rise)], under: Vec = [0, -bar[2], bar[1]];
  const on = (d: number, x = 0, below = 0) => add(along(pivot, bar, d), add([x, 0, 0], scale(under, below)));
  const back = flatBack(hip, lean);
  const grips = both((side) => gripBar(at(back.chest, back.frame, [side * stance.shoulderHalfWidth, lerp(1, -1.5, pulled), lerp(2.5, -2, pulled)]),
    on(handle, side * gripX, drop), bar, side, [side * .45, .5, -1]));
  const pose = assemble({
    spine: back.spine, chest: back.frame, head: headOn(back.frame, 22 * deg), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, footX, toeOut);
      return { leg: plantedLeg(at(hip, frame(up, forward), [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side) => grips[side < 0 ? 0 : 1].arm,
    handAims: (side) => grips[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  const links = ([-1, 1] as const).flatMap((side): GymPiece[] => [
    rod('V handle', on(handle - 7, side * gripX, drop), on(handle + 7, side * gripX, drop), 1.5, 'iron', 'grip'),
    rod('V handle link', on(handle + 7, side * gripX, drop), on(handle + 7), 1, 'iron', 'grip'),
    rod('V handle link', on(handle - 7, side * gripX, drop), on(handle - 7), 1, 'iron', 'grip'),
  ]);
  pose.gym = [
    rod('landmine bar', on(0), on(length), 1.4, 'steel', 'grip'),
    { name: 'landmine plate', shape: 'disc', center: on(plate), axis: bar, radius: plateRadius, thickness: 6, tone: 'iron', role: 'solid' },
    slab('landmine base', [0, 1.5, pivot[2] - 2], [30, 3, 26]),
    rod('landmine pivot', [-6, 3.5, pivot[2]], [6, 3.5, pivot[2]], 3.4, 'iron'),
    ...links,
  ];
  pose.loads = [{ kg, center: on(handle) }];
  pose.effort = at(back.chest, back.frame, [0, -14, -8]);
  return pose;
}

// Lat pulldown: seated facing the tower, the thighs held down by the pads.
const pulldown = {
  hip: [0, 49, 0] as Vec, seat: 41.2, lean: [-4 * deg, -17 * deg], gripX: 33, pulley: [0, 204, 16] as Vec, tower: 82,
  footX: 17, footZ: 38, chestBar: [-3.5, 14.5],
};

export function latPulldown(p: number): Pose {
  const pulled = span(p, .06, .42) * (1 - span(p, .52, .96));
  const { hip, seat, lean, gripX, pulley, tower, footX, footZ, chestBar } = pulldown;
  const back = flatBack(hip, lerp(lean[0], lean[1], pulled));
  const shoulders = both((side) => at(back.chest, back.frame, [side * 14, lerp(5, -1.5, pulled), lerp(0, -1.5, pulled)]));
  // From straight arms under the pulley to just in front of the upper chest, passing clear of the face.
  const start = flatBack(hip, lean[0]).chest, end = at(flatBack(hip, lean[1]).chest, flatBack(hip, lean[1]).frame, [0, ...chestBar] as unknown as Vec);
  const topZ = start[2] + 15;
  const topShoulder = at(start, back.frame, [14, 5, 0]);
  const topY = last(120, 190, (y) => armNeeded(topShoulder, [gripX, y, topZ], lateral, -1) <= straightArm - .3);
  const bar: Vec = [0, lerp(topY, end[1], pulled), lerp(topZ, end[2], pulled) + 3 * Math.sin(Math.PI * pulled)];
  const grips = both((side) => gripBar(shoulders[side < 0 ? 0 : 1], add(bar, [side * gripX, 0, 0]), lateral, -1, [side * .5, -1, -.25]));
  const pose = assemble({
    spine: back.spine, chest: back.frame, head: slerp(back.frame.up, up, .5), hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, footX, 12 * deg, footZ);
      return { leg: reach(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, [side * .1, 1, .6], lengths.thigh, lengths.shin), foot: toe };
    },
    arms: (side) => grips[side < 0 ? 0 : 1].arm,
    handAims: (side) => grips[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  const thigh = pose.halves[1].leg, share = .68;
  const pad = add(thigh[0], scale(sub(thigh[1], thigh[0]), share));
  const padY = pad[1] + 11.4, padZ = pad[2] + 1;
  const ring = along(bar, sub(pulley, bar), 5);
  pose.gym = [
    // The ends of the wide bar slope down.
    rod('pulldown bar', add(bar, [-42, 0, 0]), add(bar, [42, 0, 0]), 1.4, 'steel', 'grip'),
    ...([-1, 1] as const).map((side) => rod('pulldown bar end', add(bar, [side * 42, 0, 0]), add(bar, [side * 56, -6, 0]), 1.4, 'steel', 'grip')),
    rod('bar hook', bar, ring, .9, 'steel', 'drawn'),
    slab('seat', [0, seat - 3, -2], [36, 6, 36], 'pad', 'support'),
    slab('seat post', [0, (seat - 6) / 2, -2], [8, seat - 6, 8]),
    slab('floor beam', [0, 2, 38], [9, 4, 90]),
    slab('pad post', [0, padY / 2, padZ], [4.5, padY, 4.5]),
    ...([-1, 1] as const).map((side) => rod('thigh pad', [side * 4, padY, padZ], [side * 27, padY, padZ], 5, 'pad', 'support')),
    ...cableTower(tower, pulley, ring, pulley[1] - topY - 8),
  ];
  pose.effort = at(back.chest, back.frame, [0, -14, -8]);
  return pose;
}

// Dumbbell biceps curl: both arms, palms forward, the elbows staying by the ribs.
const curl = { kg: 10, from: 17 * deg, to: 128 * deg, upper: [4 * deg, 11 * deg], out: 7 * deg, carry: 14 * deg, turnIn: 13 * deg };

export function dumbbellCurl(p: number): Pose {
  const up_ = span(p, .06, .42) * (1 - span(p, .5, .96));
  // The hips and shoulders lean back a touch as the weights come forward.
  const lean = lerp(0, -1.5 * deg, up_);
  const hip: Vec = [0, stance.ankleHeight + 83.2, lerp(.5, 1.2, up_)];
  const back = flatBack(hip, lean);
  const bend = lerp(curl.from, curl.to, up_), swing = lerp(curl.upper[0], curl.upper[1], up_);
  const arms = both((side) => {
    const shoulder = at(back.chest, back.frame, [side * 14.5, 0, 0]);
    const upper = unit([side * Math.sin(curl.out), -Math.cos(swing), Math.sin(swing)]);
    const elbow = along(shoulder, upper, lengths.upper);
    const total = swing + bend;
    const fore = unit([side * Math.sin(lerp(curl.carry, 10 * deg, up_)), -Math.cos(total), Math.sin(total)]);
    const wrist = along(elbow, fore, lengths.fore);
    // The handle lies across the palm, its thumb end turned a little toward the shoulder.
    const turnIn = curl.turnIn * span(up_, 0, .15);
    const handle: Vec = [Math.cos(turnIn), side * Math.sin(turnIn) * Math.sin(total), side * Math.sin(turnIn) * Math.cos(total)];
    const fingers = across(fore, handle);
    const palm = cross(fingers, handle);
    const center = add(wrist, add(scale(fingers, 8.2), scale(palm, 3.2)));
    return { arm: [shoulder, elbow, wrist] as const, aim: { fingers, palm }, center, handle };
  });
  const pose = assemble({
    spine: back.spine, chest: back.frame, head: up, hands: ['wrap', 'wrap'], feet: ['flat', 'flat'],
    legs: (side) => {
      const { ankle, toe } = foot(side, 12, 8 * deg);
      return { leg: plantedLeg(add(hip, [side * stance.hipHalfWidth, 0, 0]), ankle, toe), foot: toe };
    },
    arms: (side) => [...arms[side < 0 ? 0 : 1].arm],
    handAims: (side) => arms[side < 0 ? 0 : 1].aim,
    handShapes: () => fist,
  });
  pose.gym = arms.flatMap(({ center, handle }) => dumbbell(center, handle, 5.5));
  pose.loads = arms.map(({ center }) => ({ kg: curl.kg, center }));
  pose.effort = midpoint(arms[1].arm[0], arms[1].arm[1]);
  return pose;
}
