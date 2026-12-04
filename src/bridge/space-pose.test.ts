import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, OrthographicCamera, Vector3 } from 'three';
import { body } from '../three/proportions.ts';
import { buildInstructor } from '../three/instructor.ts';
import { bridgePose, duration } from './movement.ts';
import type { Variant } from './movement.ts';
import { bridgeSpacePose } from './space-pose.ts';
import { fitBridgeCamera } from './three-camera.ts';
import { cameraPresets, defaultCamera } from './three-view.ts';
import type { BridgeView } from './three-view.ts';

const variants: Variant[] = ['standard', 'partial', 'arch', 'knee-drift'];
const tolerance = 1e-6;
const degrees = 180 / Math.PI;

function near(actual: number, expected: number, margin = tolerance) {
  assert.ok(Math.abs(actual - expected) < margin, `${actual} differs from ${expected} (margin ${margin})`);
}

function vertexPositions(mesh: Mesh) {
  const position = mesh.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
}

function lowest(points: Vector3[]) {
  assert.ok(points.length);
  return Math.min(...points.map(({ y }) => y));
}

test('1,001 samples per variant preserve lengths, symmetric contacts, and continuous geometry', (context) => {
  const rig = buildInstructor();
  const meshes: Mesh[] = [];
  rig.root.traverse((object) => { if (object instanceof Mesh) meshes.push(object); });
  const findMeshes = (name: string) => meshes.filter((mesh) => mesh.name === name);
  const { ankleX, mat } = body;

  for (const variant of variants) {
    const start = bridgeSpacePose(0, variant);
    let last = start;
    let previousSurface: Vector3[][] | undefined;
    let minHeight = Infinity;
    let minLegGap = Infinity;
    let maxVertexStep = 0;
    let maxLengthError = 0;

    for (let i = 0; i <= 1000; i++) {
      const progress = i / 1000;
      const pose = bridgeSpacePose(progress, variant);
      near(pose.lift, bridgePose(progress, variant).liftAmount);
      const checkLink = (from: Vector3, to: Vector3, length: number) => {
        const actual = from.distanceTo(to);
        maxLengthError = Math.max(maxLengthError, Math.abs(actual - length));
        near(actual, length);
      };
      checkLink(pose.shoulder, pose.waist, body.chest);
      checkLink(pose.waist, pose.pelvis, body.lowerTrunk);
      assert.ok(pose.pelvis.distanceTo(last.pelvis) < .001);
      pose.sides.forEach(({ hip, knee, ankle, shoulder, elbow, wrist }, side) => {
        checkLink(hip, knee, body.thigh);
        checkLink(knee, ankle, body.shin);
        assert.deepEqual(ankle, start.sides[side].ankle);
        assert.deepEqual(shoulder, start.sides[side].shoulder);
        assert.deepEqual(elbow, start.sides[side].elbow);
        assert.deepEqual(wrist, start.sides[side].wrist);
        const flexion = 180 - hip.clone().sub(knee).angleTo(ankle.clone().sub(knee)) * degrees;
        assert.ok(flexion > 65 && flexion < 126, `plausible knee flexion: ${flexion}`);
        assert.ok(knee.distanceTo(last.sides[side].knee) < .001);
      });
      last = pose;

      rig.apply(pose);
      rig.root.updateMatrixWorld(true);
      const surfaces = new Map(meshes.map((mesh) => [mesh, vertexPositions(mesh)]));
      const vertexBatches = [...surfaces.values()];
      vertexBatches.forEach((points, meshIndex) => {
        minHeight = Math.min(minHeight, lowest(points));
        for (const [j, point] of points.entries()) {
          assert.ok(point.y >= -tolerance, `${variant} ${i} ${meshes[meshIndex].name} intersects mat: ${point.y}`);
          assert.ok(point.x > mat.minX && point.x < mat.maxX && Math.abs(point.z) < mat.halfWidth && point.y < .56);
          if (previousSurface) {
            maxVertexStep = Math.max(maxVertexStep, point.distanceTo(previousSurface[meshIndex][j]));
            assert.ok(point.distanceTo(previousSurface[meshIndex][j]) < .0015, 'no discontinuous mesh vertices');
          }
        }
      });
      previousSurface = vertexBatches;

      for (const sole of findMeshes('sole')) {
        const points = surfaces.get(sole)!;
        near(lowest(points.filter(({ x }) => x < ankleX - .025)), 0);
        near(lowest(points.filter(({ x }) => x > ankleX + .075)), 0);
      }
      const torso = surfaces.get(findMeshes('torso')[0])!;
      for (const sign of [-1, 1]) {
        near(lowest(torso.filter(({ x, z }) => Math.abs(x - .01) < .001 && sign * z > .12)), 0);
      }
      for (const part of ['occiput', 'palm', 'arm']) {
        for (const mesh of findMeshes(part)) near(lowest(surfaces.get(mesh)!), 0, .0005);
      }
      const hipClearance = lowest(torso.filter(({ x }) => x > pose.pelvis.x - .035));
      if (pose.lift === 0) near(hipClearance, 0, .0005);
      if (pose.lift === 1) assert.ok(hipClearance > .08, 'pelvis lifts clear of the mat');
      const [left, right] = findMeshes('leg').map((mesh) => surfaces.get(mesh)!);
      const gap = Math.min(...right.map(({ z }) => z)) - Math.max(...left.map(({ z }) => z));
      minLegGap = Math.min(minLegGap, gap);
      assert.ok(gap > .02, `left and right leg meshes clear by ${gap} m`);
      for (const [index, leg] of [left, right].entries()) {
        const side = index === 0 ? -1 : 1;
        const outerLeg = leg.filter(({ x }) => x < .54);
        const arm = surfaces.get(findMeshes('arm')[index])!.filter(({ x }) => x > .28);
        assert.ok(Math.min(...arm.map(({ z }) => z * side)) - Math.max(...outerLeg.map(({ z }) => z * side)) > .006);
      }
    }

    context.diagnostic(`${variant}: clearance ${(minHeight * 1000).toFixed(3)} mm; leg gap ${(minLegGap * 1000).toFixed(2)} mm; largest vertex step ${(maxVertexStep * 1000).toFixed(3)} mm; length error ${maxLengthError.toExponential(2)} m`);
    assert.deepEqual(last, start);
  }
});

