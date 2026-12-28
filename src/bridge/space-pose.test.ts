import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, OrthographicCamera, Vector3 } from 'three';
import { body } from '../three/proportions.ts';
import { buildInstructor } from '../three/instructor.ts';
import { duration } from './movement.ts';
import { bridgeSpacePose } from './space-pose.ts';
import { bridgeMat, fitBridgeCamera } from './three-camera.ts';
import { cameraPresets } from './three-view.ts';
import { adjustCamera, presetView } from '../three/view.ts';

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

test('1,001 samples preserve lengths, symmetric contacts, and continuous geometry', (context) => {
  const rig = buildInstructor();
  const meshes: Mesh[] = [];
  rig.root.traverse((object) => { if (object instanceof Mesh) meshes.push(object); });
  const findMeshes = (name: string) => meshes.filter((mesh) => mesh.name === name);
  const { ankleX } = body;
  const mat = bridgeMat;

  const start = bridgeSpacePose(0);
  let last = start;
  let previousSurface: Vector3[][] | undefined;
  let minHeight = Infinity;
  let minLegGap = Infinity;
  let maxVertexStep = 0;
  let maxLengthError = 0;

  for (let i = 0; i <= 1000; i++) {
    const progress = i / 1000;
    const pose = bridgeSpacePose(progress);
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
        assert.ok(point.y >= -tolerance, `${i} ${meshes[meshIndex].name} intersects mat: ${point.y}`);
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

  context.diagnostic(`Clearance ${(minHeight * 1000).toFixed(3)} mm; leg gap ${(minLegGap * 1000).toFixed(2)} mm; largest vertex step ${(maxVertexStep * 1000).toFixed(3)} mm; length error ${maxLengthError.toExponential(2)} m`);
  assert.deepEqual(last, start);
});

test('the bridge lifts smoothly, holds and returns to the starting position', () => {
  const start = bridgeSpacePose(0);
  const early = bridgeSpacePose(500 / duration);
  const middle = bridgeSpacePose(1000 / duration);
  const peak = bridgeSpacePose(2000 / duration);
  assert.ok(early.pelvis.y > start.pelvis.y && middle.pelvis.y > early.pelvis.y && peak.pelvis.y > middle.pelvis.y);
  assert.deepEqual(peak, bridgeSpacePose(2300 / duration));
  assert.deepEqual(middle, bridgeSpacePose(4000 / duration));
  assert.deepEqual(bridgeSpacePose(5400 / duration), start);

  peak.sides.forEach(({ hip, knee, shoulder }) => {
    const hipExtension = shoulder.clone().sub(hip).angleTo(knee.clone().sub(hip)) * degrees;
    assert.ok(hipExtension >= 163, `near alignment at the peak: ${hipExtension}°`);
  });
  // Seen from the side, the trunk and thighs form a straight line at the top, without passing it.
  const pitch = (from: Vector3, to: Vector3) => Math.atan2(to.y - from.y, to.x - from.x) * degrees;
  const flexion = pitch(peak.sides[0].hip, peak.sides[0].knee) - pitch(peak.shoulder, peak.pelvis);
  assert.ok(flexion > -5 && flexion < 5, `hip flexion at the peak: ${flexion.toFixed(1)}°`);

});

test('side, foot-end and oblique presets fit the actual rig and mat at mobile and desktop aspects and bounded orbit', () => {
  const rig = buildInstructor();
  const camera = new OrthographicCamera();
  const { minX, maxX, thickness, halfWidth } = bridgeMat;
  const mat = [minX, maxX].flatMap((x) => [-thickness, 0].flatMap((y) => [-halfWidth, halfWidth].map((z) => new Vector3(x, y, z))));
  for (const progress of [0, 1 / 6, .4, 2 / 3]) {
    rig.apply(bridgeSpacePose(progress));
    rig.root.updateMatrixWorld(true);
    const points = [...mat];
    rig.root.traverse((object) => { if (object instanceof Mesh) points.push(...vertexPositions(object)); });

    for (const aspect of [1.3, 16 / 9, 3.2]) {
      for (const preset of cameraPresets) {
        const start = presetView(preset);
        for (const view of [start, adjustCamera(start, 160, 80, 2), adjustCamera(start, -142, -30, .5)]) {
          fitBridgeCamera(camera, aspect, view);
          for (const point of points) {
            const { x, y, z } = point.clone().project(camera);
            assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1, `clipped ${progress} ${preset.id}`);
          }
        }
      }
    }
  }
});
