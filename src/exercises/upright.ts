import { add, along, body, forward, lengths, linked, mix, pulse, reach, smooth, sub, up } from './rig.ts';
import type { Half, Pose, Side, Vec } from './rig.ts';

// The side view uses these dimensions to show surface contact at the padded forearm and hand.
export const wallDepth = 24;
export const sideDepthScale = 1.18;
export const elbowRadius = 5;
export const handRadius = 3.3;
const wallElbowDepth = wallDepth - elbowRadius / sideDepthScale;
const wallHandDepth = wallDepth - handRadius / sideDepthScale;

function levelFoot(ankle: Vec, x: number, z: number): Vec {
  const span = Math.hypot(x, z);
  const nx = span < 1 ? 0 : x / span;
  const nz = span < 1 ? 1 : z / span;
  const drop = Math.min(2.2, Math.max(0, ankle[1] - 1));
  const reach = Math.sqrt(Math.max(1, 15 * 15 - drop * drop));
  return [ankle[0] + nx * reach, ankle[1] - drop, ankle[2] + nz * reach];
}

function heelToeFoot(rock: number): { ankle: Vec; toes: Vec; contact: Vec } {
  // Constant foot vector from ankle [0,6,0] to toes [0,3,15] (length sqrt(234)).
  if (rock < 0) {
    const theta = -rock;
    return {
      ankle: [0, 3 + 3 * Math.cos(theta) + 15 * Math.sin(theta), 15 + 3 * Math.sin(theta) - 15 * Math.cos(theta)],
      toes: [0, 3, 15],
      contact: [0, 0, 15],
    };
  }
  const theta = rock;
  return {
    ankle: [0, 3 + 3 * Math.cos(theta), -3 * Math.sin(theta)],
    toes: [0, 3 + 15 * Math.sin(theta), 15 * Math.cos(theta)],
    contact: [0, 0, -3.8],
  };
}

