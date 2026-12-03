import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const { id } = JSON.parse(await readFile(new URL('../release.json', import.meta.url), 'utf8'));
if (!/^\d{8}\.[1-9]\d*$/.test(id)) throw new Error('Invalid Mobility release ID');
const files = ['index.html','manifest.webmanifest','icon-192.png','icon-512.png',
  ...readdirSync(new URL('assets/',dist)).sort().map(name => 'assets/' + name)];
const hash = createHash('sha256');
for (const name of files) hash.update(name).update(readFileSync(new URL(name,dist)));
const inputs = { cacheName: `mobility-shell-${id}-${hash.digest('hex').slice(0,12)}`, files: files.map(name => '/' + name) };
const template = await readFile(new URL('./sw.template.js',import.meta.url),'utf8');
writeFileSync(new URL('sw.js',dist),template.replace('/* BUILD_INPUTS */ null',JSON.stringify(inputs)));
writeFileSync(new URL('release.json',dist),JSON.stringify({ id, cache: inputs.cacheName })+'\n');
console.log(`Offline shell ${inputs.cacheName}: ${files.length} files`);
