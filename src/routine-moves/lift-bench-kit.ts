// Shared pieces for the bench tab's lifts (lift-bench-*.ts): a figure assembler whose shoulder blades
// can slide, and hands that close around a bar. Centimetres, y up, the standing figure faces +z.
import { add, along, lengths, reach, scale } from '../exercises/rig.ts';
import type { FootMode, GymPiece, HandAim, HandShape, Limb, Pose, Side, Vec } from '../exercises/rig.ts';
import { stance } from './common.ts';
import { across, at } from './sd-kit.ts';
import type { Frame } from './sd-kit.ts';

export const deg = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Fingers and thumb closed around a bar about 3 cm thick. */
export const barGrip: HandShape = { knuckles: 1.35, fingers: 1.5, thumbIn: .7 };

/** From the wrist joint toward the palm to the centre of a bar of radius 1.4 lying in the hand. */
const palmDepth = 3.2;

/** The wrist of a hand that holds a bar through `point`, `reachAlong` cm from the wrist along the fingers. */
export function wristFor(point: Vec, { fingers, palm }: HandAim, reachAlong = 8.2): Vec {
  return add(point, add(scale(fingers, -reachAlong), scale(palm, -palmDepth)));
}

/** The point a hand holds: the inverse of `wristFor`. */
export function heldBy(wrist: Vec, { fingers, palm }: HandAim, reachAlong = 8.2): Vec {
  return add(wrist, add(scale(fingers, reachAlong), scale(palm, palmDepth)));
}

export interface Lifter {
  spine: readonly Vec[];
  chest: Frame;
  /** The right-hand shoulder joint in the chest frame: distance from the midline, lift and forward slide. */
  shoulder: Vec;
  head: Vec;
  /** The direction the face looks, before it is squared with `head`. Defaults to the chest's front. */
  face?: Vec;
  arm(side: Side, shoulder: Vec): { arm: Limb; aim: HandAim };
  leg(side: Side): { leg: Limb; foot: Vec };
  feet: FootMode;
  /** The hands' shape. Defaults to `barGrip`. */
  hand?: HandShape;
  gym(pose: Pose): readonly GymPiece[];
  loads?: (pose: Pose) => Pose['loads'];
}

export function lifter(figure: Lifter): Pose {
  const top = figure.spine.at(-1)!;
  const [wide, lift, ahead] = figure.shoulder;
  const parts = ([-1, 1] as const).map((side) => {
    const { arm, aim } = figure.arm(side, at(top, figure.chest, [side * wide, lift, ahead]));
    return { half: { arm, ...figure.leg(side) }, aim };
  });
  const head = figure.head;
  const pose: Pose = {
    halves: [parts[0].half, parts[1].half], spine: figure.spine, crown: along(top, head, 21),
    face: across(figure.face ?? figure.chest.fwd, head), effort: top,
    contacts: figure.feet === 'flat' ? parts.map(({ half }) => half.leg[2]) : [],
    hands: ['wrap', 'wrap'], feet: [figure.feet, figure.feet],
    handAims: [parts[0].aim, parts[1].aim], handShapes: [figure.hand ?? barGrip, figure.hand ?? barGrip],
  };
  pose.gym = figure.gym(pose);
  pose.loads = figure.loads?.(pose);
  return pose;
}

/** Hip-centre height that keeps soft, nearly straight legs over planted feet `footX` from the midline. */
export function standingHeight(footX: number, hipZ = 0) {
  return stance.ankleHeight + Math.sqrt(stance.legSpan ** 2 - (footX - stance.hipHalfWidth) ** 2 - hipZ ** 2);
}

export const armTo = (shoulder: Vec, wrist: Vec, elbow: Vec) => reach(shoulder, wrist, elbow, lengths.upper, lengths.fore);