export function upright(id: number, p: number): Pose {
  const cycle = 2 * Math.PI * p;
  const pulseAmount = pulse(p);
  const local = p < .5 ? p * 2 : (p - .5) * 2;
  // Ex 16 & 17 start with the right leg (+1) free of the left support rail (-1), matching Sport Singapore guidance.
  const sideMoving: Side = id === 16 || id === 17 ? (p < .5 ? 1 : -1) : (p < .5 ? -1 : 1);
  const swingSign = id === 16 ? -1 : 1;
  const swing = (id === 15 || id === 16)
    ? swingSign * Math.sin(local * 2 * Math.PI) * Math.sin(local * Math.PI)
    : 0;
  const standingSupport = (id >= 15 && id <= 17) || id === 19;
  const seated = id === 2 || id === 3 || id === 18;
  const rock = id === 19 ? -Math.sin(cycle) * .35 : 0;
  const { ankle: rotatingAnkle, toes: rotatingToes, contact: rockContact } = heelToeFoot(rock);
  // Stand far enough from the wall that a one-arm slide can keep a soft elbow.
  const placeZ = id === 7 ? -12 : 0;
  const hipCenter: Vec = seated ? [0, 51, -13] : [0, 89.6 + (rotatingAnkle[1] - 6), rotatingAnkle[2] + placeZ];

  const chest = add(hipCenter, [0, 51, 0]);
  const crownDirection: Vec = id === 2 ? [0, 1, .32 * Math.sin(cycle)] : up;
  const face: Vec = id === 3
    ? [Math.sin(.86 * Math.sin(cycle)), 0, Math.cos(.86 * Math.sin(cycle))]
    : id === 2
      ? [0, -.7 * Math.sin(cycle), 1]
      : forward;
  const contact: Vec[] = [];

  const pose = body((side): Half => {
    const hip = add(hipCenter, [side * 10, 0, 0]);
    const roll = (id === 4 || id === 5) ? smooth(Math.min(1, p * 8, (1 - p) * 8)) : 0;
    const rollY = roll * 3 * Math.sin(cycle);
    let shoulder = add(chest, [
      13 * side,
      rollY,
      roll * 2 * (1 - Math.cos(cycle)) * (id === 4 ? 1 : -1),
    ]);
    let arm = linked(shoulder, [side * .06, -1, 0], [0, -1, 0], lengths.upper, lengths.fore);

    if (id === 6) {
      const angle = .26 + (Math.PI * .82 - .26) * pulseAmount;
      const direction: Vec = [0, -Math.cos(angle), Math.sin(angle)];
      arm = linked(shoulder, direction, direction, 25, 24);
    }
    if (id === 7) {
      // The next hand reaches the wall before the other leaves, so contact never drops.
      const span = (t: number, start: number, end: number) => smooth(Math.max(0, Math.min(1, (t - start) / (end - start))));
      const low = 134;
      const high = 152;
      let slide: number;
      let presence: number;
      if (side === -1) {
        slide = p < .44 ? pulse(p / .44) : 0;
        presence = p < .56 ? 1
          : p < .72 ? 1 - span(p, .56, .72)
          : p < .74 ? 0
          : p < .90 ? span(p, .74, .90)
          : 1;
      } else {
        presence = p < .40 ? 0
          : p < .56 ? span(p, .40, .56)
          : p < .88 ? 1
          : 1 - span(p, .88, 1);
        slide = p > .58 && p < .84 ? pulse((p - .58) / .26) : 0;
      }
      const onWall: Vec = [12 * side, low + (high - low) * slide, wallHandDepth];
      const atHip: Vec = [16 * side, 98, placeZ + 8];
      const target = mix(atHip, onWall, presence);
      arm = reach(shoulder, target, [side * .1, -1, .12], 25, 24);
      if (presence > .5) contact.push([arm[2][0], arm[2][1], wallDepth]);
    }
    if (id === 8) {
      // Keep the forearm on its vertical wall track. Allow the shoulder girdle
      // to elevate and glide as the fixed-length upper arm passes horizontal.
      const rise = -12 + 27 * pulseAmount;
      const outward = 3 + 2 * pulseAmount;
      const depth = Math.sqrt(lengths.upper ** 2 - rise ** 2 - outward ** 2);
      shoulder = [side * (13 + pulseAmount), chest[1] + 3 * pulseAmount, wallElbowDepth - depth];
      const elbow: Vec = [shoulder[0] + side * outward, shoulder[1] + rise, wallElbowDepth];
      const forearmDepth = wallHandDepth - wallElbowDepth;
      arm = [shoulder, elbow, [elbow[0], elbow[1] + Math.sqrt(24 ** 2 - forearmDepth ** 2), wallHandDepth]];
      contact.push([elbow[0], elbow[1], wallDepth], [arm[2][0], arm[2][1], wallDepth]);
    }
    if (standingSupport && side === -1) {
      arm = reach(shoulder, [-28, 106, 18], [0, -1, 0], 25, 24);
      contact.push(arm[2]);
    }

    let ankle = add(rotatingAnkle, [10 * side, 0, placeZ]);
    let leg = reach(hip, ankle, [0, 0, 1], 43, 41);
    let foot = id === 19 ? add(rotatingToes, [10 * side, 0, 0]) : along(ankle, [0, -.17, 1], 15);

    if (seated) {
      if (id === 18) {
        const restingAnkle: Vec = [10 * side, 6, 41];
        leg = reach(hip, restingAnkle, [0, 1, 1], 43, 41);
        ankle = leg[2];
        foot = along(ankle, [0, -.2, 1], 15);
      } else {
        leg = linked(hip, [0, -.1, 1], [0, -1, 0], 43, 41);
        ankle = leg[2];
        foot = along(ankle, [0, -.17, 1], 15);
      }
    }

    let airborne = 0;
    let active = 0;
    if (id >= 15 && id <= 17 && side === sideMoving) {
      const restBlend = 1 - Math.sin(local * Math.PI);
      const d = 83.6;
      const thighSoft = Math.acos((43 * 43 + d * d - 41 * 41) / (2 * 43 * d));
      const shinSoft = -Math.acos((41 * 41 + d * d - 43 * 43) / (2 * 41 * d));
      const standThigh: Vec = [0, -Math.cos(thighSoft), Math.sin(thighSoft)];
      const standShin: Vec = [0, -Math.cos(shinSoft), Math.sin(shinSoft)];
      const angle = swing * .52;
      if (id === 15) {
        // The thigh swings through the arc. Knee bend only picks the foot up, then stays soft.
        airborne = smooth(Math.min(1, local / .1, (1 - local) / .1));
        const hipAngle = Math.max(swing, 0) * .72 + Math.min(swing, 0) * .52;
        const kneeBend = (.16 + .38 * airborne) * (1 - .6 * Math.min(1, Math.abs(swing) / .4));
        const thighDir: Vec = [0, -Math.cos(hipAngle), Math.sin(hipAngle)];
        const shinAngle = hipAngle - kneeBend;
        const shinDir: Vec = [0, -Math.cos(shinAngle), Math.sin(shinAngle)];
        const swung = linked(hip, thighDir, shinDir, 43, 41);
        const target = mix(ankle, swung[2], airborne);
        const bend = mix(sub(leg[1], hip), sub(swung[1], hip), airborne);
        leg = reach(hip, target, bend, 43, 41);
      } else if (id === 16) {
        active = smooth(Math.min(1, local / .16, (1 - local) / .1));
        const activeBlend = 1 - active;
        const lateralAngle = angle * smooth(Math.min(1, Math.max(0, (local - .1) / .2)));
        const across = Math.max(0, -swing);
        const crossFront = smooth(Math.min(1, Math.max(0, (.65 - local) / .25)));
        const fwdHip = (.14 * crossFront + .05 * across + .26) * active;
        const shinZ = Math.max(.24, fwdHip * .7);
        const lean = Math.sin(lateralAngle) * side;
        const tDir = mix([lean * .42, -Math.cos(lateralAngle * .4), fwdHip], standThigh, activeBlend);
        const sDir = mix([lean * 1.15, -Math.cos(lateralAngle * .28), shinZ], standShin, activeBlend);
        leg = linked(hip, tDir, sDir, 43, 41);
      } else {
        const a = pulse(local);
        const yaw = side * (.9 * (1 - Math.cos(local * 2 * Math.PI)) * .5);
        const flex = a * 1.05;
        const tDir = mix([Math.sin(yaw) * Math.sin(flex), -Math.cos(flex), Math.cos(yaw) * Math.sin(flex)], standThigh, restBlend);
        const kneeAim: Vec = [Math.sin(yaw), 0, Math.cos(yaw) * Math.max(0, Math.sin(flex))];
        const sDir = mix([kneeAim[0] * .42, -1, kneeAim[2] * .42], standShin, restBlend);
        leg = linked(hip, tDir, sDir, 43, 41);
      }
      if (id === 16 || id === 17) {
        const lift = smooth(Math.min(1, local / .20, (1 - local) / .20));
        const rise = id === 16 ? 3 : 4;
        leg = reach(hip, add(leg[2], [0, rise * lift, 0]), sub(leg[1], hip), 43, 41);
      }
      ankle = leg[2];
      const kneeFromHip = sub(leg[1], hip);
      const atHome = (id === 15 && airborne === 0) || (id === 16 && active === 0) || (id === 17 && (local === 0 || local === 1));
      if (atHome) {
        foot = along(ankle, [0, -.17, 1], 15);
      } else if (id === 15) {
        foot = levelFoot(ankle, 0, 1);
      } else if (id === 17) {
        foot = levelFoot(ankle, kneeFromHip[0], kneeFromHip[2]);
      } else {
        foot = levelFoot(ankle, kneeFromHip[0] * .35, 16);
      }
    } else if (!(id === 18 && side === sideMoving)) {
      const contactPoint: Vec = id === 19 ? rockContact : [0, 0, ankle[2]];
      contact.push(add(contactPoint, [side * 10, 0, 0]));
    }

    if (id === 18 && side === sideMoving) {
      const lift = smooth(Math.min(1, local / .14, (1 - local) / .14));
      const u = Math.max(0, Math.min(1, (local - .14) / .72));
      const circle = u <= .5
        ? 2 * Math.PI * smooth(u * 2)
        : 2 * Math.PI * (1 - smooth((u - .5) * 2));
      const radius = lift * 10;
      const elevatedAnkle = mix([10 * side, 6, 41], [10 * side, 15, 49], lift);
      leg = reach(hip, elevatedAnkle, [0, 1, 1], 43, 41);
      ankle = leg[2];
      const footDir = mix([0, -.2, 1], [Math.sin(circle) * radius / 15, (.2 - Math.cos(circle) * .65) * radius / 15, 1], lift);
      foot = along(ankle, footDir, 15);
    }

    if (seated) {
      const thigh = mix(hip, leg[1], .44);
      arm = reach(shoulder, add(thigh, [0, 9.25, 0]), [side, -1, 0], 25, 24);
      contact.push([arm[2][0], arm[2][1] - 1.8, arm[2][2] + 3]);
    }
    return { arm, leg, foot };
  }, [hipCenter, chest], crownDirection, face, contact, chest);

  if (id === 2 || id === 3) pose.effort = along(chest, crownDirection, 9);
  else if (id === 7) pose.effort = pose.halves[p < .5 ? 0 : 1].arm[0];
  else if (id >= 15 && id <= 17) pose.effort = pose.halves[sideMoving === -1 ? 0 : 1].leg[0];
  else if (id === 18) pose.effort = pose.halves[sideMoving === -1 ? 0 : 1].leg[2];
  else if (id === 19) pose.effort = add(pose.halves[0].leg[1], [0, -20, 0]);

  if (id === 6) pose.wand = [pose.halves[0].arm[2], pose.halves[1].arm[2]];
  if (id === 7 || id === 8) pose.prop = 'wall';
  if (seated) pose.prop = 'chair';
  if (standingSupport) pose.prop = 'rail';
  return pose;
}
