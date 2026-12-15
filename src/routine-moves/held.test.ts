import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Vector3 } from 'three';
import { add, along } from '../exercises/rig.ts';
import type { Pose } from '../exercises/rig.ts';
import { disposeScene } from '../three/viewport.ts';
import { presetView } from '../three/view.ts';
import { moves } from './registry.ts';
import type { RoutineMove } from './registry.ts';
import { createRoutineScene } from './three-scene.ts';

const base = moves['arm-circles'];
// Arms bent forward to hold a prop in front of the chest.
function holding(held: Pose['held'] & object, feet: Pose['feet']): RoutineMove {
  return { ...base, key: 'held-sample', pose: () => {
    const pose = base.pose(0);
    pose.halves.forEach((half) => {
      const [shoulder] = half.arm;
      const elbow = along(shoulder, [0, -1, .25], 30);
      half.arm = [shoulder, elbow, along(elbow, [-Math.sign(shoulder[0]) * .45, .25, 1], 25)];
    });
    pose.held = held;
    pose.hands = ['wrap', 'wrap'];
    pose.feet = feet;
    return pose;
  } };
}

test('held props follow the pose, face their normal and are framed', () => {
  const center = add(base.pose(0).spine.at(-1)!, [0, -22, 48]);
  for (const [kind, name] of [['plate', 'weight plate'], ['kettlebell', 'kettlebell body']] as const) {
    const move = holding({ kind, center, normal: [0, 0, 1] }, ['toes', 'toes']);
    const frame = createRoutineScene(move);
    try {
      frame.update({ progress: 0, view: presetView(move.views[0]) });
      frame.scene.updateMatrixWorld(true);
      const prop = frame.scene.getObjectByName(name) as Mesh;
      assert.ok(prop, `${kind} is drawn`);
      const position = prop.parent!.position;
      assert.ok(position.distanceTo(new Vector3(...center).multiplyScalar(.01)) < 1e-9, `${kind} sits at its centre`);
      const axis = new Vector3(0, 1, 0).applyQuaternion(prop.parent!.quaternion);
      assert.ok(axis.z > .999, `${kind} faces its normal`);
      const bounds = new Box3().setFromObject(prop.parent!, true);
      assert.ok(bounds.min.y > 0, `${kind} clears the floor`);
      // Toes hints: the ball of each foot rests on the floor with the heel raised.
      for (const sole of frame.instructor.root.children.filter((group) => group.getObjectByName('sole'))) {
        const shoe = new Box3().setFromObject(sole, true);
        assert.ok(Math.abs(shoe.min.y) < 1e-6, 'The ball of the foot rests on the floor');
      }
    } finally { disposeScene(frame.scene, frame.light); }
  }
});
