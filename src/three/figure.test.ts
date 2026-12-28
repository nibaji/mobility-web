// Checks on the figure itself: rounded joints, bending fingers and thumb, a neckline that stays put
// in a shrug, and a pelvis that tilts on its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Mesh, Vector3 } from 'three';
import { exercisePose } from '../exercises/movement.ts';
import { distance, lengths, linked, pelvisFrame, tiltedTrunk, unit } from '../exercises/rig.ts';
import type { HandShape, Pose, Vec } from '../exercises/rig.ts';
import { createPoseScene } from '../exercises/three-scene.ts';
import { moves, routinePose, routineSceneId } from '../routine-moves/registry.ts';
import { sectionResolution } from './geometry.ts';
import { fingertipAt, thumbTipAt } from './hand.ts';
import { presetView } from './view.ts';
import { disposeScene } from './viewport.ts';

const view = presetView(moves['wrist-stretches-three-ways'].views[0]);
const degrees = (radians: number) => radians * 180 / Math.PI;
const v = (point: Vec) => new Vector3(...point);

/** Vertices of a mesh in the pose's centimetres. */
function vertices(mesh: Mesh) {
  const positions = mesh.geometry.getAttribute('position');
  return Array.from({ length: positions.count }, (_, i) =>
    new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(100));
}

/** Draws the poses in order with one figure and reads each of them. */
function draw<T>(poses: Pose[], id: number, read: (root: Group, pose: Pose) => T): T[] {
  const last = Math.max(1, poses.length - 1);
  const scene = createPoseScene((progress) => poses[Math.round(progress * last)], id);
  try {
    return poses.map((pose, i) => {
      scene.update({ progress: i / last, view });
      scene.scene.updateMatrixWorld(true);
      return read(scene.instructor.root, pose);
    });
  } finally { disposeScene(scene.scene, scene.light); }
}

const meshes = (root: Group, name: string) => root.children.filter((part): part is Mesh => part instanceof Mesh && part.name === name);
const hands = (root: Group) => root.children.filter((part) => part.getObjectByName('palm'));
const digits = (root: Group, name: string) => hands(root).map((hand) => vertices(hand.getObjectByName(name) as Mesh));
const nearest = (points: Vector3[], to: Vec) => Math.min(...points.map((point) => point.distanceTo(v(to))));
const standing = () => structuredClone(routinePose(moves['wrist-stretches-three-ways'], .12));

test('knees and elbows stay round and closed however far they bend', () => {
  const poses = [0, 45, 90, 140].map((bend) => {
    const pose = standing();
    const angle = bend * Math.PI / 180;
    for (const half of pose.halves) {
      half.leg = linked(half.leg[0], [0, 0, 1], [0, -Math.sin(angle), Math.cos(angle)], lengths.thigh, lengths.shin);
      half.arm = linked(half.arm[0], [0, 0, 1], [0, Math.sin(angle), Math.cos(angle)], lengths.upper, lengths.fore);
    }
    return pose;
  });
  draw(poses, routineSceneId, (root, pose) => {
    for (const [part, radius] of [['leg', 5.2], ['arm', 2.8]] as const) {
      meshes(root, part).forEach((mesh, side) => {
        const [start, joint, end] = pose.halves[side][part].map(v);
        const outside = joint.clone().sub(start).normalize().add(joint.clone().sub(end).normalize());
        if (outside.length() < .1) return;
        // The skin over the outside of the bend lies one joint radius from the joint's centre.
        const tip = joint.clone().addScaledVector(outside.normalize(), radius);
        const gap = Math.min(...vertices(mesh).map((point) => point.distanceTo(tip)));
        assert.ok(gap < radius * .25, `${part}: the skin is ${gap.toFixed(1)} cm from the outside of the joint`);
      });
    }
  });
});

