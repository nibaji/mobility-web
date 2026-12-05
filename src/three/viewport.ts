import { Color, Line, Mesh, OrthographicCamera, WebGLRenderer } from 'three';
import type { DirectionalLight, MeshStandardMaterial, Scene } from 'three';
import type { Overlay } from '../instruction/definition.ts';
import type { CameraView } from './view.ts';

export interface SceneFrame {
  progress: number;
  view: CameraView;
  guide?: Overlay;
}

interface ViewportScene {
  scene: Scene;
  light: DirectionalLight;
  floor: { material: MeshStandardMaterial };
  fit: (camera: OrthographicCamera, aspect: number, view: CameraView) => void;
  update: (frame: SceneFrame) => { poseChanged: boolean; guidesChanged: boolean };
}

export function disposeScene(scene: Scene, light: DirectionalLight) {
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

export function openViewport(canvas: HTMLCanvasElement, createScene: () => ViewportScene, onFailure: () => void) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!context || context.isContextLost()) throw new Error('WebGL 2 unavailable');

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, antialias: true });
  } catch (error) {
    context.getExtension('WEBGL_lose_context')?.loseContext();
    throw error;
  }

  let model: ViewportScene;
  try {
    model = createScene();
  } catch (error) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  const { scene, light, floor } = model;
  const background = new Color();
  scene.background = background;
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 48);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  let alive = true;
  let failed = false;
  let width = 0;
  let height = 0;
  let frame: SceneFrame | undefined;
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
      model.fit(camera, width / height, frame.view);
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
    render(next: SceneFrame) {
      if (failed || !alive) return;
      try {
        const { poseChanged, guidesChanged } = model.update(next);
        const needsDraw = !frame || frame.view !== next.view || poseChanged || guidesChanged;
        frame = next;
        if (poseChanged) renderer.shadowMap.needsUpdate = true;
        if (needsDraw) draw();
      } catch {
        fail();
      }
    },
    dispose() {
      if (!alive) return;
      alive = false;
      size.disconnect();
      theme.disconnect();
      density?.removeEventListener('change', watchDensity);
      canvas.removeEventListener('webglcontextlost', fail);
      disposeScene(scene, light);
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
