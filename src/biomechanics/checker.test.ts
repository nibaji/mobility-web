// Proves the checker: a plain good pose passes everything, known positions read as the textbook angle,
// and each check catches a pose that is deliberately wrong in one way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { exercisePose } from '../exercises/movement.ts';
import { add, along, forward, lengths, linked, reach, sub, up } from '../exercises/rig.ts';
import type { HandAim, Half, Pose, Vec } from '../exercises/rig.ts';
import { bendAndTurn, hipAngles, measure, upperArm } from './anatomy.ts';
import type { Frame } from './anatomy.ts';
import { checkMovement, outsideHull } from './check.ts';
import { limits } from './limits.ts';
import { poseSubject } from './subjects.ts';

const seconds = 4;
const failures = (pose: (p: number) => Pose, id?: number, duration = seconds) =>
  checkMovement(poseSubject('test', duration, pose, id), { frames: 40 }).map((finding) => finding.id);
const clean = (name: string, pose: (p: number) => Pose, id?: number) => assert.deepEqual(failures(pose, id), [], name);
/** Limits that some bad pose below has been shown to trip. */
const proved = new Set<string>();
function caught(id: string, pose: (p: number) => Pose, scene?: number, duration?: number) {
  const found = failures(pose, scene, duration);
  assert.ok(found.some((name) => name.startsWith(id)), `expected "${id}", got ${JSON.stringify(found)}`);
  proved.add(id.replace(/^(right|left) /, '').replace(/:.*/, ''));
}

interface Change {
  hip?: Vec;
  ankle?: (side: number) => Vec;
  toes?: (side: number) => Vec;
  arm?: (shoulder: Vec, side: number) => Half['arm'];
  aim?: (side: number) => HandAim;
  shoulder?: (side: number) => Vec;
  extra?: Partial<Pose>;
}

/** Standing tall with soft knees and hanging arms, facing +z; halves[0] is the figure's right. */
function standing({ hip = [0, 89.6, 0], ankle = (side) => [10 * side, 6, 0], toes = () => [0, 0, 1], arm, aim, shoulder, extra }: Change = {}): Pose {
  const chest = add(hip, [0, lengths.trunk, 0]);
  const half = (side: 1 | -1): Half => {
    const joint = add(add(chest, [13 * side, 0, 0]), shoulder?.(side) ?? [0, 0, 0]);
    const foot = ankle(side);
    return {
      arm: arm?.(joint, side) ?? linked(joint, [side * .1, -1, 0], [side * .17, -1, .06], lengths.upper, lengths.fore),
      leg: reach(add(hip, [10 * side, 0, 0]), foot, forward, lengths.thigh, lengths.shin), foot: along(foot, toes(side), 15),
    };
  };
  return {
    halves: [half(-1), half(1)], spine: [hip, chest], crown: along(chest, up, 21), face: forward, effort: chest,
    contacts: [[-10, 0, 4], [10, 0, 4]], hands: ['hang', 'hang'], feet: ['flat', 'flat'],
    handAims: aim && [aim(-1), aim(1)], ...extra,
  };
}
type Leg = Half['leg'];
const withLegs = (change: (leg: Leg, side: number) => Leg, extra: Partial<Pose> = {}) => () => {
  const pose = standing();
  return { ...pose, halves: pose.halves.map((half, i) => { const leg = change(half.leg, i ? 1 : -1); return { ...half, leg, foot: along(leg[2], half.foot.map((value, k) => value - half.leg[2][k]) as unknown as Vec, 15) }; }) as [Half, Half], ...extra };
};
/** A spine that bends evenly through `degrees` toward a horizontal direction. */
const bent = (degrees: number, toward: Vec, twist = 0): Pose => {
  const pose = standing(), spine = [pose.spine[0]], turn = degrees * Math.PI / 180;
  for (let k = 0; k < 8; k++) spine.push(along(spine[k], add(up.map((value) => value * Math.cos(turn * (k + .5) / 8)) as unknown as Vec, toward.map((value) => value * Math.sin(turn * (k + .5) / 8)) as unknown as Vec), lengths.trunk / 8));
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0).cross(new Vector3(...toward)).normalize(), turn);
  const at = (point: Vec): Vec => new Vector3(...point).applyAxisAngle(new Vector3(0, 1, 0), twist).applyQuaternion(q).add(new Vector3(...spine[8])).toArray();
  return { ...pose, spine, crown: at([0, 21, 0]), face: sub(at(forward), spine[8]),
    halves: pose.halves.map((half, i) => ({ ...half, arm: linked(at([i ? 13 : -13, 0, 0]), [i ? .4 : -.4, -1, 0], [0, -1, .1], lengths.upper, lengths.fore) })) as [Half, Half] };
};
const wave = (p: number) => Math.sin(2 * Math.PI * p);

