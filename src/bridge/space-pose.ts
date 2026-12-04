import { Vector3 } from 'three';
import { body } from '../three/proportions.ts';
import { liftAt } from './movement.ts';
import type { Variant } from './movement.ts';

const radians = Math.PI / 180;
const sideSigns = [-1, 1] as const;
const kneeOutward = .003;
const restBend = 2 * radians;
const restTrunkSpan = Math.hypot(body.chest + body.lowerTrunk * Math.cos(restBend), body.lowerTrunk * Math.sin(restBend));
const restAngle = Math.asin((body.restingPelvisHeight - body.shoulderHeight) / restTrunkSpan);

export function bridgeSpacePose(progress: number, variant: Variant) {
  const lift = liftAt(progress);
  const range = variant === 'partial' ? .48 : 1;
  const torsoAngle = restAngle + 24.5 * radians * range * lift;
  // Split the trunk into two fixed links. Extend the lumbar joint for the arch
  // example and rotate the rib cage up. The hip follows almost the same path.
  const spinalBend = restBend + (variant === 'arch' ? 25 : 3) * radians * lift;
  const chestAngle = torsoAngle + Math.atan2(body.lowerTrunk * Math.sin(spinalBend),
    body.chest + body.lowerTrunk * Math.cos(spinalBend));
  const lowerAngle = chestAngle - spinalBend;
  const shoulder = new Vector3(0, body.shoulderHeight, 0);
  const waist = shoulder.clone().add(new Vector3(Math.cos(chestAngle), Math.sin(chestAngle), 0).multiplyScalar(body.chest));
  const pelvis = waist.clone().add(new Vector3(Math.cos(lowerAngle), Math.sin(lowerAngle), 0).multiplyScalar(body.lowerTrunk));

  const sides = sideSigns.map((sign) => {
    const hip = pelvis.clone().setZ(body.hipHalfWidth * sign);
    const ankle = new Vector3(body.ankleX, body.ankleHeight, body.stanceHalfWidth * sign);
    const kneeZ = (body.stanceHalfWidth + kneeOutward - (variant === 'knee-drift' ? .071 * lift : 0)) * sign;

    // Intersect the two fixed-radius spheres at this lateral coordinate.
    // Use the upper solution in the sagittal plane.
    const dx = ankle.x - hip.x;
    const dy = ankle.y - hip.y;
    const span = Math.hypot(dx, dy);
    const thighProjectedSquared = body.thigh ** 2 - (kneeZ - hip.z) ** 2;
    const shinProjectedSquared = body.shin ** 2 - (kneeZ - ankle.z) ** 2;
    const along = (thighProjectedSquared - shinProjectedSquared + span ** 2) / (2 * span);
    const height = Math.sqrt(thighProjectedSquared - along ** 2);
    return {
      shoulder: new Vector3(.008, body.shoulderHeight, sign * body.shoulderHalfWidth),
      elbow: new Vector3(.255, .0328, sign * .244),
      wrist: new Vector3(.461, .026, sign * .268),
      hip,
      knee: new Vector3(hip.x + (along * dx - height * dy) / span,
        hip.y + (along * dy + height * dx) / span, kneeZ),
      ankle,
    };
  });

  return { shoulder, waist, pelvis, sides, lift, chestAngle, lowerAngle };
}

export type BridgeSpacePose = ReturnType<typeof bridgeSpacePose>;
