import { AmbientLight, DirectionalLight, HemisphereLight, Mesh, Scene } from 'three';
import { addMat } from '../three/equipment.ts';
import { buildInstructor } from '../three/instructor.ts';
import { openViewport } from '../three/viewport.ts';
import type { SceneFrame } from '../three/viewport.ts';
import { buildBridgeGuides } from './three-guides.ts';
import { bridgeMat, fitBridgeCamera, matCenter } from './three-camera.ts';
import { bridgeSpacePose } from './space-pose.ts';
import { liftAt } from './movement.ts';

export function createBridgeScene() {
  const scene = new Scene();
  const floor = addMat(scene, bridgeMat);
  const instructor = buildInstructor();
  instructor.root.traverse((object) => {
    if (object instanceof Mesh) object.castShadow = true;
  });
  scene.add(instructor.root, new AmbientLight(0xf5eee6, .36), new HemisphereLight(0xf0f5ff, 0xcde3dc, 1.35));
  const light = new DirectionalLight(0xfff4df, 2.05);
  light.position.set(-.85, 2.9, 1.65);
  light.target.position.copy(matCenter);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  Object.assign(light.shadow.camera, { left: -1.1, right: 1.1, top: .95, bottom: -.95, near: .1, far: 6 });
  light.shadow.normalBias = .012;
  light.shadow.bias = -.00025;
  scene.add(light, light.target);
  const guides = buildBridgeGuides(scene);
  let pose: ReturnType<typeof bridgeSpacePose> | undefined;
  let previous: SceneFrame | undefined;

  return {
    scene, light, floor, fit: fitBridgeCamera,
    update(frame: SceneFrame) {
      const poseChanged = !pose || pose.lift !== liftAt(frame.progress);
      if (poseChanged) {
        pose = bridgeSpacePose(frame.progress);
        instructor.apply(pose);
      }
      const guidesChanged = !previous || previous.guide !== frame.guide ||
        Boolean(frame.guide && (poseChanged || previous.view !== frame.view));
      if (guidesChanged && pose) guides(pose, frame);
      previous = frame;
      return { poseChanged, guidesChanged };
    },
  };
}

export function openBridgeScene(canvas: HTMLCanvasElement, onFailure: () => void) {
  return openViewport(canvas, createBridgeScene, onFailure);
}
