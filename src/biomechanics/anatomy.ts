// Joint angles of a pose in anatomical frames. Everything is measured against the segment the joint
// hangs from, never against the room, so signs hold for a figure that stands, kneels or lies down.
import { Quaternion, Vector3 } from 'three';
import type { Pose, Vec } from '../exercises/rig.ts';
import {
  ankleRange, armAcrossMax, armBehindMax, armTurnRange, hipFlexionRange, hipSideRange, hipTurnRange, kneeRange, limits, shinTwistRange,
} from './limits.ts';
import type { LimitId, Range } from './limits.ts';

const deg = 180 / Math.PI;
export const v = (p: Vec) => new Vector3(...p);
const sub = (a: Vector3, b: Vector3) => a.clone().sub(b);
const flat = (a: Vector3, n: Vector3) => a.clone().addScaledVector(n, -a.dot(n));
const asin = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) * deg;
const angle = (a: Vector3, b: Vector3) => a.angleTo(b) * deg;

/** Right-handed anatomical axes: `right` is the figure's own right. */
export interface Frame { right: Vector3; up: Vector3; front: Vector3 }

function frame(up: Vector3, rightHint: Vector3): Frame {
  const u = up.clone().normalize();
  const right = flat(rightHint, u).normalize();
  return { right, up: u, front: u.clone().cross(right) };
}

/** A rendered hand or shoe: orientation of its group. Hand: x fingers, -y palm. Shoe: x toes, y instep. */
export interface Rendered { hands: readonly Quaternion[]; feet: readonly Quaternion[]; thumbs: readonly Vector3[] }
export interface Loads { hand: readonly boolean[]; foot: readonly boolean[]; toeBend: readonly number[] }

export interface Reading { id: LimitId; side?: 'left' | 'right'; value: number; range: Range; angular: boolean }

/**
 * Positive when halves[1] is the figure's right side, negative when halves[0] is. The face and the knees both point
 * to the front of the body; the knees settle it when the head is turned a long way.
 */
export function rightness(pose: Pose) {
  const [first, second] = pose.halves;
  const chest = v(pose.spine.at(-1)!);
  // The front if halves[1] is on the right.
  const front = (up: Vector3, a: Vec, b: Vec) => up.clone().normalize().cross(sub(v(b), v(a)).normalize()).normalize();
  let score = v(pose.face).normalize().dot(front(sub(v(pose.crown), chest), first.arm[0], second.arm[0]));
  const pelvisFront = front(sub(v(pose.spine[1]), v(pose.spine[0])), first.leg[0], second.leg[0]);
  for (const { leg } of pose.halves) {
    const [hip, knee, ankle] = leg.map(v);
    const bulge = flat(sub(knee, hip), sub(ankle, hip).normalize());
    score += Math.max(-1, Math.min(1, bulge.dot(pelvisFront) / 8));
  }
  return score;
}

/** The pelvis follows the hip line and its own tilt; the ribcage follows the top of the spine and the shoulder line. */
function trunkFrames(pose: Pose, secondIsRight: boolean) {
  const spine = pose.spine.map(v);
  const flip = secondIsRight ? 1 : -1;
  const hipLine = sub(v(pose.halves[1].leg[0]), v(pose.halves[0].leg[0])).multiplyScalar(flip);
  const shoulderLine = sub(v(pose.halves[1].arm[0]), v(pose.halves[0].arm[0])).multiplyScalar(flip);
  return {
    pelvis: frame(pose.pelvis ? v(pose.pelvis) : sub(spine[1], spine[0]), hipLine),
    ribs: frame(sub(spine.at(-1)!, spine.at(-2)!), shoulderLine),
    chest: spine.at(-1)!,
  };
}

/** `child` relative to `parent`: bend forward and to the right (one swing), then turn to the right about the long axis. */
export function bendAndTurn(parent: Frame, child: Frame) {
  const swing = parent.up.angleTo(child.up) * deg;
  const ahead = child.up.dot(parent.front), aside = child.up.dot(parent.right), size = Math.hypot(ahead, aside) || 1;
  const back = new Quaternion().setFromUnitVectors(child.up, parent.up);
  const front = child.front.clone().applyQuaternion(back);
  return { forward: swing * ahead / size, side: swing * aside / size, turn: Math.atan2(front.dot(parent.right), front.dot(parent.front)) * deg };
}

