import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Matrix3, Mesh, Vector3 } from 'three';
import { sectionResolution } from '../three/geometry.ts';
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

interface Ring { center: Vector3; side: Vector3; top: Vector3 }

/** Reads the elliptical cross-sections back from a lofted mesh in world space. */
function loftRings(mesh: Mesh): Ring[] {
  const positions = mesh.geometry.getAttribute('position');
  const rings: Ring[] = [];
  for (let ring = 0; ring < positions.count / sectionResolution; ring++) {
    const points = Array.from({ length: sectionResolution }, (_, i) =>
      new Vector3().fromBufferAttribute(positions, ring * sectionResolution + i).applyMatrix4(mesh.matrixWorld));
    const center = points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(sectionResolution);
    rings.push({ center, side: points[0].clone().sub(center), top: points[sectionResolution / 4].clone().sub(center) });
  }
  return rings;
}

/** How far a point lies inside a lofted limb or trunk, in metres (0 when outside). */
function depthInside(rings: Ring[], point: Vector3) {
  let deepest = 0;
  for (let k = 0; k < rings.length - 1; k++) {
    const [a, b] = [rings[k], rings[k + 1]];
    const axis = b.center.clone().sub(a.center);
    if (axis.lengthSq() < 1e-10) continue;
    const t = point.clone().sub(a.center).dot(axis) / axis.lengthSq();
    if (t < 0 || t > 1) continue;
    const side = a.side.clone().lerp(b.side, t), top = a.top.clone().lerp(b.top, t);
    if (side.length() < 1e-4 || top.length() < 1e-4) continue;
    const basis = new Matrix3().set(side.x, top.x, axis.x, side.y, top.y, axis.y, side.z, top.z, axis.z);
    if (Math.abs(basis.determinant()) < 1e-14) continue;
    const local = point.clone().sub(a.center.clone().lerp(b.center, t)).applyMatrix3(basis.invert());
    const radius = Math.hypot(local.x, local.y);
    if (radius >= 1) continue;
    const offset = side.multiplyScalar(local.x).add(top.multiplyScalar(local.y)).length();
    deepest = Math.max(deepest, radius > .05 ? offset * (1 / radius - 1) : Math.min(side.length(), top.length()) * (1 - radius));
  }
  return deepest;
}

test('hands stay clear of the thighs and trunk in every exercise', () => {
  // Hands that rest on a thigh may press in a few millimetres of clothing and soft tissue.
  const allowance = .005;
  const point = new Vector3();
  for (let id = 1 as MovementId; id <= 21; id++) {
    const frame = createCatalogueScene(id);
    const view = presetView(presetsFor(id)[0]);
    const root = frame.instructor.root;
    const bodies = root.children.filter((part): part is Mesh => part instanceof Mesh && (part.name === 'leg' || part.name === 'torso'));
    const hands = root.children.filter(group => group.children.some(mesh => mesh.name === 'palm'));
    try {
      for (let i = 0; i <= 40; i++) {
        frame.update({ progress: i / 40, view });
        root.updateMatrixWorld(true);
        const lofts = bodies.map(loftRings);
        for (const hand of hands) for (const part of hand.children) {
          if (!(part instanceof Mesh)) continue;
          const positions = part.geometry.getAttribute('position');
          for (let v = 0; v < positions.count; v += 2) {
            point.fromBufferAttribute(positions, v).applyMatrix4(part.matrixWorld);
            for (const rings of lofts) {
              const depth = depthInside(rings, point);
              assert.ok(depth <= allowance, `Exercise ${id} ${part.name} is ${(depth * 100).toFixed(1)} cm inside the body at ${i / 40}`);
            }
          }
        }
      }
    } finally { disposeScene(frame.scene, frame.light); }
  }
});

test('hands rest on the mat without sliding while they touch it', () => {
  // Exercise 9 changes shape only while the arms are lifted; 11 and 20 lift the hand straight up first.
  for (const id of [9, 11, 20] as const) {
    const scene = open(id);
    try {
      for (const [index, hand] of scene.hands.entries()) {
        let anchor: Vector3 | undefined;
        for (let i = 0; i <= 800; i++) {
          scene.show(i / 800);
          const bottom = new Box3().setFromObject(hand, true).min.y;
          const position = hand.position.clone().setY(0);
          if (bottom > .003) { anchor = undefined; continue; }
          anchor ??= position;
          const slide = anchor.distanceTo(position) * 100;
          assert.ok(slide < .3, `Exercise ${id} hand ${index} slides ${slide.toFixed(1)} cm on the mat at ${i / 800}`);
        }
      }
    } finally { scene.close(); }
  }
});

test('the reaching knee lifts straight off the mat before the leg moves back', () => {
  const planted = exercisePose(20, 0).halves.map(half => half.leg[1]);
  for (let i = 0; i <= 1000; i++) {
    const pose = exercisePose(20, i / 1000);
    for (const [index, { leg: [, knee] }] of pose.halves.entries()) {
      const rest = planted[index];
      if (knee[1] - rest[1] > 1) continue;
      const slide = Math.hypot(knee[0] - rest[0], knee[2] - rest[2]);
      assert.ok(slide < .1, `Knee slides ${slide.toFixed(1)} cm within 1 cm of the mat at ${i / 1000}`);
    }
  }
});

