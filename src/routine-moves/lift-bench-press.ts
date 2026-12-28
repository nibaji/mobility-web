// Barbell presses of the bench tab: the paused bench press and the standing overhead press.
import { add, along, lengths, up as skyward } from '../exercises/rig.ts';
import type { GymPiece, HandAim, Pose, Vec } from '../exercises/rig.ts';
import { barbell } from '../three/gym.ts';
import { span, stance } from './common.ts';
import { armTo, deg, lerp, lifter, standingHeight, wristFor } from './lift-bench-kit.ts';
import { keyframes } from './mat-lib.ts';
import { foot, frame, plantedLeg } from './sd-kit.ts';

/** A hand under a pressed bar: the wrist bends back until the bar lies over the forearm. */
function pressHand(back: number): HandAim {
  return { fingers: [0, Math.cos(back), -Math.sin(back)], palm: [0, Math.sin(back), Math.cos(back)] };
}

// ---------------------------------------------------------------------------------------------
// Paused bench press. The figure lies face up with its head toward -z. The buttocks and upper back
// rest on the bench and the lower back arches off it; the shoulder blades are pulled back, so the
// shoulder joints lie nearer the bench than the spine does. The bar comes down to the lower chest,
// stays there without moving, and goes up and back until it is over the shoulders.
export const bench = {
  top: 43, width: 28, from: -88, to: 7,
  /** Height of the hip and chest centres, the slope of the spine at each end of the arch. */
  spine: 50.6, arch: 19 * deg,
  shoulder: [15, 0, -2.2] as Vec,
  grip: 34, foot: { x: 27, z: 33, toeOut: 20 * deg },
  /** Height and depth of the bar on the chest and at arm's length. */
  low: { y: 63.6, z: -34.5 }, high: { y: 108.4, z: -46.5 },
  uprights: { x: 50, z: -72 },
};

function benchSpine(): Vec[] {
  const count = 10, chord = lengths.trunk / count;
  const points: Vec[] = [[0, bench.spine, 0]];
  for (let k = 0; k < count; k++) {
    const slope = bench.arch * (1 - 2 * (k + .5) / count);
    points.push(add(points[k], [0, chord * Math.sin(slope), -chord * Math.cos(slope)]));
  }
  return points;
}

const benchFrame: readonly GymPiece[] = (() => {
  const { top, width, from, to, uprights } = bench;
  const middle = (from + to) / 2;
  const post = (x: number): GymPiece[] => [
    { name: 'upright', shape: 'box', center: [x, 50, uprights.z], size: [5, 100, 5], tone: 'frame', role: 'solid' },
    { name: 'upright foot', shape: 'box', center: [x, 2.5, uprights.z], size: [6, 5, 46], tone: 'frame', role: 'solid' },
    { name: 'bar hook', shape: 'box', center: [x, 93, uprights.z + 6], size: [5, 3, 9], tone: 'steel', role: 'solid' },
    { name: 'bar hook lip', shape: 'box', center: [x, 97, uprights.z + 9.5], size: [5, 6, 2], tone: 'steel', role: 'solid' },
  ];
  return [
    { name: 'bench pad', shape: 'box', center: [0, top - 4, middle], size: [width, 8, to - from], tone: 'pad', role: 'support' },
    { name: 'bench rail', shape: 'box', center: [0, top - 11, middle], size: [8, 6, to - from - 8], tone: 'frame', role: 'solid' },
    { name: 'bench leg', shape: 'box', center: [0, 16, -8], size: [6, 32, 6], tone: 'frame', role: 'solid' },
    { name: 'bench foot', shape: 'box', center: [0, 2.5, -8], size: [36, 5, 6], tone: 'frame', role: 'solid' },
    ...post(-uprights.x), ...post(uprights.x),
    { name: 'upright brace', shape: 'box', center: [0, 26, uprights.z], size: [2 * uprights.x, 6, 5], tone: 'frame', role: 'solid' },
  ];
})();

