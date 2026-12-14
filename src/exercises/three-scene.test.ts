import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { createCatalogueScene } from './three-scene.ts';
import type { MovementId } from './movement.ts';
import { exercisePose } from './movement.ts';
import { presetsFor } from './camera-presets.ts';
import { wallDepth } from './upright.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';

const floorSupport = new Set<MovementId>([1, 13]);
const headNames = new Set(['occiput', 'face', 'fringe', 'nose', 'mouth', 'closed eye', 'ear']);
const wall = wallDepth / 100;
const tolerance = 1e-6;
const softTissue = .005;

test('the emitted instructor meshes clear the support planes and keep the required contacts', () => {
  const point = new Vector3();
  for (let number = 1; number <= 21; number++) {
    const id = number as MovementId;
    const frame = createCatalogueScene(id);
    const view = presetView(presetsFor(id)[0]);
    const surface = frame.scene.getObjectByName('support wall');
    const wallBounds = surface && new Box3().setFromObject(surface);
    try {
      for (let sample = 0; sample <= 100; sample++) {
        const progress = sample / 100;
        frame.update({ progress, view });
        frame.instructor.root.updateMatrixWorld(true);
        let headFloor = Infinity;
        const armWalls: number[] = [];
        const hands = new Map<object, number>();
        frame.instructor.root.traverse((object) => {
          if (!(object instanceof Mesh)) return;
          const positions = object.geometry.getAttribute('position');
          let minY = Infinity;
          let maxZ = -Infinity;
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
            minY = Math.min(minY, point.y);
            maxZ = Math.max(maxZ, point.z);
          }
          assert.ok(minY >= -tolerance, `Exercise ${id} ${object.name} crosses the support plane at ${progress}`);
          // Lofted surfaces are flattened onto the mat and wall. Bound how deep the
          // unflattened surface went, so the flattening only stands in for soft tissue.
          const flattened = object.geometry.userData.clampDepth ?? 0;
          assert.ok(flattened <= softTissue, `Exercise ${id} ${object.name} is flattened ${(flattened * 100).toFixed(2)} cm into a support at ${progress}`);
          if (headNames.has(object.name)) headFloor = Math.min(headFloor, minY);
          if (id !== 7 && id !== 8) return;
          assert.ok(maxZ <= wall + tolerance, `Exercise ${id} ${object.name} crosses the wall at ${progress}`);
          if (object.name === 'arm') armWalls.push(maxZ);
          if (['palm', 'thumb', 'fingers'].includes(object.name)) {
            if (wallBounds && wall - maxZ < .002) {
              const handBounds = new Box3().setFromObject(object, true);
              assert.ok(handBounds.max.y <= wallBounds.max.y && handBounds.min.x >= wallBounds.min.x &&
                handBounds.max.x <= wallBounds.max.x, `Exercise ${id} hand exceeds the visible wall at ${progress}`);
            }
            const group = object.parent!;
            hands.set(group, Math.max(hands.get(group) ?? -Infinity, maxZ));
          }
        });
        if (id === 9 || id === 14 || id === 21) {
          const towel = frame.scene.getObjectByName('folded forehead towel') as Mesh;
          towel.geometry.computeBoundingBox();
          const top = towel.geometry.boundingBox!.max.y + towel.position.y;
          const edge = towel.geometry.boundingBox!.min.z + towel.position.z;
          const ray = new Raycaster(new Vector3(.001, 0, edge + .00001), new Vector3(0, 1, 0));
          const brow = ray.intersectObject(frame.instructor.root.getObjectByName('face')!)[0];
          assert.ok(brow && Math.abs(brow.point.y - top) < .001, 'Forehead touches the folded towel');
          assert.ok(headFloor > .008, 'Nose and face clear the mat');
        }
        if (floorSupport.has(id)) assert.ok(headFloor <= tolerance, `Exercise ${id} loses head support`);
        if (id === 8) {
          assert.equal(armWalls.length, 2);
          assert.ok(armWalls.every((depth) => wall - depth < .001), 'Both padded forearms reach the wall');
        }
        if (id === 7 || id === 8) {
          const expected = exercisePose(id, progress).contacts.filter((point) => point[2] === wallDepth && point[1] > 6);
          if (id === 7) {
            assert.ok(expected.length >= 1, `Exercise 7 loses the wall contact at ${progress}`);
            const onWall = [...hands.values()].filter((depth) => wall - depth < .002);
            assert.ok(onWall.length >= 1, `Exercise 7 hand leaves the wall at ${progress}`);
          } else if (expected.length) {
            const onWall = [...hands.values()].filter((depth) => wall - depth < .002);
            assert.equal(onWall.length, 2, `Exercise ${id} hand support at ${progress}`);
          }
        }
      }
    } finally {
      disposeScene(frame.scene, frame.light);
    }
  }
});