/** The upper arm in the ribcage frame. `outward` points to this arm's own side. */
export function upperArm(ribs: Frame, outward: Vector3, humerus: Vector3, forearm: Vector3) {
  const out = humerus.dot(outward), ahead = humerus.dot(ribs.front);
  const elevation = angle(humerus, ribs.up.clone().negate());
  const plane = Math.atan2(ahead, out) * deg;
  // Tangents of the sphere of arm directions: `rising` lifts the arm, `around` moves it from the side to the front.
  const [c, s] = [Math.cos(plane / deg), Math.sin(plane / deg)];
  const around = outward.clone().multiplyScalar(-s).addScaledVector(ribs.front, c);
  const meridian = outward.clone().multiplyScalar(c).addScaledVector(ribs.front, s);
  const rising = meridian.multiplyScalar(Math.cos(elevation / deg)).addScaledVector(ribs.up, Math.sin(elevation / deg));
  const bent = flat(forearm, humerus);
  return { elevation, plane, behind: asin(-ahead), across: asin(-out), ahead, turn: Math.atan2(bent.dot(rising), bent.dot(around)) * deg };
}

/** The thigh in the pelvis frame: flexion, then abduction, then the turn that `behind` (where the shin folds) shows. */
export function hipAngles(pelvis: Frame, outward: Vector3, femur: Vector3, folds: Vector3) {
  const flexion = Math.atan2(femur.dot(pelvis.front), -femur.dot(pelvis.up));
  const neutral = pelvis.up.clone().multiplyScalar(-Math.sin(flexion)).addScaledVector(pelvis.front, -Math.cos(flexion));
  // Outward, perpendicular to the thigh and to the neutral folding direction. The shin swings inward as the hip turns out.
  const lateral = flat(flat(outward, femur), neutral).normalize();
  return { flexion: flexion * deg, side: asin(femur.dot(outward)), turn: Math.atan2(-folds.dot(lateral), folds.dot(neutral)) * deg };
}

/** Keeps an angle within half a turn of the middle of its range, so a wrap never hides or invents a failure. */
function unwrap(value: number, { low, high }: Range) {
  const middle = (low + high) / 2;
  return middle + ((value - middle + 540) % 360 + 360) % 360 - 180;
}

/** Below this bend (degrees) an elbow's hinge direction is too vague to split upper-arm from forearm turn; knees use 5 less. */
const hingeShows = 25;

