import { Group, Mesh, SphereGeometry, Vector3 } from 'three';
import type { Material } from 'three';
import { limbSections, loftGeometry, sagittalSections, sectionResolution, writeSections } from './geometry.ts';
import type { Profile } from './geometry.ts';
import { instructorMaterials } from './materials.ts';
import { body } from './proportions.ts';

export interface InstructorPose {
  shoulder: Vector3;
  waist: Vector3;
  pelvis: Vector3;
  chestAngle: number;
  lowerAngle: number;
  sides: readonly ArmAndLeg[];
}

interface ArmAndLeg {
  shoulder: Vector3;
  elbow: Vector3;
  wrist: Vector3;
  hip: Vector3;
  knee: Vector3;
  ankle: Vector3;
}

const neck: Profile = [[-.06, 0, 0], [-.05, .047, .039], [.025, .057, .044], [.043, 0, 0]];
const chest: Profile = [[.05, .176, .097], [.10, .165, .100], [.16, .146, .096]];
const lumbar: Profile = [[-.026, .133, .085], [0, .132, .082], [.06, .142, .082], [.12, .154, .091]];
const pelvis: Profile = [[-.040, .165, .096], [0, .162, body.restingPelvisHeight], [.063, .122, .077], [.099, 0, 0]];
const upperLeg: Profile = [[.0, .075, .085], [.18, .080, .089], [.42, .072, .080], [.70, .060, .065], [.92, .052, .053]];
const lowerLeg: Profile = [[.09, .051, .052], [.26, .057, .062], [.47, .048, .054], [.78, .032, .036], [.96, .032, .031], [1.02, 0, 0]];
const upperArm: Profile = [[-.12, 0, 0], [0, .044, .043], [.22, .044, .041], [.65, .033, .033], [.92, .028, .027]];
const forearm: Profile = [[.07, .030, .030], [.25, .032, .031], [.62, .024, .024], [.93, .020, .022], [1.04, .017, .020]];