test('good poses pass every check: standing, on hands and knees, seated, face up and face down', () => {
  clean('standing', () => standing());
  // The resting position of a lesson in each posture, held still.
  clean('hands and knees', () => exercisePose(12, 0), 12);
  clean('seated', () => exercisePose(3, 0), 3);
  clean('face up', () => exercisePose(1, 0), 1);
  clean('face down', () => exercisePose(14, 0), 14);
});

const room: Frame = { right: new Vector3(-1, 0, 0), up: new Vector3(0, 1, 0), front: new Vector3(0, 0, 1) };
const near = (value: number, expected: number, label: string, slack = .5) => assert.ok(Math.abs(value - expected) < slack, `${label}: ${value.toFixed(1)}, expected ${expected}`);
const V = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();

test('hip angles read the textbook positions, on both sides', () => {
  for (const side of [-1, 1]) {
    const out = V(side, 0, 0);
    const read = (femur: Vector3, folds: Vector3) => hipAngles(room, out, femur, folds);
    // Sitting: thigh level, shin down.
    let hip = read(V(0, 0, 1), V(0, -1, 0));
    near(hip.flexion, 90, 'sitting flexion'); near(hip.side, 0, 'sitting side'); near(hip.turn, 0, 'sitting turn');
    // Sitting with the foot swung in toward the midline is outward rotation; swung out is inward.
    near(read(V(0, 0, 1), V(-side, -1, 0)).turn, 45, 'foot in');
    near(read(V(0, 0, 1), V(side, -1, 0)).turn, -45, 'foot out');
    // Standing with the knee folded behind; thigh drawn back; thigh out to the side.
    hip = read(V(0, -1, 0), V(0, 0, -1));
    near(hip.flexion, 0, 'standing flexion'); near(hip.turn, 0, 'standing turn');
    near(read(V(0, -1, -Math.tan(Math.PI / 9)), V(0, 0, -1)).flexion, -20, 'extension');
    near(read(V(side, -1, 0), V(0, 0, -1)).side, 45, 'abduction');
    near(read(V(-side * .5, -.8660254, 0), V(0, 0, -1)).side, -30, 'adduction');
  }
});

test('upper-arm angles read the textbook positions, on both sides', () => {
  for (const side of [-1, 1]) {
    const read = (humerus: Vector3, fore: Vector3) => upperArm(room, V(side, 0, 0), humerus, fore);
    // Out to the side: forearm forward is the middle, up is full outward rotation, down is inward.
    let arm = read(V(side, 0, 0), V(0, 0, 1));
    near(arm.elevation, 90, 'side lift'); near(arm.plane, 0, 'side plane'); near(arm.turn, 0, 'side middle');
    near(read(V(side, 0, 0), V(0, 1, 0)).turn, 90, 'side, forearm up');
    near(read(V(side, 0, 0), V(0, -1, 0)).turn, -90, 'side, forearm down');
    // Straight ahead: the same convention, with the forearm across the body as the middle.
    arm = read(V(0, 0, 1), V(-side, 0, 0));
    near(arm.plane, 90, 'front plane'); near(arm.turn, 0, 'front middle');
    near(read(V(0, 0, 1), V(0, 1, 0)).turn, 90, 'front, forearm up');
    near(read(V(0, -.7071, -.7071), V(0, 0, 1)).behind, 45, 'arm drawn back');
    near(read(V(-side, 0, 1), V(0, 1, 0)).across, 45, 'arm across the chest');
  }
});

test('trunk and neck angles read forward, right and rightward turn as positive', () => {
  const turned = (axis: Vector3, degrees: number): Frame => {
    const q = new Quaternion().setFromAxisAngle(axis, degrees * Math.PI / 180);
    return { right: room.right.clone().applyQuaternion(q), up: room.up.clone().applyQuaternion(q), front: room.front.clone().applyQuaternion(q) };
  };
  near(bendAndTurn(room, turned(V(1, 0, 0), 40)).forward, 40, 'forward bend');
  near(bendAndTurn(room, turned(V(0, 0, 1), 30)).side, 30, 'right side bend');
  near(bendAndTurn(room, turned(V(0, 1, 0), -50)).turn, 50, 'right turn');
});

