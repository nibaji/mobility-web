# Mobility V1 exercise validation

All modules remain **provisional**. The source references live with each exercise in `src/exercises/content.ts` and `src/bridge/definition.ts`. Exact movement intent for the nine labelled conventional alternatives requires owner confirmation. Activity cues were adapted for gentle, beginner-paced instruction. The illustrated range, pace, dosage and geometry are application decisions that require specialist review.

| Chart | Instructional module | Availability | Specific validation still needed |
| --- | --- | --- | --- |
| 01 | Supported chin nod | Animated alternative | Confirm meaning of cervical decompressions and review small head rotation and head support. |
| 02 | Seated neck flexion and extension | Animated | Review comfortable ranges with a stationary trunk. |
| 03 | Seated neck turns | Animated | Review rotation axis and separation from shoulder rotation. |
| 04 | Forward shoulder rolls | Animated | Confirm the chart intends shoulder-girdle rolls and review excursion. |
| 05 | Backward shoulder rolls | Animated | Assess reverse path, shoulder excursion and neck position. |
| 06 | Stick-assisted shoulder outward rotation | Animated alternative | The chart says "Wand Rotation". A Wrightington, Wigan and Leigh NHS leaflet (page 9) describes assisted external rotation with the elbows kept at the sides; standing and alternating sides are application choices. The leaflet lists a January 2026 expiry date, so confirm it is still current and that this is the intended drill. |
| 07 | One-arm wall slide | Animated alternative | A Physitrack page describes a single-arm wall slide. The free hand on the hip is an application choice. Confirm its placement and the intended wall-slide pattern. |
| 08 | Forearm wall slide | Animated alternative | Confirm intended wall drill and forearm positioning. |
| 09 | Prone I, Y, T and W raises | Animated | Verify arm angles, thumbs-to-ceiling cue in all four shapes, lowering between shapes, supported forehead and small lift. |
| 10 | Modified scapular push-up | Animated | Review the illustrated blade excursion and fixed elbow posture in the rear view. |
| 11 | Hands-and-knees upper-back rotation | Animated | Review hand-to-temple path, axial upper-back/head turn and fixed support. |
| 12 | Cat and Camel | Animated | Review spinal and pelvic articulation, neck following and range. |
| 13 | Bent-knee fall-out | Animated alternative | Confirm the chart's floor hip sequence and review working-foot pivot. |
| 14 | Prone scorpion preparation | Animated alternative | Review the conservative sagittal knee bend and supported pelvis. |
| 15 | Supported forward and backward leg swing | Animated | Review weight shift, standing knee, hip swing and foot clearance. |
| 16 | Supported side-to-side leg swing | Animated | Faces the support with both hands. Review weight shift, hip abduction range and cross-body clearance. |
| 17 | Supported open-the-gate march | Animated alternative | Faces the support with both hands. Confirm intended lateral action and review hip rotation. |
| 18 | Seated ankle circles | Animated | Review foot path in both directions and verify seated support. |
| 19 | Supported heel and toe raises | Animated | Review the ball-of-foot and heel pivots, hip drift and both phases at a small scale. |
| 20 | Bird dog | Animated alternative | Confirm CNTL abbreviation and review opposite-limb contacts and alignment. |
| 21 | Prone W raise | Animated alternative | Confirm intended torso lift and shoulder rotation combination. |
| 22 | Glute Bridge | Animated reference | Review range, dosage and agreement with [the bridge evidence notes](GLUTE_BRIDGE_EVIDENCE.md). |

The knee and wrist comfort cue (10, 11, 12, 20) and the optional pillow under the hips (9, 14, 21) are application comfort options. The demonstrations do not show them and they need specialist review.

## Difficult movement decisions

Cat and Camel uses a chain of equal-length spine segments along a smooth bending curve. The hands and knees remain fixed, upper and lower limb lengths are constant, and the side view shows the rounding and arching directions. This is a simplified spine. A clinician or biomechanical reviewer should assess sequencing within the pelvis and spine.

The modified scapular push-up illustrates the shoulder-blade excursion with a stable hand and elbow setup. The scorpion preparation illustrates gentle sagittal knee flexion with the pelvis supported. The St George’s NHS reference demonstrates the prone knee bend. Its application as a scorpion preparation and the full cross-body movement require specialist review.

## Engineering evidence

The geometry suite samples fixed limb lengths, rigid feet, movement continuity and selected stable contacts across 1,001 time samples. Mesh-level tests sample the actual Three.js instructor vertices at 101 positions per migrated exercise for floor clearance, supported heads and wall contacts. Glute Bridge retains its separate mesh and bilateral contact regression tests.

