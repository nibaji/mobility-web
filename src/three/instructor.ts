import { BufferGeometry, Group, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { Material } from 'three';
import { jointedLimb, jointedRings, limbSections, loftGeometry, sagittalSections, sectionResolution, sleeveProfile, writeSections } from './geometry.ts';
import type { Profile, Section } from './geometry.ts';
import type { FootMode, HandAim, HandMode, HeldProp, Pose, Vec } from '../exercises/rig.ts';
import { handSize, palmShape, placeThumb, shapeFingers, thumbShape } from './hand.ts';
import { instructorMaterials } from './materials.ts';
import { body } from './proportions.ts';
import { ballOfFoot } from '../exercises/upright.ts';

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
// Start the catalogue thigh inside the covered pelvis and taper into the upper
// leg so the trouser fabric stays joined when the hip flexes or opens sideways.
const catalogueThigh: Profile = [[-.13, .025, .035], [.11, .073, .078], [.42, .072, .080],
  [.70, .060, .065], [.92, .052, .053]];
const lowerLeg: Profile = [[.09, .051, .052], [.26, .057, .062], [.47, .048, .054], [.78, .032, .036], [.96, .032, .031], [1.02, 0, 0]];
const upperArm: Profile = [[-.12, 0, 0], [0, .044, .043], [.22, .044, .041], [.65, .033, .033], [.92, .028, .027]];
// The last rings round off about the wrist joint, so a bent wrist shows no open end.
const forearm: Profile = [[.12, .030, .030], [.25, .032, .031], [.62, .024, .024], [.93, .020, .022],
  [1, .0185, .0205], [1.04, .016, .018], [1.065, .0095, .0105], [1.075, 0, 0]];
// From this fraction of the forearm on, the wrist is broader than it is thick and turns with the hand.
const wristStart = .9;
const wristShape = [1.22, .86] as const;
const supportedForearm: Profile = [[.12, .044, .031], [.25, .042, .032], [.62, .036, .024],
  [.93, .030, .020], [1, .029, .018], [1.04, .025, .016], [1.065, .015, .009], [1.075, 0, 0]];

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
    const arm = loft(root, 'arm', materials.skin, jointedRings(upperArm.length, forearm.length));
    const leg = loft(root, 'leg', materials.leggings, jointedRings(upperLeg.length, lowerLeg.length));
    const sleeve = loft(root, 'sleeve', materials.shirt, sleeveProfile(-.16).length);
    const shoe = new Group();
    const hand = new Group();
    root.add(shoe, hand);
    const soleProfile: Profile = [
      [-.058, 0, 0], [-.053, .032, .008], [-.039, .043, .008],
      [.044, .043, .008], [.100, .051, .008], [.139, .045, .008],
      [.161, .030, .007], [.167, 0, 0],
    ];
    const sole = loft(shoe, 'sole', materials.soles, soleProfile.length);
    const soleSections = sagittalSections(soleProfile, new Vector3(0, .008, 0), 0);
    writeSections(sole.geometry, soleSections);
    const shoeProfile: Profile = [
      [-.056, 0, 0], [-.045, .035, .026], [-.026, .040, .039], [.015, .039, .044],
      [.058, .043, .027], [.112, .048, .021], [.145, .040, .016], [.164, 0, 0],
    ];
    const upper = loft(shoe, 'shoe upper', materials.shoes, shoeProfile.length);
    const upperSections = shoeProfile.flatMap((section) =>
      sagittalSections([section], new Vector3(0, section[2] + .01, 0), 0));
    writeSections(upper.geometry, upperSections);
    for (const [x, y] of [[.040, .080], [.055, .070], [.071, .062]]) {
      ellipsoid(shoe, 'lace', materials.laces, [x, y, 0], [.005, .003, .023]);
    }
    ellipsoid(hand, 'palm', materials.skin, [...palmShape.center], [...palmShape.scale]);
    const fingers = new Mesh(new BufferGeometry(), materials.skin);
    fingers.name = 'fingers';
    hand.add(fingers);
    shapeFingers(fingers, -sign);
    placeThumb(ellipsoid(hand, 'thumb', materials.skin, [...thumbShape.center], [...thumbShape.scale]), -sign);
    return { arm, leg, sleeve, shoe, sole, soleSections, upper, upperSections, hand };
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
      writeSections(leg.geometry, jointedLimb(limbSections(upperLeg, hip, knee), limbSections(lowerLeg, knee, ankle), knee, .052, .053));
      writeSections(arm.geometry, jointedLimb(limbSections(upperArm, shoulder, elbow), limbSections(forearm, elbow, wrist), elbow, .028, .028));
      writeSections(sleeve.geometry, limbSections(sleeveProfile(-.16), shoulder, elbow));
      shoe.position.set(ankle.x, 0, ankle.z);
      hand.position.set(wrist.x, 0, wrist.z);
    });
  }

  let foreheadOffset: number | undefined;

  function applyCatalogue(pose: Pose, exercise: number, wall?: number) {
    const spine = pose.spine.map(world);
    const hip = spine[0];
    const chestCenter = spine.at(-1)!;
    const lateral = world(pose.halves[1].arm[0]).sub(world(pose.halves[0].arm[0])).normalize();
    const axis = chestCenter.clone().sub(hip).normalize();
    // Routine moves (ids >= 100) and any pose with hand or foot hints use the generic, hint-driven path.
    const generic = exercise >= 100 || Boolean(pose.hands || pose.feet);
    // The generic pelvis follows the hip line, so it can roll; the catalogue pelvis always lies along x.
    const pelvisLateral = generic ? world(pose.halves[1].leg[0]).sub(world(pose.halves[0].leg[0])).normalize() : new Vector3(1, 0, 0);
    const backVsFront = exercise === 1 || exercise === 13 ? -1 : 1;
    const torsoProfile: Profile = [
      [-.098, 0, 0], [-.092, .040, .016], [-.081, .067, .036], [-.065, .096, .063], [-.045, .117, .076], [-.022, .134, .085],
      [.045, .142, .085],
      [.105, .138, .080], [.17, .127, .077], [.24, .116, .074], [.30, .123, .080],
      [.37, .140, .087], [.43, .154, .093], [.48, .151, .087], [.52, .138, .073],
      [.55, .103, .058], [.58, 0, 0],
    ];
    const pelvisAxis = pose.pelvis && new Vector3(...pose.pelvis).normalize();
    const spinePoint = (fraction: number) => {
      const point = trunkPoint(fraction);
      if (!pelvisAxis) return point;
      const along = fraction * .51;
      if (along < 0) return hip.clone().addScaledVector(pelvisAxis, along);
      // A pelvis turned from the first spine segment stays straight for 10 cm; the back above it bends to meet the trunk.
      const t = 1 - Math.min(1, Math.max(0, (along - .10) / .26));
      return point.addScaledVector(pelvisAxis.clone().sub(spine[1].clone().sub(hip).normalize()), along * t * t * (3 - 2 * t));
    };
    const trunkPoint = (fraction: number) => {
      if (fraction < 0) return hip.clone().addScaledVector(axis, fraction * .51);
      if (fraction > 1) return chestCenter.clone().addScaledVector(axis, (fraction - 1) * .51);
      const index = fraction * (spine.length - 1);
      const left = Math.min(spine.length - 2, Math.floor(index));
      return spine[left].clone().lerp(spine[left + 1], index - left);
    };
    // The shoulder blades slide over the ribs: the shirt follows the shoulders, the neckline stays put.
    const girdleOffset = world(pose.halves[0].arm[0]).lerp(world(pose.halves[1].arm[0]), .5).sub(chestCenter);
    const movingGirdle = (generic || exercise === 4 || exercise === 5 || exercise === 8) && girdleOffset.lengthSq() > 1e-8;
    const trunk = torsoProfile.map(([offset, width, depth]): Section => {
      const fraction = offset / .51;
      const tangent = spinePoint(fraction + .02).sub(spinePoint(fraction - .02)).normalize();
      const transverse = pelvisLateral.clone().lerp(lateral, Math.max(0, Math.min(1, fraction)));
      const top = transverse.cross(tangent).normalize().multiplyScalar(backVsFront);
      const side = tangent.clone().cross(top).normalize();
      const center = spinePoint(fraction);
      if (!movingGirdle) return { center, top, side, width, depth };
      const shift = girdleOffset.clone().multiplyScalar(Math.exp(-((Math.min(0, offset - .47) / .09) ** 2)));
      return { center, top, side, width, depth, shoulders: { minus: shift, plus: shift } };
    });
    // The catalogue trunk has more rings than the bridge's, which `buildInstructor` sets up.
    if (torso.geometry.getAttribute('position').count !== trunk.length * sectionResolution) {
      torso.geometry.dispose();
      torso.geometry = loftGeometry(trunk.length);
    }
    torso.geometry.clearGroups();
    const pants = 7 * sectionResolution * 6;
    torso.geometry.addGroup(0, pants, 1);
    torso.geometry.addGroup(pants, torso.geometry.index!.count - pants, 0);
    writeSections(torso.geometry, trunk, 0);

    if (pose.blades) {
      // Shape two shallow ridges in the shirt over the moving shoulder blades.
      const points = torso.geometry.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
        if (y <= chestCenter.y) continue;
        const blade = pose.blades[x < 0 ? 0 : 1];
        const dx = (x - blade[0] * .01) / .035;
        const dz = (z - blade[2] * .01) / .065;
        points.setY(i, y + .016 * Math.exp(-dx * dx - dz * dz));
      }
      points.needsUpdate = true;
      torso.geometry.computeVertexNormals();
      torso.geometry.computeBoundingSphere();
    }

    const headAxis = world(pose.crown).sub(chestCenter).normalize();
    const face = world(pose.face).normalize();
    orient(head, headAxis.clone().negate(), face);
    const headCenter = chestCenter.clone().addScaledVector(headAxis, .16);
    const headOrigin = headCenter.clone().sub(new Vector3(0, .088, 0).applyQuaternion(head.quaternion));
    head.position.copy(headOrigin);
    const prone = exercise === 9 || exercise === 14 || exercise === 21;
    const supine = exercise === 1 || exercise === 13;
    if (supine) head.position.y -= bounds(head, 'y')[0];
    if (generic && pose.floor && face.y > .7) {
      // Lying face up, a head within 3 cm of the mat rests on it.
      const low = bounds(head, 'y')[0];
      if (low < .03) head.position.y -= low;
    }
    if (prone) {
      // Head geometry and its neutral pose are fixed for these three drills.
      // Seat the brow on the crown-side edge of the folded towel.
      foreheadOffset ??= foreheadRest.height - browHeight(head);
      head.position.y += foreheadOffset;
    }
    const neckEnd = head.position.clone().add(new Vector3(.025, .088, 0).applyQuaternion(head.quaternion));
    writeSections(neckMesh.geometry, limbSections([[0, .044, .041], [.20, .044, .041], [.78, .047, .044], [1, 0, 0]],
      chestCenter, neckEnd), 0);

    const tail = (pelvisAxis?.clone() ?? spine[1].clone().sub(spine[0]).normalize()).negate();
    // The figure's right is the face direction crossed with the crown direction.
    const shoulderMid = world(pose.halves[0].arm[0]).lerp(world(pose.halves[1].arm[0]), .5);
    const rightward = face.clone().cross(headAxis);
    // Lesson 6 grips its stick unless the pose shapes the hands itself.
    const shapes = pose.handShapes ?? (pose.wand ? [stickGrip, stickGrip] : undefined);
    pose.halves.forEach(({ arm: articulatedArm, leg: articulatedLeg, foot }, i) => {
      const [shoulder, elbow, wrist] = articulatedArm.map(world);
      const [hip, knee, ankle] = articulatedLeg.map(world);
      const { leg, hand, shoe } = sides[i];
      const fore = wrist.clone().sub(elbow).normalize();
      const lower = ankle.clone().sub(knee).normalize();
      const upper = knee.clone().sub(hip).normalize();
      // The root of a thigh turned away from the pelvis's line draws in, so it stays under the buttock.
      const thigh = limbSections(catalogueThigh, hip, knee);
      const away = Math.min(1, Math.max(0, (upper.angleTo(tail) - .6) / .9));
      const root = spine[0].clone().sub(hip).multiplyScalar(.4).add(hip).addScaledVector(upper, -.02);
      thigh[0].center.lerp(root, away * away * (3 - 2 * away));
      writeSections(leg.geometry, jointedLimb(thigh, limbSections(lowerLeg, knee, ankle), knee, .052, .053), 0);
      // The first half is the figure's right side, except when it lies on its back.
      const right = generic ? shoulder.clone().sub(shoulderMid).dot(rightward) > 0 : (i === 0) !== supine;
      const lateral = new Vector3(i === 0 ? -1 : 1, 0, 0);
      for (const digit of hand.children) {
        if (digit.name === 'fingers') shapeFingers(digit as Mesh, right ? -1 : 1, shapes?.[i]);
        if (digit.name === 'thumb') placeThumb(digit as Mesh, right ? -1 : 1, shapes?.[i]);
      }
      if (generic) {
        const outward = shoulder.clone().sub(shoulderMid).normalize();
        placeHand(i, pose.hands?.[i] ?? 'hang', elbow, wrist, right, outward, face, headAxis, pose.held, pose.handAims?.[i]);
        drawArm(i, shoulder, elbow, wrist, tail, chestCenter, exercise, wall);
        placeFoot(i, pose.feet?.[i] ?? 'flat', knee, ankle, world(foot), face, headAxis, pose.footAims?.[i], pose.soleAims?.[i]);
        return;
      }

      const wallWeight = wall === undefined ? 0 : Math.min(1, Math.max(0, (wrist.z - wall + .067) / .038));
      let restingOnHip: Quaternion | undefined;
      let turnToWall = 0;
      let palmDirection = fore.clone();
      let palmTop = new Vector3(0, 0, 1);
      if (exercise === 7 && wall !== undefined) {
        const travel = Math.min(1, Math.max(0, (wrist.z + .12) / (wall - .028 + .12)));
        const forearm = fore.clone();
        if (forearm.y < 0) forearm.y *= .35;
        const lifted = forearm.lerp(new Vector3(0, 1, 0), .34).normalize();
        // The fingers lean toward the wall only as far as the space in front of the wrist allows.
        // On the wall they lie flat, so the wrist bends back by the forearm's own slope.
        const room = Math.max(0, wall - wrist.z - handSize.palmFace / 100) / (handSize.fingertip / 100);
        if (lifted.z > room) lifted.setZ(0).setLength(Math.sqrt(1 - Math.min(1, room) ** 2)).setZ(Math.min(1, room));
        // The resting hand lies on the hip with its palm inward, then turns to the wall.
        orient(hand, new Vector3(0, -.6, .8), lateral);
        restingOnHip = hand.quaternion.clone();
        turnToWall = travel;
        palmDirection = lifted;
        palmTop.set(0, 0, -1);
      } else if (wall !== undefined) {
        const againstWall = new Vector3(fore.x, fore.y, 0);
        if (againstWall.lengthSq() < .01) againstWall.set(0, 1, 0);
        palmDirection.lerp(againstWall.normalize(), wallWeight);
        palmTop.set(0, -Math.sin(Math.PI * wallWeight), Math.cos(Math.PI * wallWeight));
      } else if (exercise === 6) {
        // An overhand grip on the stick, with the knuckles following the forearm.
        palmTop.set(0, fore.z, -fore.y);
      } else if (exercise === 9 || exercise === 21) {
        // Mirrored medial palms keep both thumb edges facing away from the mat.
        palmTop.crossVectors(up, fore).multiplyScalar(i === 0 ? -1 : 1);
      } else if ((pose.prop === 'rail' || pose.prop === 'frontRail') && pose.contacts.includes(pose.halves[i].arm[2])) {
        // Lay the palm over the top of the rail, in line with the forearm so the wrist stays straight.
        palmDirection = new Vector3(fore.x, 0, fore.z).normalize();
        palmTop = up;
      } else if (pose.prop === 'chair') {
        palmDirection = upper;
        palmTop = up;
      } else if (pose.floor) {
        palmTop = up;
        if (supine || prone) palmDirection.y = 0;
        else {
          // In quadruped the wrist extends with fingers pointing toward the head.
          // Keeping this anatomical axis also avoids a wrist flip during a reach.
          palmDirection.set(0, 0, 1);
        }
      } else {
        // A hanging hand turns its palm toward the thigh.
        palmTop.copy(lateral);
      }
      if (exercise === 11) {
        // The hand going to the head turns its palm toward it.
        const raised = Math.min(1, Math.max(0, (wrist.y - .05) / .3));
        palmTop = up.clone().lerp(lateral.clone().multiplyScalar(i === 0 ? -1 : 1), raised).normalize();
      }
      orient(hand, palmDirection, palmTop);
      if (restingOnHip) hand.quaternion.slerpQuaternions(restingOnHip, hand.quaternion.clone(), turnToWall);
      hand.position.copy(wrist).sub(new Vector3(0, .018, 0).applyQuaternion(hand.quaternion));
      if (wall !== undefined) {
        const wallOffset = wall - bounds(hand, 'z')[1];
        hand.position.z += wallOffset > 0 ? wallOffset * wallWeight : wallOffset;
      }
      if (pose.floor || hand.position.y < .11) hand.position.y += Math.max(0, -bounds(hand, 'y')[0]);
      if (pose.floor && !supine && !prone && wrist.y < .04) {
        const support = Math.min(1, (.04 - wrist.y) / .02);
        hand.position.y -= support * bounds(hand, 'y')[0];
      }

      drawArm(i, shoulder, elbow, wrist, tail, chestCenter, exercise, wall);

      const toeDirection = world(foot).sub(ankle);
      let shoeUp = up;
      if (pose.floor && !supine) {
        // Kneeling and face down, the top of the foot and the toes rest on the mat.
        // A lifted foot relaxes toward a right angle with the shin.
        const lifted = Math.min(1, Math.max(0, (ankle.y - .09) / .15));
        const bend = (47 + 23 * lifted) * Math.PI / 180;
        const front = new Vector3(0, lower.z, -lower.y).normalize();
        toeDirection.copy(lower).multiplyScalar(Math.cos(bend)).addScaledVector(front, Math.sin(bend));
        shoeUp = front.multiplyScalar(Math.cos(bend)).addScaledVector(lower, -Math.sin(bend));
      } else if (exercise === 18 || exercise === 19) {
        // Subtract the neutral ankle-to-toe pitch before orienting the sole.
        const neutralPitch = Math.atan(.2);
        const heading = Math.atan2(toeDirection.x, toeDirection.z);
        const pitch = Math.atan2(toeDirection.y, Math.hypot(toeDirection.x, toeDirection.z)) + neutralPitch;
        toeDirection.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch));
      } else {
        toeDirection.y = 0;
        if (exercise === 13) {
          // The planted foot rolls onto its edge as far as the shin leans.
          const lean = Math.atan2(knee.x - ankle.x, knee.y - ankle.y);
          const roll = Math.max(-.62, Math.min(.62, lean));
          shoeUp = new Vector3(Math.sin(roll), Math.cos(roll), 0);
        }
        const swinging = exercise === 15 || exercise === 16 ? Math.min(1, Math.max(0, (ankle.y - .06) / .05)) : 0;
        if (swinging > 0) {
          // A swinging foot follows the shin, pointed a little. Behind the body the
          // ankle flexes up to 15 degrees so the toes clear the floor.
          const behind = Math.max(0, Math.min(20 * Math.PI / 180, Math.atan2(-lower.z, -lower.y)));
          const point = 5 * Math.PI / 180 - behind;
          const free = toeDirection.clone().normalize();
          free.addScaledVector(lower, -free.dot(lower)).normalize()
            .multiplyScalar(Math.cos(point)).addScaledVector(lower, Math.sin(point));
          toeDirection.normalize().lerp(free, swinging);
          shoeUp = up.clone().lerp(lower.clone().negate(), swinging).normalize();
        }
      }
      if (exercise === 19) bendToes(i, Math.max(0, -Math.asin(toeDirection.y / toeDirection.length())));
      orient(shoe, toeDirection, shoeUp);
      const ankleHeight = pose.floor && !supine ? .069 : .060;
      shoe.position.copy(ankle).sub(new Vector3(0, ankleHeight, 0).applyQuaternion(shoe.quaternion));
      if (shoe.position.y < .15) {
        const bottom = bounds(shoe, 'y')[0];
        if (bottom < 0 || exercise === 19 || supine) shoe.position.y -= bottom;
      }
    });
  }

  // Draws the arm and sleeve once the hand is in place: the radius rolls over the ulna as the
  // forearm turns, so the wrist keeps the hand's orientation while the elbow end stays still.
  function drawArm(i: number, shoulder: Vector3, elbow: Vector3, wrist: Vector3, tail: Vector3, chest: Vector3,
    exercise: number, wall?: number) {
    const { arm, sleeve, hand } = sides[i];
    const supported = exercise === 8;
    const profile = supported ? supportedForearm : forearm;
    const lower = limbSections(profile, elbow, wrist);
    const fore = wrist.clone().sub(elbow).normalize();
    const broad = new Vector3(0, 0, 1).applyQuaternion(hand.quaternion);
    broad.addScaledVector(fore, -broad.dot(fore));
    if (!supported && broad.lengthSq() > .04) {
      const side = broad.normalize();
      const top = side.clone().cross(fore);
      lower.forEach((section, k) => {
        if (profile[k][0] < wristStart) return;
        const size = (section.width + section.depth) / 2;
        Object.assign(section, { side, top, width: size * wristShape[0], depth: size * wristShape[1] });
      });
    }

    // Overhead, the inner end of the sleeve leans in toward the ribs, as the fold of the armpit does.
    const raised = Math.min(1, Math.max(0, (elbow.clone().sub(shoulder).angleTo(tail) - 1.6) / 1.1));
    const lean = raised * raised * (3 - 2 * raised);
    const inward = chest.clone().sub(shoulder);
    inward.addScaledVector(tail, -inward.dot(tail)).normalize();
    const upperSections = (sections: Profile) => {
      const rings = limbSections(sections, shoulder, elbow);
      if (lean > 0) rings.forEach(({ center }, k) => {
        const inner = Math.max(0, .06 - sections[k][0]) / .18;
        center.addScaledVector(inward, .040 * lean * inner).addScaledVector(tail, .035 * lean * inner);
      });
      return rings;
    };
    writeSections(arm.geometry, jointedLimb(upperSections(upperArm), lower, elbow, supported ? .036 : .028, .029), 0, wall);
    writeSections(sleeve.geometry, upperSections(sleeveProfile(-.12)), 0, wall);
  }

  // Generic hand placement from a HandMode hint (see rig.ts). `right` is the anatomical side,
  // `outward` points from the shoulder midpoint to this shoulder, `front` is the face direction.
  function placeHand(i: number, mode: HandMode, elbow: Vector3, wrist: Vector3, right: boolean, outward: Vector3,
    front: Vector3, crown: Vector3, held?: HeldProp, aim?: HandAim) {
    const { hand } = sides[i];
    const fore = wrist.clone().sub(elbow).normalize();
    const across = (v: Vector3) => v.clone().addScaledVector(fore, -v.dot(fore));
    let lengthwise = fore.clone();
    let back: Vector3;
    if (mode === 'floor') {
      // Fingers follow the forearm across the floor, turning forward as the forearm stands upright.
      const flat = new Vector3(fore.x, 0, fore.z);
      const ahead = new Vector3(front.x + crown.x, 0, front.z + crown.z);
      if (ahead.lengthSq() < 1e-4) ahead.set(0, 0, 1);
      lengthwise = flat.clone().addScaledVector(ahead.normalize(), Math.max(0, 1 - flat.length() / .6));
      if (lengthwise.lengthSq() < 1e-6) lengthwise.set(0, 0, 1);
      back = up.clone();
    } else if (mode === 'open') {
      // The hanging hand carried up by abduction: palm down with the arm out to the side,
      // and down as well for an arm reaching forward.
      back = fore.clone().cross(front).multiplyScalar(right ? 1 : -1);
      back.addScaledVector(across(crown), Math.max(0, 1 - back.length() / .5));
    } else if (mode === 'wrap' && held) {
      // The palm faces the held prop's centre, or the body when the prop lies along the forearm.
      const toward = world(held.center).sub(wrist);
      const radial = across(toward);
      const weight = Math.min(1, Math.max(0, (radial.length() / Math.max(1e-6, toward.length()) - .2) / .3));
      const palm = across(front.clone().negate()).normalize().multiplyScalar(1 - weight)
        .addScaledVector(radial.normalize(), weight);
      back = palm.negate();
    } else {
      // 'hang', and 'wrap' with nothing held: the palm faces the midline.
      back = outward.clone();
    }
    if (across(back).lengthSq() < 1e-6) back = across(crown).lengthSq() > 1e-6 ? crown.clone() : front.clone();
    if (aim) {
      // An explicit aim (HandAim in rig.ts) replaces the mode's orientation.
      lengthwise = world(aim.fingers).normalize();
      back = world(aim.palm).normalize().negate();
    }
    orient(hand, lengthwise, back);
    hand.position.copy(wrist).sub(new Vector3(0, .018, 0).applyQuaternion(hand.quaternion));
    const lowest = bounds(hand, 'y')[0];
    if (lowest < 0 || (mode === 'floor' && lowest < .03)) hand.position.y -= lowest;
  }

  // Generic shoe placement from a FootMode hint, reusing the catalogue's kneeling,
  // swinging and heel-raise formulas.
  function placeFoot(i: number, mode: FootMode, knee: Vector3, ankle: Vector3, foot: Vector3, front: Vector3, crown: Vector3, aim?: Vec, sole?: Vec) {
    const { shoe } = sides[i];
    const lower = ankle.clone().sub(knee).normalize();
    const toe = foot.clone().sub(ankle);
    let shoeUp = up.clone();
    let ankleHeight = .060;
    let toeBend = 0;
    if (mode === 'kneel') {
      // As in the catalogue: top of the foot and toes on the mat, relaxing toward a right angle when lifted.
      const ahead = new Vector3(front.x + crown.x, 0, front.z + crown.z);
      // An explicit aim (footAims in rig.ts) gives the direction the knees point, for a trunk leaning far back.
      if (aim) ahead.set(aim[0], 0, aim[2]);
      if (ahead.lengthSq() < 1e-4) ahead.set(0, 0, 1);
      ahead.normalize();
      // Read the dot product before `ahead` is scaled in place.
      const along = lower.dot(ahead);
      const instep = ahead.multiplyScalar(-lower.y).addScaledVector(up, along).normalize();
      const lifted = Math.min(1, Math.max(0, (ankle.y - .09) / .15));
      const bend = (47 + 23 * lifted) * Math.PI / 180;
      toe.copy(lower).multiplyScalar(Math.cos(bend)).addScaledVector(instep, Math.sin(bend));
      shoeUp = instep.multiplyScalar(Math.cos(bend)).addScaledVector(lower, -Math.sin(bend));
      ankleHeight = .069;
    } else if (mode === 'free') {
      // A relaxed foot off the floor sits at right angles to the shin, pointed 15 degrees.
      const point = 15 * Math.PI / 180;
      const free = toe.clone().addScaledVector(lower, -toe.dot(lower));
      if (free.lengthSq() < 1e-6) free.copy(front).addScaledVector(lower, -front.dot(lower));
      toe.copy(free.normalize()).multiplyScalar(Math.cos(point)).addScaledVector(lower, Math.sin(point));
      // An explicit aim (footAims in rig.ts) sets the ankle-to-toe direction instead.
      if (aim) toe.copy(world(aim).normalize());
      shoeUp = lower.clone().negate();
      // An explicit sole direction (soleAims in rig.ts) replaces the shin's.
      if (sole) shoeUp = world(sole).normalize().negate();
    } else if (mode === 'toes') {
      // As in the heel raise: subtract the neutral ankle-to-toe pitch, then bend at the ball of the foot.
      const heading = Math.atan2(toe.x, toe.z);
      const pitch = Math.atan2(toe.y, Math.hypot(toe.x, toe.z)) + Math.atan(.2);
      toe.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch));
      toeBend = Math.max(0, -Math.asin(toe.y));
    } else {
      toe.y = 0;
      if (toe.lengthSq() < 1e-8) toe.set(front.x, 0, front.z);
    }
    if (toeBend || toeBends[i]) bendToes(i, toeBend);
    orient(shoe, toe, shoeUp);
    shoe.position.copy(ankle).sub(new Vector3(0, ankleHeight, 0).applyQuaternion(shoe.quaternion));
    const bottom = bounds(shoe, 'y')[0];
    if (bottom < 0 || mode === 'toes') shoe.position.y -= bottom;
  }

  const toeBends = [0, 0];
  // Keeps the forefoot flat while the rest of the shoe rises about the ball of the foot.
  function bendToes(side: number, angle: number) {
    toeBends[side] = angle;
    const { sole, soleSections, upper, upperSections } = sides[side];
    const hinge = ballOfFoot / 100;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const turn = (x: number, y: number) => new Vector3(x * cos - y * sin, x * sin + y * cos, 0);
    for (const [mesh, sections] of [[sole, soleSections], [upper, upperSections]] as const) {
      writeSections(mesh.geometry, sections.map((section) => {
        const { center, top } = section;
        if (center.x <= hinge) return section;
        return { ...section, center: turn(center.x - hinge, center.y).add(new Vector3(hinge, 0, 0)), top: turn(top.x, top.y) };
      }));
    }
  }

  function soleContacts() {
    return sides.map(({ sole }) => {
      sole.updateWorldMatrix(true, false);
      const vertices = sole.geometry.getAttribute('position');
      const point = new Vector3();
      let lowest = Infinity;
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i).applyMatrix4(sole.matrixWorld);
        lowest = Math.min(lowest, point.y);
      }
      const center = new Vector3();
      let count = 0;
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i).applyMatrix4(sole.matrixWorld);
        if (point.y <= lowest + .0005) {
          center.add(point);
          count++;
        }
      }
      return center.divideScalar(count);
    });
  }
  return { root, apply, applyCatalogue, soleContacts };

}