test('the bridge lift, hold and return express meaningful technique changes', () => {
  const start = bridgeSpacePose(0, 'standard');
  const early = bridgeSpacePose(500 / duration, 'standard');
  const middle = bridgeSpacePose(1000 / duration, 'standard');
  const peak = bridgeSpacePose(2000 / duration, 'standard');
  assert.ok(early.pelvis.y > start.pelvis.y && middle.pelvis.y > early.pelvis.y && peak.pelvis.y > middle.pelvis.y);
  assert.deepEqual(peak, bridgeSpacePose(2300 / duration, 'standard'));
  assert.deepEqual(middle, bridgeSpacePose(4000 / duration, 'standard'));
  for (const variant of variants) assert.deepEqual(bridgeSpacePose(5400 / duration, variant), start);

  peak.sides.forEach(({ hip, knee, shoulder }) => {
    const hipExtension = shoulder.clone().sub(hip).angleTo(knee.clone().sub(hip)) * degrees;
    assert.ok(hipExtension >= 163, `near alignment at the peak: ${hipExtension}°`);
  });
  const arch = bridgeSpacePose(.4, 'arch');
  near((arch.chestAngle - arch.lowerAngle - peak.chestAngle + peak.lowerAngle) * degrees, 22);
  assert.ok(arch.waist.y - peak.waist.y > .028);
  assert.ok(arch.pelvis.distanceTo(peak.pelvis) < .020);
  const inward = bridgeSpacePose(.4, 'knee-drift');
  inward.sides.forEach(({ knee, ankle }, i) => {
    near(Math.abs(peak.sides[i].knee.z - knee.z), .071);
    assert.deepEqual(ankle, peak.sides[i].ankle);
  });
  const partial = bridgeSpacePose(.4, 'partial');
  near((partial.pelvis.y - start.pelvis.y) / (peak.pelvis.y - start.pelvis.y), .48, .03);
});

test('side, foot-end and oblique presets fit the actual rig and mat at mobile and desktop aspects and bounded orbit', () => {
  const rig = buildInstructor();
  const camera = new OrthographicCamera();
  const { minX, maxX, thickness, halfWidth } = body.mat;
  const mat = [minX, maxX].flatMap((x) => [-thickness, 0].flatMap((y) => [-halfWidth, halfWidth].map((z) => new Vector3(x, y, z))));
  for (const variant of variants) {
    rig.apply(bridgeSpacePose(.4, variant));
    rig.root.updateMatrixWorld(true);
    const points = [...mat];
    rig.root.traverse((object) => { if (object instanceof Mesh) points.push(...vertexPositions(object)); });

    for (const aspect of [1.3, 16 / 9, 3.2]) {
      for (const view of Object.keys(cameraPresets) as BridgeView[]) {
        for (const adjustment of [defaultCamera, { orbit: 160, elevation: 48, zoom: 1 }, { orbit: -142, elevation: -20, zoom: .65 }]) {
          fitBridgeCamera(camera, aspect, view, adjustment);
          for (const point of points) {
            const { x, y, z } = point.clone().project(camera);
            assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, `clipped ${variant} ${view}`);
          }
        }
      }
    }
  }
});
