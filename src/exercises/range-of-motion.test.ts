// Range checks: each drill reaches the end position its steps describe and stays inside
// commonly published adult active ranges. They are engineering limits, not clinical advice.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { presetsFor } from './camera-presets.ts';
import { definitionFor } from './definition.ts';
import { exercisePose } from './movement.ts';
import type { MovementId } from './movement.ts';
import { createCatalogueScene } from './three-scene.ts';
import type { Pose, Vec } from './rig.ts';

const degrees = 180 / Math.PI;
const vector = (a: Vec, b: Vec) => new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const between = (a: Vec, b: Vec, c: Vec) => 180 - vector(b, a).angleTo(vector(b, c)) * degrees;
const samples = Array.from({ length: 401 }, (_, i) => i / 400);

function range(id: MovementId, read: (pose: Pose) => number) {
  const values = samples.map(p => read(exercisePose(id, p)));
  return [Math.min(...values), Math.max(...values)];
}

function within([low, high]: number[], lowest: readonly [number, number], highest: readonly [number, number], label: string) {
  assert.ok(low >= lowest[0] && low <= lowest[1], `${label} lowest ${low.toFixed(1)}, expected ${lowest}`);
  assert.ok(high >= highest[0] && high <= highest[1], `${label} highest ${high.toFixed(1)}, expected ${highest}`);
}

test('neck drills reach a full comfortable range and stay short of the end of it', () => {
  within(range(2, ({ face }) => Math.asin(-face[1]) * degrees), [-30, -20], [38, 48], 'Neck flexion');
  within(range(3, ({ face }) => Math.atan2(face[0], face[2]) * degrees), [-70, -58], [58, 70], 'Neck turn');
});

test('shoulder drills travel through a useful range', () => {
  for (const id of [4, 5] as const) {
    const rest = exercisePose(id, 0).halves[0].arm[0];
    within(range(id, ({ halves }) => halves[0].arm[0][1] - rest[1]), [-2, -1], [3.5, 6], `Exercise ${id} shoulder lift`);
  }
  const outward = ({ halves: [{ arm: [, elbow, wrist] }] }: Pose) => Math.atan2(elbow[0] - wrist[0], wrist[2] - elbow[2]) * degrees;
  within(range(6, outward), [-60, -50], [50, 60], 'Stick rotation');
  for (const [id, peak] of [[7, .22], [8, .5]] as const) {
    const [shoulder, elbow] = exercisePose(id, peak).halves[0].arm;
    const raised = vector(shoulder, elbow).angleTo(new Vector3(0, -1, 0)) * degrees;
    assert.ok(raised > 118 && raised < 150, `Exercise ${id} arm rises to ${raised.toFixed(0)}`);
  }
  const planted = exercisePose(10, 0).spine.at(-1)![1];
  within(range(10, ({ spine }) => spine.at(-1)![1] - planted), [-2, -1], [3, 5], 'Scapular push-up chest travel');
});

test('spine, hip and knee drills match the size of movement in their steps', () => {
  const bend = (pose: Pose) => {
    const tilt = (a: Vec, b: Vec) => Math.atan2(b[1] - a[1], b[2] - a[2]);
    return (tilt(pose.spine[0], pose.spine[1]) - tilt(pose.spine[7], pose.spine[8])) * degrees;
  };
  // "Make a small arch": the arch stays clearly smaller than the rounding.
  within(range(12, bend), [-35, -27], [40, 50], 'Cat and Camel');
  const opened = exercisePose(13, .25).halves[0].leg;
  const foot = opened[2], hip = opened[0], knee = opened[1];
  const share = (foot[2] - hip[2]) === 0 ? 0 : (knee[2] - hip[2]) / (foot[2] - hip[2]);
  const middle: Vec = [hip[0] + (foot[0] - hip[0]) * share, hip[1] + (foot[1] - hip[1]) * share, knee[2]];
  const fallOut = Math.atan2(middle[0] - knee[0], knee[1] - middle[1]) * degrees;
  assert.ok(fallOut > 40 && fallOut < 60, `Fall-out opens ${fallOut.toFixed(0)}`);
  within(range(14, ({ halves: [{ leg }] }) => between(...leg)), [0, 10], [75, 95], 'Prone knee bend');
  within(range(15, ({ halves: [{ leg: [hipJoint, kneeJoint] }] }) =>
    Math.atan2(kneeJoint[2] - hipJoint[2], hipJoint[1] - kneeJoint[1]) * degrees), [-22, -15], [30, 45], 'Leg swing');
});