/** Every joint reading of one frame with the limit that applies in that position. */
export function measure(pose: Pose, secondIsRight: boolean, rendered: Rendered, loads: Loads): Reading[] {
  const out: Reading[] = [];
  const add = (id: LimitId, value: number, side?: 'left' | 'right', range: Range = limits[id]) => {
    const angular = limits[id].unit === '°';
    out.push({ id, side, value: angular ? unwrap(value, range) : value, range, angular });
  };
  const { pelvis, ribs, chest } = trunkFrames(pose, secondIsRight);

  const trunk = bendAndTurn(pelvis, ribs);
  add('trunkFlexion', trunk.forward);
  add('trunkSide', trunk.side);
  add('trunkTurn', trunk.turn);
  const spine = pose.spine.map(v);
  for (let i = 2; i < spine.length; i++) {
    const [a, b] = [sub(spine[i - 1], spine[i - 2]), sub(spine[i], spine[i - 1])];
    // A bend is spread over the drawn trunk; short chords share it with their neighbours.
    add('spineCurve', angle(a, b) / Math.max(5, (a.length() + b.length()) / 2) * 10);
  }
  const crown = sub(v(pose.crown), chest);
  const head = frame(crown, crown.clone().normalize().cross(v(pose.face)).negate());
  const neck = bendAndTurn(ribs, head);
  add('neckFlexion', neck.forward);
  add('neckSide', neck.side);
  add('neckTurn', neck.turn);

  pose.halves.forEach((half, i) => {
    const isRight = (i === 1) === secondIsRight;
    const side = isRight ? 'right' : 'left';
    const own = (f: Frame) => f.right.clone().multiplyScalar(isRight ? 1 : -1);

    // Shoulder girdle, shoulder, elbow.
    const [shoulder, elbow, wrist] = half.arm.map(v);
    const offset = sub(shoulder, chest), ribsOut = own(ribs);
    const lift = offset.dot(ribs.up);
    add('girdleLift', lift, side);
    add('girdleForward', offset.dot(ribs.front), side);
    add('girdleWidth', offset.dot(ribsOut), side);
    const humerus = sub(elbow, shoulder).normalize(), fore = sub(wrist, elbow).normalize();
    const elbowBend = angle(humerus, fore);
    const arm = upperArm(ribs, ribsOut, humerus, fore);
    if (arm.elevation > 120) {
      add('overheadLift', lift, side, { low: limits.overheadLift.low * (arm.elevation - 120) / 60, high: limits.overheadLift.high });
    }
    if (arm.behind > 0) add('armBehind', arm.behind, side, { low: 0, high: armBehindMax(arm.elevation) });
    if (arm.across > 0) add('armAcross', arm.across, side, { low: 0, high: armAcrossMax(arm.elevation, arm.ahead) });
    if (elbowBend > hingeShows) add('armTurn', arm.turn, side, armTurnRange(arm.elevation, arm.plane));
    add('elbow', elbowBend, side);

    // Forearm turn and wrist, from the rendered hand.
    const handTurn = rendered.hands[i], thumb = rendered.thumbs[i];
    const fingers = new Vector3(1, 0, 0).applyQuaternion(handTurn), backOfHand = new Vector3(0, 1, 0).applyQuaternion(handTurn);
    if (elbowBend > hingeShows) {
      const thumbward = flat(thumb, fore);
      const midPosition = flat(humerus, fore).negate().normalize();
      const outside = humerus.clone().cross(fore).normalize().multiplyScalar(isRight ? 1 : -1);
      if (thumbward.length() > .3) add('forearmTurn', Math.atan2(thumbward.dot(outside), thumbward.dot(midPosition)) * deg, side);
    }
    add(loads.hand[i] ? 'wristBendLoaded' : 'wristBend', Math.atan2(-fore.dot(backOfHand), fore.dot(fingers)) * deg, side);
    add('wristSide', asin(-fore.dot(thumb)), side);

    // Hip, knee, ankle.
    const [hip, knee, ankle] = half.leg.map(v);
    const femur = sub(knee, hip).normalize(), shin = sub(ankle, knee).normalize();
    const kneeBend = angle(femur, shin);
    const pelvisOut = own(pelvis);
    const toes = new Vector3(1, 0, 0).applyQuaternion(rendered.feet[i]), instep = new Vector3(0, 1, 0).applyQuaternion(rendered.feet[i]);
    const heading = flat(toes, shin);
    const footSet = heading.length() > .25;
    heading.normalize();
    // A clearly bent knee shows its own hinge; a nearly straight one is read from the foot.
    const bent = kneeBend > hingeShows - 5;
    const folds = bent ? flat(shin, femur).normalize() : flat(heading.clone().negate(), femur).normalize();
    const hipRead = hipAngles(pelvis, pelvisOut, femur, folds);
    add('hipFlexion', hipRead.flexion, side, hipFlexionRange(kneeBend));
    add('hipSide', hipRead.side, side, hipSideRange(hipRead.flexion));
    // With the thigh nearly along the pelvis' side axis, flexion and rotation are the same turn: skip it.
    if (Math.abs(hipRead.side) < 80) {
      if (bent) add('hipTurn', hipRead.turn, side, hipTurnRange(hipRead.flexion, hipRead.side));
      else if (footSet) add('legTurn', hipRead.turn, side);
    }
    const shinUp = shin.clone().negate();
    const front = bent ? flat(femur, shin).normalize() : heading.clone();
    const outside = shinUp.clone().cross(front).multiplyScalar(isRight ? -1 : 1);
    if (bent) {
      add('knee', kneeBend, side, kneeRange(hipRead.flexion));
      if (footSet) add('shinTwist', Math.atan2(heading.dot(outside), heading.dot(front)) * deg, side, shinTwistRange(kneeBend));
    } else if (footSet) {
      const ahead = flat(heading, femur).normalize();
      const aside = femur.clone().cross(ahead).multiplyScalar(isRight ? 1 : -1);
      add('knee', -asin(shin.dot(ahead)), side, kneeRange(hipRead.flexion));
      add('kneeSideways', asin(shin.dot(aside)), side);
    }
    const flex = asin(toes.dot(shinUp));
    // On the toes, the drawn forefoot stays level, so the rearfoot pitch bends the toes and not the ankle.
    add(loads.foot[i] ? 'ankleLoaded' : 'ankle', flex, side, ankleRange(kneeBend, loads.foot[i]));
    if (loads.toeBend[i] > 1) add('toes', loads.toeBend[i], side);
    if (Math.abs(flex) < 80) {
      const level = flat(shinUp, toes).normalize();
      const footOut = toes.clone().cross(level).multiplyScalar(isRight ? 1 : -1);
      add('footRoll', Math.atan2(instep.dot(footOut), instep.dot(level)) * deg, side);
    }
  });
  return out;
}

/** Share of the combined spine allowance in use; above 1.35 the three directions cannot be had together. */
export function spineShare(list: readonly Reading[], ids: readonly LimitId[]) {
  return Math.sqrt(ids.reduce((sum, id) => {
    const reading = list.find((r) => r.id === id);
    if (!reading) return sum;
    const { low, high } = reading.range;
    return sum + (reading.value / (reading.value < 0 ? low : high)) ** 2;
  }, 0));
}
