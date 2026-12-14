import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Mesh, Vector3 } from 'three';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { presetsFor } from './camera-presets.ts';
import { exercisePose } from './movement.ts';
import type { MovementId } from './movement.ts';
import { createCatalogueScene } from './three-scene.ts';

const degrees = (radians: number) => radians * 180 / Math.PI;

function open(id: MovementId) {
  const frame = createCatalogueScene(id);
  const view = presetView(presetsFor(id)[0]);
  const parts = (name: string) => frame.instructor.root.children.filter((group): group is Group =>
    group.children.some(mesh => mesh.name === name));
  const hands = parts('palm'), shoes = parts('sole');
  return {
    hands, shoes,
    show(progress: number) {
      frame.update({ progress, view });
      frame.instructor.root.updateMatrixWorld(true);
      return exercisePose(id, progress);
    },
    close: () => disposeScene(frame.scene, frame.light),
  };
}

const digit = (hand: Group, name: string) => hand.getObjectByName(name)!.getWorldPosition(new Vector3());

/** Ankle angles read from the rendered shoe. Positive flexion is dorsiflexion. */
function ankleAngles(shoe: Group, knee: readonly number[], ankle: readonly number[]) {
  const shin = new Vector3(knee[0] - ankle[0], knee[1] - ankle[1], knee[2] - ankle[2]).normalize()
    .applyQuaternion(shoe.quaternion.clone().invert());
  return { flexion: degrees(Math.atan2(shin.x, shin.y)), tilt: degrees(Math.atan2(shin.z, Math.hypot(shin.x, shin.y))) };
}

test('each thumb is on the anatomical side of its hand', () => {
  // Palms resting forward or down keep the thumb nearer the midline than the palm.
  for (const id of [2, 3, 6, 8, 10, 12, 16, 17] as const) {
    const scene = open(id);
    try {
      scene.show(0);
      for (const hand of scene.hands) {
        assert.ok(Math.abs(digit(hand, 'thumb').x) < Math.abs(digit(hand, 'palm').x), `Exercise ${id} thumb faces out`);
      }
    } finally { scene.close(); }
  }
  // Hanging hands and the face-down T shape point the thumbs forward or toward the head.
  for (const id of [4, 5, 14] as const) {
    const scene = open(id);
    try {
      scene.show(0);
      for (const hand of scene.hands) assert.ok(digit(hand, 'thumb').z > digit(hand, 'palm').z + .005, `Exercise ${id} thumb`);
    } finally { scene.close(); }
  }
});

test('kneeling, face-down and swinging ankles stay within a human range', () => {
  for (const id of [9, 10, 11, 12, 14, 15, 16, 20, 21] as const) {
    const scene = open(id);
    const floor = id !== 15 && id !== 16;
    try {
      for (let i = 0; i <= 100; i++) {
        const pose = scene.show(i / 100);
        for (const [index, shoe] of scene.shoes.entries()) {
          const { flexion, tilt } = ankleAngles(shoe, pose.halves[index].leg[1], pose.halves[index].leg[2]);
          assert.ok(flexion > -50 && flexion < 20, `Exercise ${id} ankle flexion ${flexion.toFixed(0)} at ${i}%`);
          assert.ok(Math.abs(tilt) < 20, `Exercise ${id} ankle tilt ${tilt.toFixed(0)} at ${i}%`);
          if (floor && pose.halves[index].leg[2][1] < 8.4) {
            const bottom = new Box3().setFromObject(shoe, true).min.y;
            assert.ok(bottom < .01, `Exercise ${id} toes float ${(bottom * 100).toFixed(1)} cm at ${i}%`);
          }
        }
      }
    } finally { scene.close(); }
  }
});

test('rail wrists stay straight and the resting wall-slide hand touches the hip', () => {
  for (const id of [15, 19] as const) {
    const scene = open(id);
    try {
      for (let i = 0; i <= 50; i++) {
        const pose = scene.show(i / 50);
        const [, elbow, wrist] = pose.halves[0].arm;
        const fingers = new Vector3(1, 0, 0).applyQuaternion(scene.hands[0].quaternion);
        const heading = Math.atan2(wrist[0] - elbow[0], wrist[2] - elbow[2]);
        const bend = Math.abs(degrees(Math.atan2(fingers.x, fingers.z) - heading));
        assert.ok(Math.min(bend, 360 - bend) < 5, `Exercise ${id} wrist bends ${bend.toFixed(0)} degrees sideways`);
      }
    } finally { scene.close(); }
  }
  const scene = open(7);
  try {
    scene.show(0);
    const resting = new Box3().setFromObject(scene.hands[1], true);
    const torso = scene.hands[1].parent!.getObjectByName('torso') as Mesh;
    const vertices = torso.geometry.getAttribute('position');
    let hip = -Infinity;
    for (let i = 0; i < vertices.count; i++) {
      const point = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(torso.matrixWorld);
      if (point.y > resting.min.y && point.y < resting.max.y) hip = Math.max(hip, point.x);
    }
    const gap = (resting.min.x - hip) * 100;
    assert.ok(gap > -2 && gap < 1, `Resting hand is ${gap.toFixed(1)} cm from the hip`);
  } finally { scene.close(); }
});
