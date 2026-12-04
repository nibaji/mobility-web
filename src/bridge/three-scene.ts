import {
  AmbientLight, BoxGeometry, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight,
  Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  PlaneGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import type { RenderInstruction } from '../instruction/definition';
import { buildInstructor } from '../three/instructor.ts';
import { body, palette } from '../three/proportions.ts';
import { liftAt } from './movement.ts';
import type { Variant } from './movement.ts';
import { bridgeSpacePose } from './space-pose.ts';
import type { BridgeSpacePose } from './space-pose.ts';
import { fitBridgeCamera, matCenter } from './three-camera.ts';
import type { BridgeView, CameraAdjustment } from './three-view.ts';

const { minX, maxX, halfWidth, thickness } = body.mat;

function buildGuides(scene: Scene) {
  const group = new Group();
  scene.add(group);
  const contact = new MeshBasicMaterial({ color: 0xffdd87, depthTest: false });
  const alignment = new MeshBasicMaterial({ color: 0xf5d879, depthTest: false });
  const lineMaterial = new LineBasicMaterial({ color: 0xf5d879, depthTest: false, transparent: true, opacity: .8 });
  const dot = new SphereGeometry(.0105, 12, 8);
  const points = Array.from({ length: 9 }, () => {
    const mesh = new Mesh(dot, contact);
    group.add(mesh);
    mesh.renderOrder = 3;
    return mesh;
  });
  const lines = Array.from({ length: 3 }, () => {
    const geometry = new BufferGeometry().setFromPoints(Array.from({ length: 5 }, () => new Vector3()));
    const line = new Line(geometry, lineMaterial);
    group.add(line);
    line.renderOrder = 2;
    line.frustumCulled = false;
    return line;
  });
  const effort = new Mesh(new SphereGeometry(1, 24, 16), new MeshBasicMaterial({
    color: 0xffb74c, transparent: true, opacity: .26, depthWrite: false,
  }));
  effort.scale.set(.096, .102, .172);
  group.add(effort);

  function draw(pose: BridgeSpacePose, frame: RenderInstruction<BridgeView, Variant>) {
    const { overlay, angle } = frame;
    points.forEach((point) => {
      point.visible = overlay === 'contacts' || overlay === 'alignment';
      point.material = overlay === 'alignment' ? alignment : contact;
    });
    lines.forEach((line) => { line.visible = overlay === 'alignment'; });
    effort.visible = overlay === 'effort';
    if (effort.visible) effort.position.copy(pose.pelvis);
    if (overlay === 'contacts') {
      points[0].position.set(-.171, .006, 0);
      pose.sides.forEach(({ shoulder, wrist, ankle }, i) => {
        const start = 1 + i * 4;
        points[start].position.set(shoulder.x, .006, Math.sign(shoulder.z) * .126);
        points[start + 1].position.set(wrist.x + .039, .006, wrist.z);
        points[start + 2].position.set(ankle.x - .036, .006, ankle.z);
        points[start + 3].position.set(ankle.x + .109, .006, ankle.z);
      });
    }
    if (overlay === 'alignment') {
      points[0].visible = angle !== 'feet';
      points[0].position.copy(pose.waist);
      pose.sides.forEach(({ shoulder, hip, knee, ankle }, i) => {
        const joints = [shoulder, hip, knee, ankle];
        joints.forEach((joint, j) => points[1 + i * 4 + j].position.copy(joint));
        lines[i].geometry.setFromPoints([shoulder, hip, knee, ankle, ankle]);
      });
      lines[2].visible = angle !== 'feet';
      lines[2].geometry.setFromPoints([pose.shoulder, pose.waist, pose.pelvis, pose.pelvis, pose.pelvis]);
      // Draw vertical foot-tracking references only in the foot-end view.
      if (angle === 'feet') {
        pose.sides.forEach(({ knee, ankle }, i) => {
          const { x, z } = ankle;
          lines[i].geometry.setFromPoints([new Vector3(x, 0, z), new Vector3(x, knee.y + .065, z), knee, knee, knee]);
        });
      }
    }
  }

  return draw;
}

export function createBridgeScene() {
  const scene = new Scene();
  const floor = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ color: 0xc8d9d2, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -thickness;
  const mat = new Mesh(new BoxGeometry(maxX - minX, thickness, 2 * halfWidth),
    new MeshStandardMaterial({ color: palette.mat, roughness: .98 }));
  mat.position.set(matCenter.x, -thickness / 2, 0);
  mat.receiveShadow = true;
  floor.receiveShadow = true;
  scene.add(floor, mat);
  const edge = new MeshBasicMaterial({ color: palette.matEdge });
  for (const z of [-halfWidth + .022, halfWidth - .022]) {
    const stripe = new Mesh(new BoxGeometry(maxX - minX - .044, .0004, .0025), edge);
    stripe.position.set(matCenter.x, .0003, z);
    scene.add(stripe);
  }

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
  return { scene, light, instructor, drawGuides: buildGuides(scene), floor };
}

export function disposeBridgeScene(scene: Scene, light: DirectionalLight) {
  const resources = new Set<{ dispose(): void }>();
  scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Line)) return;
    resources.add(object.geometry);
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => resources.add(material));
  });
  resources.forEach((resource) => resource.dispose());
  light.shadow.dispose();
}