test('joint angles do not depend on how the whole figure lies', () => {
  const angles = (rotation: Quaternion) => {
    const turn = (p: Vec): Vec => new Vector3(...p).applyQuaternion(rotation).toArray();
    const limb = (l: Half['arm']) => l.map(turn) as unknown as Half['arm'];
    const pose = standing({ arm: (s, side) => linked(s, [side, -.4, .5], [0, 1, .6], lengths.upper, lengths.fore), ankle: (side) => [14 * side, 30, 25 + 10 * side] });
    const aims = pose.halves.map(({ arm }, i) => {
      const fingers = new Vector3(...arm[2]).sub(new Vector3(...arm[1])).normalize();
      const thumb = new Vector3(i ? -1 : 1, 0, 0).addScaledVector(fingers, -fingers.x * (i ? -1 : 1)).normalize();
      return { fingers, thumb };
    });
    const hands = aims.map(({ fingers }) => new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), fingers).premultiply(rotation));
    const feet = [0, 1].map(() => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2).premultiply(rotation));
    return measure({ ...pose, halves: pose.halves.map(({ arm, leg, foot }) => ({ arm: limb(arm), leg: limb(leg), foot: turn(foot) })) as [Half, Half],
      spine: pose.spine.map(turn), crown: turn(pose.crown), face: turn(pose.face) }, false,
    { hands, feet, thumbs: aims.map(({ thumb }) => thumb.clone().applyQuaternion(rotation)) }, { hand: [false, false], foot: [false, false], toeBend: [0, 0] });
  };
  const upright = angles(new Quaternion());
  assert.ok(upright.length > 30);
  for (const [axis, turn] of [[V(1, 0, 0), -90], [V(1, 0, 0), 90], [V(0, 0, 1), 90], [V(1, 2, 3), 140]] as const) {
    angles(new Quaternion().setFromAxisAngle(axis, turn * Math.PI / 180)).forEach(({ id, side, value }, i) => near(value, upright[i].value, `${side ?? ''} ${id}`, .01));
  }
});

test('elbow, forearm and wrist limits catch bad arms', () => {
  // Elbows by the sides, forearms ahead.
  const ahead = (s: Vec, side: number) => linked(s, [side * .07, -1, 0], [side * .1, 0, 1], lengths.upper, lengths.fore);
  const level = (palm: (side: number) => Vec, fingers: Vec = [0, 0, 1]) => () => standing({ arm: ahead, aim: (side) => ({ fingers, palm: palm(side) }) });
  clean('palms up', level(() => [0, 1, 0]));
  clean('palms down', level(() => [0, -1, 0]));
  clean('palms in', level((side) => [-side, 0, 0]));
  caught('right forearmTurn', level((side) => [side, 0, 0]));
  caught('right wristBend', level(() => [0, .05, 1], [0, 1, -.05]));
  caught('right wristBend', level(() => [0, .5, -1], [0, -1, -.5]));
  // Both hands turned to the figure's left: past the thumb side on the right hand only.
  caught('right wristSide', level(() => [0, -1, 0], [1, 0, 1]));
  // Hands and knees with the forearms leaning far forward over flat hands.
  caught('right wristBendLoaded', () => { const pose = exercisePose(12, 0); return { ...pose, halves: pose.halves.map((half) => ({ ...half, arm: [half.arm[0], add(half.arm[2], [0, 19, 16]), half.arm[2]] as Half['arm'] })) as [Half, Half] }; }, 12);
  // The elbow folded past its range, and the upper arm turned so the forearm points straight back.
  caught('right elbow', () => standing({ arm: (s, side) => linked(s, [side * .5, -1, .3], [-side * .35, 1, 0], lengths.upper, lengths.fore) }));
  caught('right armTurn', () => standing({ arm: (s, side) => linked(s, [side * .25, -1, 0], [side * .3, 0, -1], lengths.upper, lengths.fore) }));
});

