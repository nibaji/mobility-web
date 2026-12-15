import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { checkReleaseMetadata } from './release-version.mjs';

const dist = new URL('../dist/', import.meta.url);
const id = checkReleaseMetadata();
const commit = process.env.MOBILITY_COMMIT ?? (() => {
  try { return execFileSync('git',['rev-parse','HEAD'],{ cwd:new URL('../',import.meta.url),encoding:'utf8',stdio:['ignore','pipe','ignore'] }).trim(); }
  catch { return null; }
})();
if (commit !== null && !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid build commit SHA');
const files = ['index.html','theme.js','manifest.webmanifest','icon-192.png','icon-512.png',
  ...readdirSync(new URL('assets/',dist)).sort().map(name => 'assets/' + name),
  ...readdirSync(new URL('previews/',dist)).sort().map(name => 'previews/' + name)];
const hash = createHash('sha256');
for (const name of files) hash.update(name).update(readFileSync(new URL(name,dist)));
// Precache the app shell and the 3D scene entry points for all lesson routes and routine moves.
const manifest = JSON.parse(readFileSync(new URL('.vite/manifest.json', dist), 'utf8'));
const shellAssets = new Set();
const visited = new Set();
function addStaticAssets(key) {
  if (visited.has(key)) return;
  visited.add(key);
  const { file, css = [], assets = [], imports = [] } = manifest[key];
  [file, ...css, ...assets].forEach(name => shellAssets.add(name));
  imports.forEach(addStaticAssets);
}
Object.keys(manifest).filter(key => manifest[key].isEntry).forEach(addStaticAssets);
addStaticAssets('src/bridge/three-scene.ts');
addStaticAssets('src/exercises/three-scene.ts');
addStaticAssets('src/routine-moves/three-scene.ts');
const inputs = { cacheName: `mobility-shell-${id}-${hash.digest('hex').slice(0,12)}`, files: files.filter(name => !name.startsWith('assets/') || shellAssets.has(name)).map(name => '/' + name),
  lazyFiles: files.filter(name => name.startsWith('assets/') && !shellAssets.has(name)).map(name => '/' + name), };
const template = await readFile(new URL('./sw.template.js',import.meta.url),'utf8');
writeFileSync(new URL('sw.js',dist),template.replace('/* BUILD_INPUTS */ null',JSON.stringify(inputs)));
writeFileSync(new URL('release.json',dist),JSON.stringify({ id, commit, cache: inputs.cacheName })+'\n');
console.log(`Offline shell ${inputs.cacheName}: ${files.length} files`);