const flexion = (arm: readonly (readonly number[])[]) => {
  const [a, b, c] = arm.map(point => new Vector3(...point));
  return 180 - degrees(a.sub(b).angleTo(c.sub(b)));
};

test('elbows match their cues: straight supports and reaches, soft on the wall, right-angled with the stick', () => {
  const wallHand = exercisePose(7, .25).halves[0].arm[2];
  for (let i = 0; i <= 200; i++) {
    const p = i / 200;
    for (const id of [10, 11, 12, 20] as const) {
      const pose = exercisePose(id, p);
      for (const { arm } of pose.halves) {
        const planted = pose.contacts.some(contact => Math.abs(contact[0] - arm[2][0]) < 1e-6 && Math.abs(contact[2] - arm[2][2]) < 1e-6);
        if (planted) assert.ok(flexion(arm) < 6, `Exercise ${id} supporting elbow bends ${flexion(arm).toFixed(0)} at ${p}`);
      }
    }
    for (const { arm } of exercisePose(7, p).halves) {
      if (Math.abs(arm[2][2] - wallHand[2]) > 1e-6) continue;
      assert.ok(flexion(arm) > 10 && flexion(arm) < 45, `Exercise 7 wall elbow bends ${flexion(arm).toFixed(0)} degrees at ${p}`);
    }
    for (const { arm } of exercisePose(6, p).halves) {
      const [shoulder, elbow] = arm.map(point => new Vector3(...point));
      const upright = degrees(elbow.clone().sub(shoulder).angleTo(new Vector3(0, -1, 0)));
      assert.ok(upright < 10, `Exercise 6 upper arm leaves the side by ${upright.toFixed(0)} degrees`);
      assert.ok(Math.abs(flexion(arm) - 90) < 8, `Exercise 6 elbow bends ${flexion(arm).toFixed(0)} degrees`);
    }
  }
  for (const [p, index] of [[.25, 0], [.75, 1]] as const) {
    const bend = flexion(exercisePose(20, p).halves[index].arm);
    assert.ok(bend < 8, `Exercise 20 reaching elbow bends ${bend.toFixed(0)} degrees at the reach`);
  }
});

test('the stick rotation turns one forearm out at a time while the hands keep their spacing', () => {
  const spacing = (p: number) => { const [a, b] = exercisePose(6, p).halves.map(({ arm }) => new Vector3(...arm[2])); return a.distanceTo(b); };
  const outward = (p: number, index: number) => {
    const [, elbow, wrist] = exercisePose(6, p).halves[index].arm;
    const side = index ? 1 : -1;
    return degrees(Math.atan2(side * (wrist[0] - elbow[0]), wrist[2] - elbow[2]));
  };
  for (let i = 0; i <= 100; i++) assert.ok(Math.abs(spacing(i / 100) - spacing(0)) < 1e-6, 'The stick keeps its grip spacing');
  assert.ok(outward(.25, 0) > 40 && outward(.25, 1) < -40, 'The first side turns out while the other turns in');
  assert.ok(outward(.75, 1) > 40 && outward(.75, 0) < -40, 'Then the other side turns out');
  assert.ok(Math.abs(outward(0, 0)) < 1 && Math.abs(outward(0, 1)) < 1, 'Forearms start pointing forward');
});

test('the head faces at right angles to its crown while looking up and down', () => {
  for (let i = 0; i <= 100; i++) {
    for (const id of [2, 3, 4, 6, 7, 8, 15, 18, 19] as const) {
      const pose = exercisePose(id, i / 100);
      const crown = new Vector3(...pose.crown).sub(new Vector3(...pose.spine.at(-1)!));
      const angle = degrees(crown.angleTo(new Vector3(...pose.face)));
      assert.ok(Math.abs(angle - 90) < .5, `Exercise ${id} face is ${angle.toFixed(0)} degrees from the crown at ${i}%`);
    }
  }
});

test('the sleeve ends in a rounded shoulder cap, not a cone', async () => {
  const { sleeveProfile } = await import('../three/geometry.ts');
  for (const tip of [-.16, -.12]) {
    const profile = sleeveProfile(tip);
    const full = profile.find(([offset]) => offset === -.04)!;
    const widthAt = (share: number) => {
      const target = tip + (-.04 - tip) * share;
      const [lower, upper] = profile.filter(([offset]) => offset <= target).slice(-1).concat(profile.filter(([offset]) => offset >= target).slice(0, 1));
      return lower[0] === upper[0] ? lower[1] : lower[1] + (upper[1] - lower[1]) * (target - lower[0]) / (upper[0] - lower[0]);
    };
    // A cone would be 25% wide a quarter of the way along; a rounded cap is already about 70%.
    assert.ok(widthAt(.25) > .6 * full[1], `tip ${tip}: cap is only ${(widthAt(.25) / full[1] * 100).toFixed(0)}% wide a quarter of the way in`);
    assert.ok(profile.every(([, width, depth], i) => i === 0 || width > 0 && depth > 0));
    for (let i = 1; i < profile.length; i++) assert.ok(profile[i][0] > profile[i - 1][0]);
  }
});
