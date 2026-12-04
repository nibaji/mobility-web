import { BufferGeometry, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import type { Scene } from 'three';

export function addGuides(scene: Scene, dotCount: number, lineCount: number, pointsPerLine: number) {
  const group = new Group();
  scene.add(group);
  const dotsMaterial = new MeshBasicMaterial({ color: 0xffdd87, depthTest: false, depthWrite: false });
  const lineMaterial = new LineBasicMaterial({ color: 0xf5d879, depthTest: false, depthWrite: false, transparent: true, opacity: .8 });
  const dot = new SphereGeometry(.0105, 12, 8);
  const dots = Array.from({ length: dotCount }, () => {
    const mesh = new Mesh(dot, dotsMaterial);
    group.add(mesh);
    mesh.renderOrder = 3;
    return mesh;
  });
  const lines = Array.from({ length: lineCount }, () => {
    const geometry = new BufferGeometry().setFromPoints(Array.from({ length: pointsPerLine }, () => new Vector3()));
    const line = new Line(geometry, lineMaterial);
    group.add(line);
    line.renderOrder = 2;
    line.frustumCulled = false;
    return line;
  });
  const effort = new Mesh(new SphereGeometry(1, 24, 16), new MeshBasicMaterial({
    color: 0xffb74c, transparent: true, opacity: .26, depthWrite: false,
  }));
  group.add(effort);
  return { dots, lines, effort, dotsMaterial };
}
