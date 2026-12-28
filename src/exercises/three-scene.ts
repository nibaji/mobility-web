import {
  AmbientLight, BoxGeometry, CylinderGeometry, DirectionalLight, HemisphereLight, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, Scene, Vector3,
} from 'three';
import { createCameraFit } from '../three/camera.ts';
import { addFloor, addHeldProp, addMat, heldSize } from '../three/equipment.ts';
import { addGym, gymExtent } from '../three/gym.ts';
import { addGuides } from '../three/guides.ts';
import { buildInstructor, foreheadRest } from '../three/instructor.ts';
import { openViewport } from '../three/viewport.ts';
import type { SceneFrame } from '../three/viewport.ts';
import { exercisePose } from './movement.ts';
import type { MovementId } from './movement.ts';
import type { HeldProp, Pose, Vec } from './rig.ts';
import { wallDepth } from './upright.ts';

const toWorld = (point: Vec) => new Vector3(...point).multiplyScalar(.01);
const up = new Vector3(0, 1, 0);
const wall = wallDepth / 100;
const wandLength = .72;

function placeEquipment(scene: Scene, pose: Pose, id: number) {
  const support = new MeshStandardMaterial({ color: 0x638679, roughness: .8 });
  const wood = new MeshStandardMaterial({ color: 0xa06f51, roughness: .74 });

  function box(dimensions: Vec, center: Vec, material = support) {
    const mesh = new Mesh(new BoxGeometry(...dimensions), material);
    mesh.position.set(...center);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  if (id === 9 || id === 14 || id === 21) {
    const { width, height, length, startZ } = foreheadRest;
    const fabric = new MeshStandardMaterial({ color: 0xded1ac, roughness: 1 });
    const towel = box([width, height, length], [0, height / 2, startZ + length / 2], fabric);
    towel.name = 'folded forehead towel';
  }
  if (pose.prop === 'wall') {
    // Draw the surface from inside the space so orbit never hides the instructor.
    const height = 2.03;
    const surface = new Mesh(new PlaneGeometry(1.64, height), support);
    surface.name = 'support wall';
    surface.rotation.y = Math.PI;
    surface.position.set(0, height / 2, wall);
    surface.receiveShadow = true;
    scene.add(surface);
  }
  if (pose.prop === 'chair') {
    box([.45, .035, .53], [0, .3925, -.097]);
    box([.45, .33, .035], [0, .65, -.37]);
    for (const x of [-.19, .19]) {
      box([.034, .42, .034], [x, .21, .14]);
      box([.034, .53, .034], [x, .265, -.335]);
    }
  }
  if (pose.prop === 'rail') {
    box([.048, 1.05, .048], [-.68, .525, .24]);
    box([.046, .046, .42], [-.68, 1.028, .24]);
    box([.40, .036, .05], [-.50, 1.042, .24]);
  }
  if (pose.prop === 'frontRail') {
    for (const x of [-.74, .74]) box([.048, 1.05, .048], [x, .525, .40]);
    box([1.53, .036, .05], [0, 1.042, .40]);
  }
  if (pose.wand) {
    const dowel = new Mesh(new CylinderGeometry(.012, .012, wandLength, 18), wood);
    dowel.castShadow = true;
    dowel.name = 'dowel';
    scene.add(dowel);
    return (next: Pose) => {
      const [left, right] = next.halves.map((side) => {
        // The stick lies across the palm just behind the knuckles, under the hand.
        const [hand, elbow] = [toWorld(side.arm[2]), toWorld(side.arm[1])];
        const fore = hand.clone().sub(elbow).normalize();
        const palm = new Vector3(0, -fore.z, fore.y).normalize();
        return hand.addScaledVector(fore, .078).addScaledVector(palm, .018 + .012);
      });
      dowel.position.copy(left).lerp(right, .5);
      dowel.quaternion.setFromUnitVectors(up, right.clone().sub(left).normalize());
    };
  }
}

const plateRadius = (held: HeldProp) => held.radius === undefined ? heldSize.plate.radius : held.radius / 100;

// Places a held kettlebell or plate on each frame. Its across axis follows the shoulder line.
function placeHeld(scene: Scene, setup: Pose) {
  if (!setup.held) return;
  const prop = addHeldProp(scene, setup.held.kind, plateRadius(setup.held));
  const x = new Vector3(), y = new Vector3(), z = new Vector3();
  return (next: Pose) => {
    prop.visible = Boolean(next.held);
    if (!next.held) return;
    y.set(...next.held.normal).normalize();
    x.copy(toWorld(next.halves[1].arm[0])).sub(toWorld(next.halves[0].arm[0]));
    x.addScaledVector(y, -x.dot(y));
    if (x.lengthSq() < 1e-8) x.set(1, 0, 0).addScaledVector(y, -y.x);
    x.normalize();
    z.crossVectors(x, y);
    prop.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    prop.position.copy(toWorld(next.held.center));
  };
}

function frameBounds(poseAt: (progress: number) => Pose, stand: Pose) {
  const min = new Vector3(Infinity, 0, Infinity);
  const max = new Vector3(-Infinity, 0, -Infinity);
  for (let i = 0; i <= 32; i++) {
    const p = poseAt(i / 32);
    for (const point of [p.crown, ...p.spine, ...p.halves.flatMap(({ arm, leg, foot }) => [...arm, ...leg, foot])]) {
      min.min(toWorld(point));
      max.max(toWorld(point));
    }
    // The margin below covers a hand's first 12 cm; reaching fingers need a little more.
    p.halves.forEach(({ arm: [, elbow, wrist] }, i) => {
      const fingers = p.handAims?.[i]?.fingers;
      const tip = toWorld(wrist).addScaledVector((fingers ? toWorld(fingers) : toWorld(wrist).sub(toWorld(elbow))).normalize(), .06);
      min.min(tip);
      max.max(tip);
    });
    for (const point of gymExtent(p.gym ?? [])) {
      min.min(toWorld(point));
      max.max(toWorld(point));
    }
    if (p.held) {
      const reach = p.held.kind === 'plate' ? plateRadius(p.held) : heldSize.kettlebell.reach;
      const center = toWorld(p.held.center);
      min.min(center.clone().subScalar(reach));
      max.max(center.clone().addScalar(reach));
    }
  }
  min.x -= .125;
  min.z -= .125;
  max.x += .125;
  max.z += .125;
  max.y += .12;
  if (stand.prop === 'rail') min.x = Math.min(min.x, -.72);
  if (stand.prop === 'frontRail') {
    min.x = Math.min(min.x, -.77);
    max.x = Math.max(max.x, .77);
    max.z = Math.max(max.z, .43);
  }
  if (stand.prop === 'wall') max.z = Math.max(max.z, wall);
  if (stand.prop === 'chair') min.z = Math.min(min.z, -.41);
  if (stand.wand) {
    min.x = Math.min(min.x, -wandLength / 2 - .2);
    max.x = Math.max(max.x, wandLength / 2 + .2);
  }
  const center = min.clone().lerp(max, .5);
  const corners = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))));
  return { min, max, center, corners };
}