test('shoulder limits catch arms too far back, across and overhead without the blade', () => {
  const straight = (direction: (side: number) => Vec) => () => standing({ arm: (s, side) => linked(s, direction(side), direction(side), lengths.upper, lengths.fore), extra: { hands: ['open', 'open'] } });
  clean('arms out', straight((side) => [side, 0, .2]));
  caught('right armBehind', straight((side) => [side * .2, 0, -1]));
  caught('right armAcross', straight((side) => [-side * 1.6, 0, 1]));
  const raised = (lift: number) => () => standing({ shoulder: () => [0, lift, 0], arm: (s, side) => linked(s, [side * .25, 1, .15], [side * .1, 1, .1], lengths.upper, lengths.fore), extra: { hands: ['open', 'open'] } });
  clean('overhead with the shoulders lifting', raised(4));
  caught('right overheadLift', raised(0));
  caught('right girdleLift', () => standing({ shoulder: () => [0, 12, 0] }));
});

test('trunk and neck limits catch impossible turns and bends', () => {
  const face = (degrees: number): Vec => [Math.sin(degrees * Math.PI / 180), 0, Math.cos(degrees * Math.PI / 180)];
  clean('head turned 70', () => standing({ extra: { face: face(70) } }));
  caught('neckTurn', () => standing({ extra: { face: face(100) } }));
  caught('neckFlexion', () => { const pose = standing(); return { ...pose, crown: along(pose.spine.at(-1)!, [0, .2, 1], 21), face: [0, -1, .2] }; });
  caught('trunkTurn', () => standing({ shoulder: (side) => [-13 * side * (1 - Math.cos(1.3)), 0, 13 * side * Math.sin(1.3)] }));
  const kink = (angle: number): Pose => {
    const pose = standing();
    const waist = add(pose.spine[0], [0, 20, 0]), chest = along(waist, [0, Math.cos(angle), Math.sin(angle)], 31);
    return { ...pose, spine: [pose.spine[0], waist, chest] };
  };
  caught('spineCurve', () => kink(2.3));
  caught('neckSide', () => { const pose = standing(); return { ...pose, crown: along(pose.spine[1], [1, .5, 0], 21) }; });
  const upright = failures(() => bent(30, forward));
  assert.ok(!upright.some((id) => /trunk|spine|neck/.test(id)), `an even 30 degree bend passes: ${upright}`);
  caught('trunkFlexion', () => bent(130, forward));
  caught('trunkFlexion', () => bent(70, [0, 0, -1]));
  caught('trunkSide', () => bent(60, [1, 0, 0]));
  // Each direction inside its own limit, all three together outside what the discs allow.
  const all = failures(() => bent(68, [.7071, 0, .7071], .9));
  assert.ok(all.includes('trunkCombined') && !all.includes('trunkSide') && !all.includes('trunkTurn') && !all.includes('trunkFlexion'), JSON.stringify(all));
  caught('right girdleForward', () => standing({ shoulder: () => [0, 0, 11] }));
  caught('right girdleWidth', () => standing({ shoulder: (side) => [8 * side, 0, 0] }));
});

test('leg limits catch hips, knees and ankles past their range', () => {
  // A straight leg kicked forward past the hamstrings' length; the same thigh is fine with the knee bent.
  const kick = (knee: number) => () => {
    const pose = standing(), [, left] = pose.halves, hip = left.leg[0], t = 115 * Math.PI / 180, s = t - knee;
    const leg = linked(hip, [0, -Math.cos(t), Math.sin(t)], [0, -Math.cos(s), Math.sin(s)], lengths.thigh, lengths.shin);
    return { ...pose, contacts: [pose.contacts[0]], halves: [pose.halves[0], { ...left, leg, foot: along(leg[2], [0, Math.sin(s), Math.cos(s)], 15) }] as [Half, Half], feet: ['flat', 'free'] as Pose['feet'] };
  };
  caught('left hipFlexion', kick(.05));
  assert.ok(!failures(kick(1.6)).includes('left hipFlexion'), 'the bent knee frees the hip');
  // Knees bending backward, and folding completely flat.
  caught('right knee', withLegs(([hip, , ankle]) => reach(hip, ankle, [0, 0, -1], lengths.thigh, lengths.shin)));
  // Thighs level ahead with both feet swung out (then in) as far as level.
  for (const way of [1, -1]) caught('right hipTurn', withLegs(([hip], side) => linked(hip, [0, 0, 1], [side * way, .1 * -way, 0], lengths.thigh, lengths.shin)));
  // The foot points sideways while the bent knee points ahead.
  caught('right shinTwist', () => standing({ hip: [0, 60, -14], toes: (side) => [side, 0, .1] }));
  caught('right ankleLoaded', () => standing({ hip: [0, 45, 30] }));
  caught('right hipSide', withLegs(([hip], side) => linked(hip, [side, -.4, 0], [side, -.4, .05], lengths.thigh, lengths.shin)));
  caught('right knee', withLegs(([hip]) => linked(hip, [0, 0, 1], [0, -.1, -1], lengths.thigh, lengths.shin)));
  caught('right legTurn', () => standing({ toes: (side) => [side, 0, -.1] }));
  caught('right kneeSideways', () => { const pose = standing({ hip: [0, 89, 0] }); return { ...pose, halves: pose.halves.map((half, i) => ({ ...half, leg: reach(half.leg[0], half.leg[2], [i ? 1 : -1, 0, 0], lengths.thigh, lengths.shin) })) as [Half, Half] }; });
  // A lifted foot pulled up against the shin, one rolled onto its side, and toes folded right under the heel.
  const lifted = (extra: Partial<Pose>) => withLegs(([hip]) => linked(hip, [0, -.3, 1], [0, -1, 0], lengths.thigh, lengths.shin), { feet: ['free', 'free'], ...extra });
  caught('right ankle', lifted({ footAims: [[0, 1, .8], [0, 1, .8]] }));
  caught('right footRoll', lifted({ footAims: [forward, forward], soleAims: [[1, -.3, 0], [-1, -.3, 0]] }));
  caught('right toes', () => { const pose = standing({ hip: [0, 100, 0], ankle: (side) => [10 * side, 16, 0], toes: () => [0, -1, .02] }); return { ...pose, feet: ['toes', 'toes'] }; });
});