export function pausedBenchPress(p: number): Pose {
  const { low, high, grip } = bench;
  const [height] = keyframes(p, [[0, [1]], [.06, [1]], [.4, [0]], [.62, [0]], [.88, [1]], [1, [1]]]);
  // Off the chest the bar drifts back a little more than evenly: the slight J of a bench press.
  const drift = height + .1 * Math.sin(height * Math.PI);
  const bar: Vec = [0, lerp(low.y, high.y, height), lerp(low.z, high.z, drift)];
  const spine = benchSpine();
  const chest = frame([0, -Math.sin(bench.arch * .9), -Math.cos(bench.arch * .9)], skyward);
  const aim = pressHand(24 * deg);
  return lifter({
    spine, chest, shoulder: bench.shoulder, head: [0, .02, -1], face: skyward, feet: 'flat',
    arm: (side, shoulder) => ({ arm: armTo(shoulder, wristFor([side * grip, bar[1], bar[2]], aim, 7.4), [side * .1, -1, .65]), aim }),
    leg: (side) => {
      const { ankle, toe } = foot(side, bench.foot.x, bench.foot.toeOut, bench.foot.z);
      return { leg: plantedLeg([side * stance.hipHalfWidth, bench.spine, 0], ankle, toe, [side * .1, 1, 0]), foot: toe };
    },
    gym: () => [...benchFrame, ...barbell(bar)],
    loads: () => [{ kg: 60, center: bar }],
  });
}

// ---------------------------------------------------------------------------------------------
// Standing overhead press. The bar starts on the upper chest in front of the neck. The trunk leans
// back a little and the chin draws in so the bar can pass the face in a straight line; once it is
// above the forehead the head and hips come back under it and the shoulder blades lift to finish.
export const press = {
  footX: 14, toeOut: 12 * deg, grip: 29,
  low: { y: 141, z: 10.4 }, plate: 15, high: { y: 205, z: 3.2 },
};

export function standingOverheadPress(p: number): Pose {
  const { low, high, grip } = press;
  const [height] = keyframes(p, [[0, [0]], [.08, [0]], [.4, [1]], [.52, [1]], [.92, [0]], [1, [0]]]);
  // 1 while the bar passes the face, 0 once it is above the head.
  const passing = 1 - span(height, .42, .85);
  const under = span(height, .4, 1);
  const bar: Vec = [0, lerp(low.y, high.y, height), low.z + 1.4 * span(height, 0, .2) * passing + (high.z - low.z) * under];
  const lean = lerp(0, 7 * deg, passing), hipZ = 4.2 * passing - .5;
  const hip: Vec = [0, standingHeight(press.footX, hipZ), hipZ];
  const count = 6, chord = lengths.trunk / count;
  const spine: Vec[] = [hip];
  // The lean grows up the spine, so the pelvis stays nearly upright.
  const slope = (share: number) => -lean * (.5 + share);
  for (let k = 0; k < count; k++) {
    const angle = slope((k + .5) / count);
    spine.push(along(spine[k], [0, Math.cos(angle), Math.sin(angle)], chord));
  }
  const last = slope(1 - .5 / count);
  const chest = frame([0, Math.cos(last), Math.sin(last)], [0, 0, 1]);
  const tuck = last - lerp(-3, 9, passing) * deg;
  const aim = pressHand(lerp(30, 22, span(height, 0, .5)) * deg);
  return lifter({
    spine, chest, shoulder: [14, lerp(.5, 4.5, span(height, .3, 1)), lerp(2, 0, span(height, 0, .6))],
    head: [0, Math.cos(tuck), Math.sin(tuck)], feet: 'flat',
    arm: (side, shoulder) => ({ arm: armTo(shoulder, wristFor([side * grip, bar[1], bar[2]], aim, 7.4), [side * lerp(1.1, .1, span(height, 0, .35)), -1, lerp(.45, .6, span(height, 0, .3))]), aim }),
    leg: (side) => {
      const { ankle, toe } = foot(side, press.footX, press.toeOut);
      return { leg: plantedLeg([side * stance.hipHalfWidth, hip[1], hip[2]], ankle, toe), foot: toe };
    },
    gym: () => barbell(bar, { plate: press.plate }),
    loads: () => [{ kg: 35, center: bar }],
  });
}
