# Mobility V1 exercise validation

All modules remain **provisional**. The source references live with each exercise in `src/exercises/content.ts` and `src/bridge/definition.ts`. Exact movement intent for the nine labelled conventional alternatives requires owner confirmation. Activity cues were adapted for gentle, beginner-paced instruction. The illustrated range, pace, dosage and geometry are application decisions that require specialist review.

| Chart | Instructional module | Availability | Specific validation still needed |
| --- | --- | --- | --- |
| 01 | Supported chin nod | Animated alternative | Confirm meaning of cervical decompressions and review small head rotation and head support. |
| 02 | Seated neck flexion and extension | Animated | Review comfortable ranges with a stationary trunk. |
| 03 | Seated neck turns | Animated | Review rotation axis and separation from shoulder rotation. |
| 04 | Forward shoulder rolls | Animated | Confirm the chart intends shoulder-girdle rolls and review excursion. |
| 05 | Backward shoulder rolls | Animated | Assess reverse path, shoulder excursion and neck position. |
| 06 | Stick-assisted shoulder raise | Animated alternative | Confirm the chosen bilateral standing variant. The Bridgewater NHS PDF no longer resolves, and no replacement showing this standing stick raise was verified, so that citation is removed. |
| 07 | One-arm wall slide | Animated alternative | Confirm free-hand placement and intended wall-slide pattern. |
| 08 | Forearm wall slide | Animated alternative | Confirm intended wall drill and forearm positioning. |
| 09 | Prone I, Y, T and W raises | Animated | Verify arm angles, thumb-up/palms-inward hand cues, supported forehead and small lift. |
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
| 20 | Opposite arm and leg reach | Animated alternative | Confirm CNTL abbreviation and review opposite-limb contacts and alignment. |
| 21 | Prone W raise | Animated alternative | Confirm intended torso lift and shoulder rotation combination. |
| 22 | Glute Bridge | Animated reference | Review range, dosage and agreement with [the bridge evidence notes](GLUTE_BRIDGE_EVIDENCE.md). |

## Difficult movement decisions

Cat and Camel uses a chain of equal-length spine segments along a smooth bending curve. The hands and knees remain fixed, upper and lower limb lengths are constant, and the side view shows the rounding and arching directions. This is a simplified spine. A clinician or biomechanical reviewer should assess sequencing within the pelvis and spine.

The modified scapular push-up illustrates the shoulder-blade excursion with a stable hand and elbow setup. The scorpion preparation illustrates gentle sagittal knee flexion with the pelvis supported. The St George’s NHS reference demonstrates the prone knee bend. Its application as a scorpion preparation and the full cross-body movement require specialist review.

## Engineering evidence

The geometry suite samples fixed limb lengths, rigid feet, movement continuity and selected stable contacts across 1,001 time samples. Mesh-level tests sample the actual Three.js instructor vertices at 101 positions per migrated exercise for floor clearance, supported heads and wall contacts. Glute Bridge retains its separate mesh and bilateral contact regression tests.

For the standing drills, an estimated centre of mass must stay over the supporting foot while the other foot is off the floor, the side swing may not bend the knee sideways, and planted feet may not slide. The estimate uses approximate segment masses and does not model rail force. The audit regressions check that the nose moves toward the trunk in the supported nod, the brow reaches the folded towel while the nose clears the mat, and both planted soles support the heel and forefoot in the nod. They also check elbow extension in the scapular push-up, vertical travel in the forearm wall slide, the rotating hand’s path past the head on both sides, and free-shoe clearance during the standing drills. The orientation regression samples rendered hands and shoes at intervals of 0.002 of a cycle and across the loop. Its ten-degree per-sample limit detects abrupt visual changes and is an engineering threshold.

Body checks read the rendered meshes for thumb side, kneeling, face-down and swinging ankle ranges, resting toes, rail wrist alignment and the resting hand on the hip. They do not judge wrist extension on hands and knees, neck or lower-back shape, or the bridge's end height, which need a clinician.

The Chromium suite saves WebGL captures for all 22 routes and alternate views. It verifies navigation, guide and camera controls, reduced-motion behaviour, WebGL failure and retry, and offline access after installation. The browser performance report identifies its rendering backend. These engineering checks do not establish clinical suitability. Physical-device operation and the nine unresolved chart interpretations require separate review.