test('balance uses the support that is really there', () => {
  near(outsideHull([5, 0], [[-1, -1], [1, -1], [1, 1], [-1, 1]]), 4, 'outside a square');
  caught('balanceStatic', () => standing({ hip: [0, 85, 26] }));
  // Swaying 12 cm inside the feet: fine over 8 seconds, impossible in half a second.
  const wide = (p: number) => standing({ hip: [6 * wave(p), 87, 0], ankle: (side) => [16 * side, 6, 0], extra: { contacts: [[-16, 0, 4], [16, 0, 4]] } });
  assert.deepEqual(failures(wide, undefined, 8), []);
  caught('balanceMoving', wide, undefined, .5);
  caught('friction', wide, undefined, .5);
  // Without its hands, the same hands-and-knees pose tips forward.
  const lifted = () => { const pose = exercisePose(12, 0); return { ...pose, contacts: [], halves: pose.halves.map((half) => ({ ...half, arm: linked(half.arm[0], [0, -.2, 1], [0, 0, 1], lengths.upper, lengths.fore) })) as [Half, Half] }; };
  caught('balanceStatic', lifted, 12);
  caught('support', () => standing({ hip: [0, 140, 0], ankle: (side) => [10 * side, 57, 0] }));
});

test('overlap, floor and prop checks catch bodies passing through things', () => {
  const crossed = () => standing({ arm: (s, side) => linked(s, [side * .1, -1, .5], [-side, -.05, .02], lengths.upper, lengths.fore) });
  caught('overlap: right forearm / left forearm', crossed);
  caught('overlap: right forearm / trunk', () => standing({ arm: (s, side) => linked(s, [side * .1, -1, -.05], [-side, 0, .1], lengths.upper, lengths.fore) }));
  caught('overlap: right shin / left shin', () => standing({ ankle: (side) => [-2 * side, 6, 0] }));
  caught('squash: trunk', () => { const pose = exercisePose(1, 0); const low = (p: Vec): Vec => [p[0], p[1] - 4, p[2]]; return { ...pose, spine: pose.spine.map(low) }; }, 1);
  caught('throughFloor: head', () => { const pose = exercisePose(14, 0); return { ...pose, crown: along(pose.spine.at(-1)!, [0, -1, 1], 21), hands: ['floor', 'floor'], feet: ['kneel', 'kneel'] }; });
  caught('through wall: head', () => { const pose = exercisePose(8, 0); const move = (q: Vec) => add(q, [0, 0, 30]); return { ...pose, spine: pose.spine.map(move), crown: move(pose.crown) }; }, 8);
  caught('through kettlebell body: trunk', () => standing({ extra: { held: { kind: 'kettlebell', center: [0, 115, 12], normal: up } } }));
  caught('through chair', () => { const pose = exercisePose(3, 0); return { ...pose, spine: pose.spine.map((p): Vec => add(p, [0, -8, 0])) }; }, 3);
  caught('seat', () => { const pose = exercisePose(3, 0); return { ...pose, spine: pose.spine.map((p): Vec => add(p, [0, 12, 0])) }; }, 3);
  caught('overlap: right upper arm / trunk', () => standing({ arm: (s, side) => linked(s, [-side * .3, -1, 0], [side * .3, -1, 0], lengths.upper, lengths.fore) }));
});

