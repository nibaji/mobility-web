import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { Color, Matrix3, Mesh, OrthographicCamera, Vector3 } from 'three';
import { exercises } from '../src/catalogue.ts';
import { createBridgeScene } from '../src/bridge/three-scene.ts';
import { cameraPresets } from '../src/bridge/three-view.ts';
import { createCatalogueScene } from '../src/exercises/three-scene.ts';
import { presetsFor } from '../src/exercises/camera-presets.ts';
import { disposeScene } from '../src/three/viewport.ts';
import { moves } from '../src/routine-moves/registry.ts';
import { createRoutineScene } from '../src/routine-moves/three-scene.ts';

const width = 320;
const height = 180;
const depth = new Float32Array(width * height);
const pixels = Buffer.alloc(width * height * 3);
const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 12);
const light = new Vector3(-.35, 1, .69).normalize();
const color = new Color();
const normal = new Vector3();
const projected = new Vector3();
const normalMatrix = new Matrix3();

function fill(a, b, c, base, unlit) {
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (area >= -.0001) return;
  const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
  const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
  const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)));
  const bottom = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const u = ((b.x - x) * (c.y - y) - (b.y - y) * (c.x - x)) / area;
      const v = ((c.x - x) * (a.y - y) - (c.y - y) * (a.x - x)) / area;
      const w = 1 - u - v;
      if (Math.min(u, v, w) < 0) continue;
      const i = y * width + x;
      const z = u * a.z + v * b.z + w * c.z;
      if (z >= depth[i]) continue;
      depth[i] = z;
      const shade = unlit ? 1 : (u * a.shade + v * b.shade + w * c.shade);
      color.copy(base).multiplyScalar(shade).convertLinearToSRGB();
      pixels[i * 3] = Math.min(255, Math.round(color.r * 255));
      pixels[i * 3 + 1] = Math.min(255, Math.round(color.g * 255));
      pixels[i * 3 + 2] = Math.min(255, Math.round(color.b * 255));
    }
  }
}

function paint(mesh, floor) {
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const index = geometry.getIndex();
  normalMatrix.getNormalMatrix(mesh.matrixWorld);
  const vertices = Array.from({ length: positions.count }, (_, i) => {
    projected.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).project(camera);
    normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix);
    return { x: (1 + projected.x) * width / 2, y: (1 - projected.y) * height / 2, z: projected.z,
      shade: mesh === floor ? .95 : .46 + .15 * normal.y + .55 * Math.max(0, normal.dot(light)) };
  });
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const ranges = Array.isArray(mesh.material) ? geometry.groups :
    [{ start: 0, count: index?.count ?? positions.count, materialIndex: 0 }];
  const at = (i) => vertices[index ? index.getX(i) : i];
  for (const { start, count, materialIndex } of ranges) {
    const material = materials[materialIndex];
    for (let i = start; i < start + count; i += 3) {
      fill(at(i), at(i + 1), at(i + 2), material.color, material.isMeshBasicMaterial);
    }
  }
}

const crc = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value & 1) ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value >>> 0;
});

function chunk(tag, data) {
  const output = Buffer.alloc(data.length + 12);
  output.writeUInt32BE(data.length, 0);
  output.write(tag, 4);
  data.copy(output, 8);
  let sum = 0xffffffff;
  for (const byte of output.subarray(4, -4)) sum = crc[(sum ^ byte) & 255] ^ (sum >>> 8);
  output.writeUInt32BE((sum ^ 0xffffffff) >>> 0, output.length - 4);
  return output;
}

function png() {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const scanlines = Buffer.alloc((width * 3 + 1) * height);
  for (let row = 0; row < height; row++) {
    pixels.copy(scanlines, row * (width * 3 + 1) + 1, row * width * 3, (row + 1) * width * 3);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
}

function render(model, progress, preset) {
  const view = { ...preset, zoom: 1 };
  model.update({ progress, view });
  model.fit(camera, width / height, view);
  model.scene.updateMatrixWorld(true);
  model.floor.material.color.set('#dce8e2');
  pixels.fill(226);
  depth.fill(Infinity);
  model.scene.traverseVisible((object) => {
    if (object instanceof Mesh) paint(object, model.floor);
  });
  return png();
}

const review = process.argv.includes('--review');
mkdirSync('public/previews', { recursive: true });
if (review) mkdirSync('test-results/mesh-review', { recursive: true });
for (const exercise of exercises) {
  const bridge = exercise.kind === 'bridge';
  const model = bridge ? createBridgeScene() : createCatalogueScene(exercise.movement);
  const views = bridge ? cameraPresets : presetsFor(exercise.movement);
  const { steps, duration } = exercise.instruction;
  const featured = (bridge ? 2300 : steps[1].pose) / duration;
  writeFileSync(`public/previews/${exercise.number}.png`, render(model, featured, views[0]));
  if (review) {
    const frames = [[0, views[0]], [featured, views[0]], [featured, views[1]], [steps.at(-1).pose / duration, views[0]]];
    frames.forEach(([progress, view], i) => {
      writeFileSync(`test-results/mesh-review/${exercise.number}-${i + 1}.png`, render(model, progress, view));
    });
  }
  disposeScene(model.scene, model.light);
}
// Daily-routine moves: one still per registered move at its representative frame.
const routineMoves = Object.values(moves);
for (const move of routineMoves) {
  const model = createRoutineScene(move);
  const still = move.still ?? .25;
  writeFileSync(`public/previews/routine-${move.key}.png`, render(model, still, move.views[0]));
  if (review) {
    const frames = [[0, move.views[0]], [still, move.views[0]], [still, move.views[1] ?? move.views[0]], [.75, move.views[0]]];
    frames.forEach(([progress, view], i) => {
      writeFileSync(`test-results/mesh-review/routine-${move.key}-${i + 1}.png`, render(model, progress, view));
    });
  }
  disposeScene(model.scene, model.light);
}
console.log(`Generated ${exercises.length} catalogue previews and ${routineMoves.length} routine-move previews from the Three.js scene geometry.`);