export function buildInstructor() {
  const root = new Group();
  const materials = instructorMaterials();
  const sphere = new SphereGeometry(1, 24, 16);

  function ellipsoid(parent: Group, name: string, material: Material, position: number[], scale: number[]) {
    const mesh = new Mesh(sphere, material);
    mesh.name = name;
    mesh.position.set(position[0], position[1], position[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    parent.add(mesh);
    return mesh;
  }

  function loft(parent: Group, name: string, material: Material | Material[], rings: number) {
    const mesh = new Mesh(loftGeometry(rings), material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  const head = new Group();
  head.position.set(-.171, 0, 0);
  root.add(head);
  ellipsoid(head, 'occiput', materials.hair, [0, .088, 0], [.103, .088, .080]);
  ellipsoid(head, 'face', materials.skin, [.010, .109, 0], [.096, .073, .071]);
  ellipsoid(head, 'fringe', materials.hair, [-.068, .133, 0], [.039, .044, .071]);
  ellipsoid(head, 'nose', materials.skin, [.020, .177, 0], [.022, .015, .013]);
  ellipsoid(head, 'mouth', materials.skinShade, [.063, .168, 0], [.004, .0024, .020]);
  for (const sign of [-1, 1]) {
    ellipsoid(head, 'closed eye', materials.hair, [.001, .173, sign * .036], [.004, .0024, .016]);
    ellipsoid(head, 'ear', materials.skin, [.019, .103, sign * .070], [.019, .022, .011]);
  }
  const neckMesh = loft(root, 'neck', materials.skin, neck.length);
  writeSections(neckMesh.geometry, sagittalSections(neck, new Vector3(-.047, .083, 0), 0));

  const back: Profile = [[-.070, 0, 0], [-.030, .139, .074], [.010, .179, body.shoulderHeight]];
  const torso = loft(root, 'torso', [materials.shirt, materials.leggings], back.length + chest.length + lumbar.length + pelvis.length);
  const shirtIndices = (back.length + chest.length + lumbar.length - 1) * sectionResolution * 6;
  torso.geometry.addGroup(0, shirtIndices, 0);
  torso.geometry.addGroup(shirtIndices, torso.geometry.index!.count - shirtIndices, 1);

  const sides = [-1, 1].map((sign) => {
    const arm = loft(root, 'arm', materials.skin, upperArm.length + 1 + forearm.length);
    const leg = loft(root, 'leg', materials.leggings, upperLeg.length + 1 + lowerLeg.length);
    const sleeve = loft(root, 'sleeve', materials.shirt, 5);
    const shoe = new Group();
    const hand = new Group();
    root.add(shoe, hand);
    const soleProfile: Profile = [
      [-.058, 0, 0], [-.053, .032, .008], [-.039, .043, .008],
      [.044, .043, .008], [.100, .051, .008], [.139, .045, .008],
      [.161, .030, .007], [.167, 0, 0],
    ];
    const sole = loft(shoe, 'sole', materials.soles, soleProfile.length);
    writeSections(sole.geometry, sagittalSections(soleProfile, new Vector3(0, .008, 0), 0));
    const shoeProfile: Profile = [
      [-.056, 0, 0], [-.045, .035, .026], [-.026, .040, .039], [.015, .039, .044],
      [.058, .043, .027], [.112, .048, .021], [.145, .040, .016], [.164, 0, 0],
    ];
    const upper = loft(shoe, 'shoe upper', materials.shoes, shoeProfile.length);
    writeSections(upper.geometry, shoeProfile.flatMap((section) =>
      sagittalSections([section], new Vector3(0, section[2] + .01, 0), 0)));
    for (const [x, y] of [[.040, .080], [.055, .070], [.071, .062]]) {
      ellipsoid(shoe, 'lace', materials.laces, [x, y, 0], [.005, .003, .023]);
    }
    ellipsoid(hand, 'palm', materials.skin, [.028, .020, 0], [.047, .020, .027]);
    ellipsoid(hand, 'fingers', materials.skin, [.066, .012, .004 * sign], [.030, .012, .023]);
    ellipsoid(hand, 'thumb', materials.skin, [.028, .015, -.023 * sign], [.025, .015, .010]);
    return { arm, leg, sleeve, shoe, hand };
  });

  function apply(pose: InstructorPose) {
    const upperBack = sagittalSections(back, pose.shoulder, 0);
    writeSections(torso.geometry, [
      ...upperBack.slice(0, -1),
      { ...upperBack[upperBack.length - 1], backSupport: .70 },
      ...sagittalSections(chest, pose.shoulder, pose.chestAngle),
      ...sagittalSections(lumbar, pose.waist, (pose.chestAngle + pose.lowerAngle) / 2),
      ...sagittalSections(pelvis, pose.pelvis, pose.lowerAngle),
    ]);

    pose.sides.forEach(({ shoulder, elbow, wrist, hip, knee, ankle }, i) => {
      const { arm, leg, sleeve, hand, shoe } = sides[i];
      writeSections(leg.geometry, [
        ...limbSections(upperLeg, hip, knee),
        ...limbSections([[.99, .052, .053]], hip, knee.clone().addScaledVector(ankle.clone().sub(knee), .02)),
        ...limbSections(lowerLeg, knee, ankle),
      ]);
      writeSections(arm.geometry, [
        ...limbSections(upperArm, shoulder, elbow),
        ...limbSections([[1, .028, .028]], shoulder, elbow),
        ...limbSections(forearm, elbow, wrist),
      ]);
      writeSections(sleeve.geometry, limbSections([[-.16, 0, 0], [-.04, .050, .052],
        [.17, .049, .048], [.32, .045, .043], [.34, .037, .037]], shoulder, elbow));
      shoe.position.set(ankle.x, 0, ankle.z);
      hand.position.set(wrist.x, 0, wrist.z);
    });
  }

  return { root, apply };
}