test('fingers and thumbs bend on request, on both hands, and the tip helpers follow the mesh', () => {
  const shapes: (HandShape | undefined)[] = [undefined, {}, { knuckles: 1.2, fingers: .8 }, { thumbOut: 1 }, { thumbIn: .8 },
    { knuckles: 1, fingers: .4 }, undefined];
  const poses = shapes.map((shape) => ({ ...standing(), handShapes: [shape, shape] as Pose['handShapes'] }));
  const drawn = draw(poses, routineSceneId, (root) => ({ fingers: digits(root, 'fingers'), thumbs: digits(root, 'thumb') }));
  drawn.forEach(({ fingers, thumbs }, k) => {
    for (const side of [0, 1]) {
      const wrist = poses[k].halves[side].arm[2], aim = poses[k].handAims![side]!;
      assert.ok(nearest(fingers[side], fingertipAt(wrist, aim, shapes[k])) < .5, `shape ${k}: fingertips of hand ${side}`);
      assert.ok(nearest(thumbs[side], thumbTipAt(wrist, aim, side === 0, shapes[k])) < .3, `shape ${k}: thumb tip of hand ${side}`);
    }
  });
  // An empty shape, and one that has been let go of, leave the usual flat hand.
  for (const k of [1, 6]) assert.deepEqual(drawn[k], drawn[0], `shape ${k} leaves the hand as it was`);
  const { halves, handAims } = poses[0];
  for (const side of [0, 1]) {
    const wrist = halves[side].arm[2], aim = handAims![side]!;
    const palm = v(unit(aim.palm)), fingers = v(unit(aim.fingers));
    // An adult hand: 18 cm from the wrist joint to the tip of the middle finger.
    assert.ok(Math.abs(v(fingertipAt(wrist, aim)).distanceTo(v(wrist)) - 18) < .2);
    const move = (shape: HandShape) => v(fingertipAt(wrist, aim, shape)).sub(v(fingertipAt(wrist, aim)));
    assert.ok(move({ knuckles: 1.2 }).dot(palm) > 2, 'knuckles bend toward the palm');
    const thumb = (shape: HandShape) => v(thumbTipAt(wrist, aim, side === 0, shape)).sub(v(thumbTipAt(wrist, aim, side === 0)));
    const radial = fingers.clone().cross(palm).multiplyScalar(side === 0 ? 1 : -1);
    assert.ok(thumb({ thumbOut: 1 }).dot(radial) > 2.5, 'the thumb opens away from the fingers');
    assert.ok(Math.abs(thumb({ thumbOut: 1 }).dot(palm)) < .1, 'the thumb opens in the plane of the palm');
    assert.ok(thumb({ thumbIn: .8 }).dot(palm) > 1.5, 'the thumb closes over the palm');
  }
});

test('a six-centimetre shrug lifts the shoulders and leaves the neckline and the face clear', () => {
  const rest = exercisePose(4, 0);
  const raised = structuredClone(rest);
  for (const half of raised.halves) for (const joint of half.arm) (joint as [number, number, number])[1] += 6;
  const [low, high] = draw([rest, raised], 4, (root) => vertices(meshes(root, 'torso')[0]));
  const chest = v(rest.spine.at(-1)!);
  let shoulderRise = 0;
  low.forEach((point, i) => {
    const rise = high[i].distanceTo(point);
    if (Math.abs(point.x - chest.x) < 5) assert.ok(rise < .01, `the neckline moves ${rise.toFixed(1)} cm`);
    if (point.y > chest.y - 3) shoulderRise = Math.max(shoulderRise, rise);
  });
  assert.ok(shoulderRise > 5, `the shirt follows the shoulders by only ${shoulderRise.toFixed(1)} cm`);
});

test('the pelvis tilts independently of the trunk, and hip angles follow it', () => {
  const chest: Vec = [0, 9, 23];
  for (const tilt of [-.2, 0, .25, .5]) {
    const trunk = tiltedTrunk(chest, [0, 0, -1], [0, 1, 0], tilt);
    assert.deepEqual(trunk.spine.at(-1), chest);
    for (let k = 1; k < trunk.spine.length; k++) {
      assert.ok(Math.abs(distance(trunk.spine[k - 1], trunk.spine[k]) - lengths.trunk / 8) < 1e-9, 'the back keeps its length');
    }
    // Tucking the tail lifts the hips off the mat.
    assert.ok(tilt === 0 || (trunk.hip[1] - chest[1]) * tilt > 0);
  }
  const lying = structuredClone(routinePose(moves['windshield-wipers-straight-legs'], 0));
  const trunk = tiltedTrunk(chest, [0, 0, -1], [0, 1, 0], .4);
  const curled = structuredClone(lying);
  curled.spine = trunk.spine;
  curled.pelvis = trunk.pelvis;
  curled.halves.forEach((half, i) => {
    const joint = trunk.joint(i ? 1 : -1);
    const shift = v(joint).sub(v(half.leg[0]));
    const [hip, knee, ankle] = half.leg.map((point) => v(point).add(shift).toArray());
    half.leg = [hip, knee, ankle];
  });
  // The same tilt given only as a direction, on the straight trunk.
  const turned: Pose = { ...lying, pelvis: trunk.pelvis };
  const flexion = (pose: Pose) => {
    const { up, front } = pelvisFrame(pose);
    const thigh = v(pose.halves[0].leg[1]).sub(v(pose.halves[0].leg[0]));
    return degrees(Math.atan2(thigh.dot(v(front)), -thigh.dot(v(up))));
  };
  assert.ok(Math.abs(flexion(lying) - 90) < 5);
  for (const pose of [curled, turned]) assert.ok(Math.abs(flexion(lying) - flexion(pose) - degrees(.4)) < .5, 'the hip flexes less by the tilt');
  const drawn = draw([lying, curled, turned], routineSceneId, (root) => {
    // Rings across the pelvis: from the tail's third ring to the one above the hip joints.
    const points = vertices(meshes(root, 'torso')[0]);
    const centre = (ring: number) => points.slice(ring * sectionResolution, (ring + 1) * sectionResolution)
      .reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(sectionResolution);
    return centre(7).sub(centre(3)).normalize();
  });
  assert.ok(degrees(drawn[0].angleTo(v([0, 0, 1]))) < 3);
  for (const k of [1, 2]) assert.ok(degrees(drawn[k].angleTo(v(trunk.pelvis))) < 3, 'the drawn pelvis takes the given tilt');
});