test('the gate march lifts the knee to about hip height in front before opening it', () => {
  let highest = 0;
  for (const p of samples.filter(value => value <= .5)) {
    const [hip, knee, ankle] = exercisePose(17, p).halves[1].leg;
    const lift = Math.acos((hip[1] - knee[1]) / 43) * degrees;
    highest = Math.max(highest, lift);
    if (p <= .1) assert.ok(knee[0] - hip[0] < 8, `Knee opens before it lifts at ${p}`);
    assert.ok(between(hip, knee, ankle) < 100);
  }
  assert.ok(highest > 72 && highest < 95, `Thigh lifts ${highest.toFixed(0)}`);
  const [hip, knee] = exercisePose(17, .25).halves[1].leg;
  const opened = Math.atan2(knee[0] - hip[0], knee[2] - hip[2]) * degrees;
  assert.ok(opened > 40 && opened < 60, `Knee opens ${opened.toFixed(0)}`);
});

test('heel and toe raises shift the weight first and use the ankle range', () => {
  const scene = open(19);
  try {
    let lowest = 0, highest = 0;
    for (const p of samples) {
      const pose = scene.show(p);
      const { leg } = pose.halves[0];
      const shin = vector(leg[2], leg[1]).normalize().applyQuaternion(scene.shoes[0].quaternion.clone().invert());
      const flexion = Math.atan2(shin.x, shin.y) * degrees;
      lowest = Math.min(lowest, flexion);
      highest = Math.max(highest, flexion);
      // Once a heel has left the floor the hips are already over the balls of the feet.
      if (p < .5 && leg[2][1] > 7.5) assert.ok(leg[0][2] > 8, `Heels rise with the hips ${leg[0][2].toFixed(1)} cm forward at ${p}`);
    }
    assert.ok(lowest < -28 && lowest > -50, `Heel raise plantar flexion ${lowest.toFixed(0)}`);
    assert.ok(highest > 12 && highest <= 21, `Toe raise dorsiflexion ${highest.toFixed(0)}`);
  } finally { scene.close(); }
});

test('wrists stay in line enough and elbows never fold past their range', () => {
  // Sideways bend: about 35 degrees toward the little finger and 20 toward the thumb.
  for (const [id, limit] of [[2, 20], [3, 20], [7, 40], [11, 32], [18, 20]] as const) {
    const scene = open(id);
    try {
      for (let i = 0; i <= 200; i++) {
        const pose = scene.show(i / 200);
        for (const [index, hand] of scene.hands.entries()) {
          const { arm } = pose.halves[index];
          const fore = vector(arm[1], arm[2]).normalize().applyQuaternion(hand.quaternion.clone().invert());
          const sideways = Math.abs(Math.asin(fore.z)) * degrees;
          assert.ok(sideways < limit, `Exercise ${id} wrist bends ${sideways.toFixed(0)} sideways at ${i / 200}`);
          assert.ok(between(...arm) < 147, `Exercise ${id} elbow bends ${between(...arm).toFixed(0)} at ${i / 200}`);
        }
      }
    } finally { scene.close(); }
  }
});

test('ankle circles and large movements play slowly enough to follow', () => {
  // Each ankle draws two circles in 72% of its beat.
  assert.ok(definitionFor(18).duration / 2 * .36 >= 1500, 'One ankle circle takes at least 1.5 seconds');
  for (const id of [2, 3, 7, 11, 13, 14, 17, 18, 20] as const) {
    const duration = definitionFor(id).duration / 1000;
    let fastest = 0;
    for (let i = 1; i < samples.length; i++) {
      const [before, after] = [samples[i - 1], samples[i]].map(p => exercisePose(id, p));
      for (const [index, half] of after.halves.entries()) {
        const last = before.halves[index];
        for (const [a, b] of [[last.arm[2], half.arm[2]], [last.leg[2], half.leg[2]]]) fastest = Math.max(fastest, vector(a, b).length() * 400 / duration);
      }
    }
    assert.ok(fastest < 130, `Exercise ${id} moves a hand or foot at ${fastest.toFixed(0)} cm/s`);
  }
});