const up = new Vector3(0, 1, 0);
const stickGrip = { knuckles: 1.35, fingers: 1.5, thumbIn: .7 };

function world(vector: Vec) {
  return new Vector3(...vector).multiplyScalar(.01);
}

function orient(part: Group, lengthwise: Vector3, above: Vector3) {
  const x = lengthwise.clone().normalize();
  const z = x.clone().cross(above);
  if (z.lengthSq() < .0025) z.crossVectors(x, Math.abs(x.z) > .8 ? up : new Vector3(0, 0, 1));
  z.normalize();
  const y = z.clone().cross(x);
  part.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

function bounds(part: Group, axis: 'y' | 'z') {
  let low = Infinity;
  let high = -Infinity;
  const point = new Vector3();
  part.updateWorldMatrix(true, true);
  part.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const positions = object.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      const value = point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld)[axis];
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  });
  return [low, high];
}

export const foreheadRest = { startZ: .425, length: .085, height: .038, width: .22 };

function browHeight(head: Group) {
  head.updateWorldMatrix(true, true);
  let lowest = Infinity;
  const vertices = [new Vector3(), new Vector3(), new Vector3()];
  head.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { index, attributes } = part.geometry;
    for (let i = 0; i < index.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        vertices[j].fromBufferAttribute(attributes.position, index.getX(i + j)).applyMatrix4(part.matrixWorld);
      }
      for (let j = 0; j < 3; j++) {
        const a = vertices[j], b = vertices[(j + 1) % 3];
        if (a.z < foreheadRest.startZ) continue;
        lowest = Math.min(lowest, a.y);
        if (b.z < foreheadRest.startZ) {
          const fraction = (foreheadRest.startZ - a.z) / (b.z - a.z);
          lowest = Math.min(lowest, a.y + fraction * (b.y - a.y));
        }
      }
    }
  });
  return lowest;
}
