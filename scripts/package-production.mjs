import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const publicFiles = ['assets','previews','index.html','_headers','manifest.webmanifest','icon-192.png','icon-512.png','third-party-notices.txt','sw.js','release.json'];
execFileSync('tar',['-czf','mobility-production.tgz','-C','dist',...publicFiles],{stdio:'inherit'});
const sha = createHash('sha256').update(readFileSync('mobility-production.tgz')).digest('hex');
writeFileSync('mobility-production.tgz.sha256',`${sha}  mobility-production.tgz\n`);