test('contact checks catch floating, hovering and sliding parts', () => {
  caught('contactGap: point 1', () => standing({ ankle: (side) => [10 * side, side < 0 ? 9 : 6, 0] }));
  caught('hover: right foot', () => standing({ ankle: (side) => [10 * side, side < 0 ? 8 : 6, 0] }));
  // Both feet skate 5 cm each way with the body.
  caught('slip: right foot', (p) => standing({ hip: [0, 89.6, 5 * wave(p)], ankle: (side) => [10 * side, 6, 5 * wave(p)], extra: { contacts: [] } }));
  const crawl = (p: number) => { const pose = exercisePose(12, 0), move = (q: Vec): Vec => add(q, [0, 0, 8 * wave(p)]); const limb = (l: Leg) => l.map(move) as unknown as Leg;
    return { ...pose, contacts: [], spine: pose.spine.map(move), crown: move(pose.crown), halves: pose.halves.map(({ arm, leg, foot }) => ({ arm: limb(arm), leg: limb(leg), foot: move(foot) })) as [Half, Half] }; };
  caught('slipJoint: right knee', crawl, 12);
  caught('slip: right hand', crawl, 12);
  // Turning on the spot about the heel is a pivot, not a slide.
  const pivot = (p: number) => failures(() => standing({ toes: (side) => [side * .3 * p, 0, 1] }));
  assert.deepEqual(pivot(1), []);
});

test('motion checks catch teleports, violent starts and flips', () => {
  const jump = (p: number) => standing({ arm: (s, side) => linked(s, [side * (p > .5 ? 1 : .1), p > .5 ? 0 : -1, 0], [side * (p > .5 ? 1 : .17), p > .5 ? 0 : -1, .06], lengths.upper, lengths.fore), extra: { hands: ['open', 'open'] } });
  caught('speed: right wrist', jump);
  caught('acceleration: right wrist', jump);
  caught('turnRate: right hand', (p) => standing({ aim: (side) => ({ fingers: [side * .17, -1, .06], palm: [p > .5 ? side : -side, 0, 0] }) }));
});

test('rigid parts keep their length and stay attached', () => {
  // A 'floor' hand seated on the mat while its wrist is 2 cm too high leaves the forearm.
  caught('detached: right hand', () => { const pose = exercisePose(12, 0); return { ...pose, hands: ['floor', 'floor'], feet: ['kneel', 'kneel'],
    halves: pose.halves.map((half) => ({ ...half, arm: half.arm.map((p): Vec => add(p, [0, 2.6, 0])) })) as unknown as [Half, Half] }; });
  caught('boneLength: right forearm', () => standing({ arm: (s, side) => linked(s, [side * .1, -1, 0], [side * .17, -1, .06], lengths.upper, 28) }));
  caught('trunkLength', () => { const pose = standing(); return { ...pose, spine: [pose.spine[0], add(pose.spine[0], [0, 45, 0])] }; });
});

test('a bent knee carrying weight outside its foot is flagged', () => {
  const lean = (inward: number) => () => {
    const pose = standing({ hip: [-9, 84, 0] });
    const [right, left] = pose.halves;
    // All the weight on the right foot, the left knee drawn up in front.
    return { ...pose, contacts: [pose.contacts[0]], halves: [{ ...right, leg: [right.leg[0], add(right.leg[1], [inward, 0, 0]), right.leg[2]] as Half['leg'] },
      { ...left, leg: linked(left.leg[0], [.1, -.2, 1], [.1, -1, 0], lengths.thigh, lengths.shin) }] as [Half, Half], feet: ['flat', 'free'] as Pose['feet'] };
  };
  caught('kneeSideLoad: right', lean(16));
  assert.ok(!failures(lean(0)).some((id) => id.startsWith('kneeSideLoad')), 'a knee over its foot passes');
});

test('every limit in the table has been shown to catch something', () => {
  assert.deepEqual(Object.keys(limits).filter((id) => !proved.has(id)), []);
});