test('the free leg swings like a pendulum: two turning points, no pause or snap', () => {
  const seconds = definitionFor(15).duration / 1000, step = .05;
  for (const [index, start] of [[0, 0], [1, .5]] as const) {
    const foot = (time: number) => exercisePose(15, start + time / seconds).halves[index].leg[2];
    const speeds = Array.from({ length: Math.floor(seconds / 2 / step) }, (_, i) => vector(foot(i * step), foot((i + 1) * step)).length() / step);
    speeds.forEach((speed, i) => {
      assert.ok(speed < 160, `The foot moves at ${speed.toFixed(0)} cm/s`);
      if (i) assert.ok(Math.abs(speed - speeds[i - 1]) < 50, `The foot goes from ${speeds[i - 1].toFixed(0)} to ${speed.toFixed(0)} cm/s in 0.05 s at ${(i * step).toFixed(2)} s`);
    });
    // From the first fast pass to the last one the foot is slow only while it turns round in front and behind.
    const first = speeds.findIndex((speed) => speed > 80), last = speeds.findLastIndex((speed) => speed > 80);
    const slow = speeds.slice(first, last).map((speed) => speed < 40);
    assert.equal(slow.filter((value, i) => value && !slow[i - 1]).length, 2, 'The leg turns round twice');
    assert.ok(slow.filter(Boolean).length * step < .6, 'The leg does not wait at either end');
    for (let time = first * step; time < last * step; time += step) {
      const bend = between(...exercisePose(15, start + time / seconds).halves[index].leg);
      assert.ok(bend > 10 && bend < 32, `The swinging knee stays soft, not ${bend.toFixed(0)} degrees`);
    }
  }
});

test('the scapular push-up keeps the back straight and still, sloping up a little to the shoulders', () => {
  const slope = ({ spine }: Pose) => Math.atan2(spine[8][1] - spine[0][1], spine[8][2] - spine[0][2]) * degrees;
  const values = samples.map((p) => slope(exercisePose(10, p)));
  assert.ok(Math.min(...values) > 6 && Math.max(...values) < 16, `Back slopes ${Math.min(...values).toFixed(0)} to ${Math.max(...values).toFixed(0)}`);
  for (const p of samples) {
    const { spine } = exercisePose(10, p);
    for (let i = 2; i < spine.length; i++) assert.ok(vector(spine[i - 2], spine[i - 1]).angleTo(vector(spine[i - 1], spine[i])) * degrees < 1, `Back bends at ${p}`);
  }
  // Straight arms are longer than the thighs, so the cues ask for a still spine and never a level one.
  assert.doesNotMatch(JSON.stringify(definitionFor(10)), /level/i);
});

test('the opening hand rests its fingertips just behind the ear with the elbow out', () => {
  const scene = open(11);
  try {
    for (const [p, index] of [[.25, 0], [.75, 1]] as const) {
      const pose = scene.show(p);
      const root = scene.hands[index].parent!;
      root.updateMatrixWorld(true);
      const at = (mesh: Object3D) => mesh.getWorldPosition(new Vector3());
      const wrist = new Vector3(...pose.halves[index].arm[2]).multiplyScalar(.01);
      const occiput = root.getObjectByName('occiput')!, middle = at(occiput);
      const ears = occiput.parent!.children.filter(({ name }) => name === 'ear').map(at);
      const ear = ears.sort((a, b) => a.distanceTo(wrist) - b.distanceTo(wrist))[0];
      // Distance from the skull's surface along the line to its middle, in centimetres.
      const gap = (point: Vector3) => point.distanceTo(middle) * (1 - 1 / occiput.worldToLocal(point.clone()).length()) * 100;
      const nearest = (name: string, measure: (point: Vector3) => number) => {
        const mesh = scene.hands[index].getObjectByName(name) as Mesh, positions = mesh.geometry.getAttribute('position');
        return Math.min(...Array.from({ length: positions.count }, (_, i) => measure(new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld))));
      };
      const toEar = nearest('fingers', (point) => point.distanceTo(ear) * 100), touch = nearest('fingers', gap), palm = nearest('palm', gap);
      assert.ok(toEar < 4, `Fingertips are ${toEar.toFixed(1)} cm from the ear`);
      assert.ok(touch > 0 && touch < .8, `Fingertips are ${touch.toFixed(1)} cm off the head`);
      assert.ok(palm > 1 && palm < 7, `The cupped palm is ${palm.toFixed(1)} cm off the head`);
      const [shoulder, elbow] = pose.halves[index].arm;
      const outward = vector(pose.halves[1 - index].arm[0], shoulder).normalize();
      assert.ok(vector(shoulder, elbow).normalize().dot(outward) > .75, 'The elbow points out to the side');
    }
  } finally { scene.close(); }
});

function open(id: MovementId) {
  const frame = createCatalogueScene(id);
  const view = presetView(presetsFor(id)[0]);
  const parts = (name: string) => frame.instructor.root.children.filter((group): group is Group =>
    group.children.some(mesh => mesh.name === name));
  return {
    hands: parts('palm'), shoes: parts('sole'),
    show(progress: number) {
      frame.update({ progress, view });
      return exercisePose(id, progress);
    },
    close: () => disposeScene(frame.scene, frame.light),
  };
}