For the standing drills, an estimated centre of mass must stay over the supporting foot while the other foot is off the floor, the side swing may not bend the knee sideways, and planted feet may not slide. The estimate uses approximate segment masses and does not model rail force. The audit regressions check that the nose moves toward the trunk and both planted soles support the heel and forefoot in the supported nod. In the face-down exercises with a folded towel (9, 14 and 21), they check that the brow reaches the towel while the nose clears the mat. They also check elbow extension in the scapular push-up, vertical travel in the forearm wall slide, the rotating hand’s path past the head on both sides, and free-shoe clearance during the standing drills. The orientation regression samples rendered hands and shoes at intervals of 0.002 of a cycle and across the loop. Its ten-degree per-sample limit detects abrupt visual changes and is an engineering threshold.

`src/exercises/range-of-motion.test.ts` pins the end range, weight shift, wrist alignment and pace of the drills. The limits are engineering choices based on common adult active ranges and need a clinician's review.

Body checks read the rendered meshes for thumb side, kneeling, face-down and swinging ankle ranges, resting toes, rail wrist alignment and the resting hand on the hip. They do not judge wrist extension on hands and knees, neck or lower-back shape, or the bridge's end height, which need a clinician.

The Chromium suite saves WebGL captures for all 22 routes and alternate views. It verifies navigation, guide and camera controls, reduced-motion behaviour, WebGL failure and retry, and offline access after installation. The browser performance report identifies its rendering backend. These engineering checks do not establish clinical suitability. Physical-device operation and the nine unresolved chart interpretations require separate review.

The geometry may flatten a rendered mesh against the floor or wall by at most 0.5 cm, standing in for soft tissue. Tests also keep hands out of the thighs and trunk and stop planted hands and the kneeling knee from sliding. They do not check the upper arm meeting the trunk near the shoulder or the chin meeting the top of the chest, where the simple meshes overlap by up to about 7 cm.

The daily-routine page (`/routine`) lists one person's own warm-up and stretch moves. The powerlifting page (`/powerlifting`) lists the squat, bench press and deadlift with their accessories; its instructions are equally unreviewed, and its videos were matched by title and still frames, not watched through. Its short instructions are not sourced or professionally reviewed, and only some written moves have a 3D demonstration. Only the six moves that reuse an existing lesson carry that lesson's sources and review status.

## Daily-routine 3D moves

Written routine moves get 3D from a registry in `src/routine-moves/`. Arm circles, standing forward fold and bent-knee windshield wipers are the first three. To add a move, write a pose function `(progress) => Pose` in the section file for its group (`standing-dynamic.ts`, `standing-stretches.ts` or `mat.ts`, plus any helper file in that folder) and append `{ key, duration, pose, views, still? }`. The key is the move's name lowercased, with each run of other characters replaced by a hyphen. The gallery then builds the lesson text from the written cues and loads the scene lazily. `pnpm previews` renders `public/previews/routine-<key>.png`. The header of `registry.ts` gives the steps.

Routine moves use scene ids of 100 or more, which select the instructor's hint-driven path in place of the per-exercise rules. Each frame names a hand mode for each side (`hang`, `floor`, `wrap` or `open`) and a foot mode (`flat`, `kneel`, `free` or `toes`). Where possible the modes reuse the catalogue's hanging-hand, kneeling-foot, swinging-foot and heel-raise formulas. `rig.ts` defines each mode. A pose may also hold a kettlebell or a plate (`held`). The scene draws it, and the camera framing includes it.

`src/routine-moves/moves.test.ts` runs the checks in `harness.ts` on every registered move:

- Hints on every frame.
- Limb lengths within 0.5 cm across 101 samples.
- Knees bending forward and no further than 155 degrees. Elbows no further than 150 degrees.
- No tracked point moving more than 2 cm in 0.001 of the loop.
- Loop closure within 1 cm.
- Rendered meshes above the floor, flattened by no more than 0.5 cm.
- Declared contacts touching the floor: `floor` hands within 0.5 cm. `flat` and `toes` feet within 1 cm. `kneel` feet within 1 cm while the ankle is low. A `flat` sole must bear weight from heel to forefoot.
- Hands out of the thighs and trunk.
- Thumbs on the radial side for the anatomical side the pose implies. With the elbow bent, the forearm may turn no more than 100 degrees from mid position.
- Hands and shoes turning no more than 10 degrees per 0.002 of the loop.

These are engineering checks. They do not test contact between the legs, the head against the arms, or a held prop against the body. The routine moves are not sourced or professionally reviewed.
