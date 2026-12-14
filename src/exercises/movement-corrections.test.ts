import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Quaternion, Vector3 } from 'three';
import { activeStep } from '../instruction/guided-definition.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { presetsFor } from './camera-presets.ts';
import { definitionFor } from './definition.ts';
import { exercisePose } from './movement.ts';
import { createCatalogueScene } from './three-scene.ts';

test('the movement cue changes with the supporting leg, circling foot or tread', () => {
  for (const id of [15, 16, 18, 19] as const) {
    const instruction = definitionFor(id);
    assert.equal(activeStep(instruction, .499), 1);
    assert.equal(activeStep(instruction, .5), 2);
  }
  for (let n = 1; n <= 21; n++) {
    const lesson = definitionFor(n as Parameters<typeof definitionFor>[0]);
    for (const [i, step] of lesson.steps.entries()) {
      assert.equal(activeStep(lesson, step.pose / lesson.duration), i);
    }
  }
});

test('the wall slide travels upward and scapular motion preserves extended elbows', () => {
  const rest = exercisePose(8, 0);
  const peak = exercisePose(8, .5);
  for (let i = 0; i < 2; i++) {
    const start = rest.halves[i].arm[2], end = peak.halves[i].arm[2];
    assert.ok(end[1] - start[1] > 25);
    assert.ok(Math.abs(end[0] - start[0]) < 4);
    for (const t of [0, .25, .5, .75, 1]) {
      const [a,b,c] = exercisePose(10, t).halves[i].arm.map(v => new Vector3(...v));
      assert.ok(a.sub(b).angleTo(c.sub(b)) > 175 * Math.PI / 180);
    }
  }
});

test('the rendered chin nod moves the nose toward the trunk and keeps flat soles', () => {
  const scene = createCatalogueScene(1);
  const view = presetView(presetsFor(1)[0]);
  try {
    const offsets = [0, .5].map(progress => {
      scene.update({progress, view});
      const root = scene.instructor.root;
      root.updateMatrixWorld(true);
      const nose = root.getObjectByName('nose')!.getWorldPosition(new Vector3());
      const skull = root.getObjectByName('occiput')!.getWorldPosition(new Vector3());
      root.traverse(object => {
        if (!(object instanceof Mesh) || object.name !== 'sole') return;
        const attributes = object.geometry.getAttribute('position');
        const patch = new Box3();
        for (let i = 0; i < attributes.count; i++) {
          const point = new Vector3().fromBufferAttribute(attributes, i).applyMatrix4(object.matrixWorld);
          if (point.y < .001) patch.expandByPoint(point);
        }
        assert.ok(patch.max.z - patch.min.z > .16, 'Heel and forefoot tread share mat support');
      });
      return nose.z - skull.z;
    });
    assert.ok(offsets[1] < offsets[0] - .01);
  } finally {
    disposeScene(scene.scene, scene.light);
  }
});

test('rendered hands and shoes rotate continuously, including across side and loop changes', () => {
  for (const id of [6, 7, 9, 10, 11, 12, 14, 15, 16, 20, 21] as const) {
    const scene = createCatalogueScene(id);
    const view = presetView(presetsFor(id)[0]);
    const parts = scene.instructor.root.children.filter(group =>
      group.children.some(mesh => mesh.name === 'sole' || mesh.name === 'thumb'));
    assert.equal(parts.length, 4);
    const previous: Quaternion[] = [];
    try {
      for (let i = 0; i <= 501; i++) {
        const progress = i === 501 ? 0 : i / 500;
        scene.update({progress, view});
        parts.forEach((group, j) => {
          if (previous[j]) assert.ok(group.quaternion.angleTo(previous[j]) < Math.PI / 18,
            `Exercise ${id}, part ${j} rotates over ten degrees in 0.002 of the cycle at ${progress}`);
          previous[j] = group.quaternion.clone();
        });
      }
    } finally {
      disposeScene(scene.scene, scene.light);
    }
  }
});

test('the free shoe clears the floor on both sides of the supported swings and march', () => {
  for (const id of [15, 16, 17] as const) {
    const scene = createCatalogueScene(id);
    const view = presetView(presetsFor(id)[0]);
    const soles = scene.instructor.root.children.flatMap(group => group.children.filter(mesh => mesh.name === 'sole'));
    try {
      for (let side = 0; side < 2; side++) {
        const moving = id === 15 ? side : 1 - side;
        for (const local of [.18, .22, .25, .27]) {
          scene.update({progress: .5 * side + local, view});
          scene.instructor.root.updateMatrixWorld(true);
          assert.ok(new Box3().setFromObject(soles[moving], true).min.y >= .01);
          assert.ok(Math.abs(new Box3().setFromObject(soles[1 - moving], true).min.y) < .001);
        }
      }
    } finally {
      disposeScene(scene.scene, scene.light);
    }
  }
});

test('both working hands approach the temple without entering the head during rotation', () => {
  const scene = createCatalogueScene(11);
  const view = presetView(presetsFor(11)[0]);
  const root = scene.instructor.root;
  const head = root.getObjectByName('face')!.parent!;
  const hands = root.children.filter(group => group.children.some(mesh => mesh.name === 'palm'));
  const point = new Vector3();
  try {
    for (let i = 0; i <= 100; i++) {
      scene.update({progress: i / 100, view});
      root.updateMatrixWorld(true);
      const hand = hands[i < 50 ? 0 : 1];
      let smallest = Infinity;
      for (const surface of head.children) {
        const matrix = surface.matrixWorld.clone().invert();
        for (const part of hand.children) {
          if (!(part instanceof Mesh)) continue;
          const transform = matrix.clone().multiply(part.matrixWorld);
          const positions = part.geometry.getAttribute('position');
          for (let v = 0; v < positions.count; v++) {
            point.fromBufferAttribute(positions, v).applyMatrix4(transform);
            smallest = Math.min(smallest, point.lengthSq());
          }
        }
      }
      // Head components are scaled unit spheres. The inscribed mesh lies inside that envelope.
      assert.ok(smallest > .99, `Hand enters the head surface at ${i}%`);
      if (i === 25 || i === 75) assert.ok(smallest < 1.5, 'Working hand reaches the side of the head');
    }
  } finally {
    disposeScene(scene.scene, scene.light);
  }
});