export function createCatalogueScene(id: MovementId) {
  return createPoseScene((progress) => exercisePose(id, progress), id);
}

// Builds a scene from any pose function. Catalogue exercises pass their own id (1-21) so the
// instructor keeps its per-exercise hand and foot rules; routine moves pass an id of 100 or more
// and are drawn from the pose's hand and foot hints instead.
export function createPoseScene(poseAt: (progress: number) => Pose, id: number) {
  const setup = poseAt(0);
  const { min, max, center, corners } = frameBounds(poseAt, setup);
  const scene = new Scene();
  const floor = setup.floor ? addMat(scene, { minX: min.x - .04, maxX: max.x + .04, thickness: .014,
    halfWidth: Math.max(Math.abs(min.z), Math.abs(max.z)) + .045 }) : addFloor(scene);
  const equipment = placeEquipment(scene, setup, id);
  const held = placeHeld(scene, setup);
  const gym = setup.gym && addGym(scene, setup.gym);
  const instructor = buildInstructor();
  instructor.root.traverse((object) => {
    if (object instanceof Mesh) object.castShadow = true;
  });
  scene.add(instructor.root, new AmbientLight(0xf5eee6, .36), new HemisphereLight(0xf0f5ff, 0xcde3dc, 1.35));
  const light = new DirectionalLight(0xfff4df, 2.05);
  light.position.copy(center).add(new Vector3(-.85, 2.9, 1.65));
  light.target.position.copy(center);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  Object.assign(light.shadow.camera, { left: -1.55, right: 1.55, top: 1.55, bottom: -1.55, near: .1, far: 6 });
  light.shadow.normalBias = .012;
  light.shadow.bias = -.00025;
  scene.add(light, light.target);

  const guides = addGuides(scene, 12, 7, 9);
  guides.effort.material.depthTest = false;
  guides.effort.renderOrder = 2;
  guides.effort.scale.set(.068, .068, .068);
  let previous: SceneFrame | undefined;
  let pose = setup;
  return {
    scene, light, floor, instructor,
    fit: createCameraFit(center, corners),
    update(frame: SceneFrame) {
      const poseChanged = frame.progress !== previous?.progress;
      const guidesChanged = !previous || previous.guide !== frame.guide || Boolean(frame.guide && poseChanged);
      if (poseChanged) {
        pose = poseAt(frame.progress);
        instructor.applyCatalogue(pose, id, pose.prop === 'wall' ? wall : undefined);
        equipment?.(pose);
        held?.(pose);
        gym?.(pose.gym);
      }
      if (guidesChanged) {
        const contacts = frame.guide === 'contacts' ? pose.contacts.map(toWorld) : [];
        if (contacts.length && id === 19) {
          const [rail] = contacts;
          contacts.splice(0, contacts.length, rail, ...instructor.soleContacts());
        }
        if (contacts.length && (id === 9 || id === 14 || id === 21)) {
          contacts[2].set(0, foreheadRest.height, foreheadRest.startZ);
        }
        const jointLines = frame.guide === 'alignment' ? [pose.spine, ...pose.halves.flatMap(({ arm, leg }) => [arm, leg])] : [];
        const blades = frame.guide === 'alignment' && pose.blades ? pose.blades.map(toWorld) : [];
        const dots = contacts.length ? contacts : [
          ...(jointLines.length ? pose.halves.flatMap(({ arm, leg }) => [toWorld(arm[1]), toWorld(leg[1])]) : []), ...blades,
        ];
        guides.dots.forEach((mesh, index) => {
          const point = dots[index];
          mesh.visible = Boolean(point);
          if (point) mesh.position.copy(point);
        });
        guides.lines.forEach((line, index) => {
          const points = jointLines[index];
          line.visible = Boolean(points);
          if (points) line.geometry.setFromPoints(Array.from({ length: 9 }, (_, i) => toWorld(points[Math.min(i, points.length - 1)])));
        });
        guides.effort.visible = frame.guide === 'effort';
        if (guides.effort.visible) guides.effort.position.copy(toWorld(pose.effort));
      }
      previous = frame;
      return { poseChanged, guidesChanged };
    },
  };
}

export function openExerciseScene(id: MovementId, canvas: HTMLCanvasElement, onFailure: () => void) {
  return openViewport(canvas, () => createCatalogueScene(id), onFailure);
}
