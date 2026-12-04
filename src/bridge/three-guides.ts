import { Vector3 } from 'three';
import type { Scene } from 'three';
import { addGuides } from '../three/guides.ts';
import type { SceneFrame } from '../three/viewport.ts';
import type { BridgeSpacePose } from './space-pose.ts';

export function buildBridgeGuides(scene: Scene) {
  const { dots, lines, effort, dotsMaterial } = addGuides(scene, 9, 3, 5);
  effort.scale.set(.096, .102, .172);

  return (pose: BridgeSpacePose, { guide, view }: SceneFrame) => {
    const footEnd = Math.abs(view.yaw - 90) <= 25;
    dotsMaterial.color.setHex(guide === 'alignment' ? 0xf5d879 : 0xffdd87);
    dots.forEach((dot) => { dot.visible = guide === 'contacts' || guide === 'alignment'; });
    lines.forEach((line) => { line.visible = guide === 'alignment'; });
    effort.visible = guide === 'effort';
    if (effort.visible) effort.position.copy(pose.pelvis);
    if (guide === 'contacts') {
      dots[0].position.set(-.171, .006, 0);
      pose.sides.forEach(({ shoulder, wrist, ankle }, i) => {
        const start = 1 + i * 4;
        dots[start].position.set(shoulder.x, .006, Math.sign(shoulder.z) * .126);
        dots[start + 1].position.set(wrist.x + .039, .006, wrist.z);
        dots[start + 2].position.set(ankle.x - .036, .006, ankle.z);
        dots[start + 3].position.set(ankle.x + .109, .006, ankle.z);
      });
    }
    if (guide === 'alignment') {
      dots[0].visible = !footEnd;
      dots[0].position.copy(pose.waist);
      lines[2].visible = !footEnd;
      if (!footEnd) lines[2].geometry.setFromPoints([pose.shoulder, pose.waist, pose.pelvis, pose.pelvis, pose.pelvis]);
      pose.sides.forEach(({ shoulder, hip, knee, ankle }, i) => {
        [shoulder, hip, knee, ankle].forEach((joint, j) => dots[1 + i * 4 + j].position.copy(joint));
        const { x, z } = ankle;
        lines[i].geometry.setFromPoints(footEnd
          ? [new Vector3(x, 0, z), new Vector3(x, knee.y + .065, z), knee, knee, knee]
          : [shoulder, hip, knee, ankle, ankle]);
      });
    }
  };
}
