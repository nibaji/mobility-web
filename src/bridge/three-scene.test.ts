import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Line, Mesh, WebGLRenderTarget } from 'three';
import { createBridgeScene } from './three-scene.ts';
import { disposeScene } from '../three/viewport.ts';

test('scene cleanup disposes each shared mesh resource once and releases the shadow map', () => {
  const { scene, light } = createBridgeScene();
  const resources = new Map();
  let uses = 0;
  scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Line)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    [object.geometry, ...materials].forEach((resource) => {
      uses++;
      if (resources.has(resource)) return;
      resources.set(resource, 0);
      resource.addEventListener('dispose', () => resources.set(resource, resources.get(resource) + 1));
    });
  });
  assert.ok(uses > resources.size, 'the instructor shares geometry and materials');
  const shadow = new WebGLRenderTarget(16, 16);
  light.shadow.map = shadow;
  let shadowDisposals = 0;
  shadow.addEventListener('dispose', () => { shadowDisposals++; });

  disposeScene(scene, light);
  assert.ok([...resources.values()].every((count) => count === 1));
  assert.equal(shadowDisposals, 1);
});