export function openBridgeScene(canvas: HTMLCanvasElement, onFailure: () => void) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!context || context.isContextLost()) throw new Error('WebGL 2 unavailable');

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, antialias: true });
  } catch (error) {
    context.getExtension('WEBGL_lose_context')?.loseContext();
    throw error;
  }

  const { scene, light, instructor, drawGuides, floor } = createBridgeScene();
  const background = new Color();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 12);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let alive = true;
  let failed = false;
  let width = 0;
  let height = 0;
  let frame: RenderInstruction<BridgeView, Variant> | undefined;
  let adjustment: CameraAdjustment;
  let pose: BridgeSpacePose;
  let pixelRatio = 0;
  let density: MediaQueryList;

  function fail() {
    if (!alive || failed) return;
    failed = true;
    onFailure();
  }

  function draw() {
    if (!alive || failed || !frame || !width || !height) return;
    try {
      fitBridgeCamera(camera, width / height, frame.angle, adjustment);
      renderer.render(scene, camera);
    } catch {
      fail();
    }
  }

  function updateTheme() {
    const color = getComputedStyle(canvas).getPropertyValue('--studio').trim();
    if (color) floor.material.color.copy(background.setStyle(color));
    draw();
  }

  function resize() {
    const size = canvas.getBoundingClientRect();
    const nextWidth = Math.round(size.width);
    const nextHeight = Math.round(size.height);
    const nextRatio = Math.min(2, window.devicePixelRatio || 1);
    if (nextWidth === width && nextHeight === height && nextRatio === pixelRatio) return;
    width = nextWidth;
    height = nextHeight;
    pixelRatio = nextRatio;
    renderer.setDrawingBufferSize(width, height, pixelRatio);
    draw();
  }

  function watchDensity() {
    density?.removeEventListener('change', watchDensity);
    density = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', watchDensity);
    resize();
  }

  renderer.debug.onShaderError = fail;
  const size = new ResizeObserver(resize);
  const theme = new MutationObserver(updateTheme);
  canvas.addEventListener('webglcontextlost', fail);
  size.observe(canvas);
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  updateTheme();
  watchDensity();

  return {
    render(next: RenderInstruction<BridgeView, Variant>, nextAdjustment: CameraAdjustment) {
      if (failed || !alive) return;
      const poseChanged = !frame || frame.variant !== next.variant || pose.lift !== liftAt(next.progress);
      if (!poseChanged && frame?.angle === next.angle && frame.overlay === next.overlay && adjustment === nextAdjustment) return;
      if (poseChanged) {
        pose = bridgeSpacePose(next.progress, next.variant);
        instructor.apply(pose);
        renderer.shadowMap.needsUpdate = true;
      }
      drawGuides(pose, next);
      frame = next;
      adjustment = nextAdjustment;
      draw();
    },
    dispose() {
      if (!alive) return;
      alive = false;
      size.disconnect();
      theme.disconnect();
      density.removeEventListener('change', watchDensity);
      canvas.removeEventListener('webglcontextlost', fail);
      disposeBridgeScene(scene, light);
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
