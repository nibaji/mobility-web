import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

// Everything in public/ ships, plus the files the build generates. Other dist output stays private.
const publicFiles = [...readdirSync('public').filter(name => !name.startsWith('.')),'assets','index.html','sw.js','release.json'];
execFileSync('tar',['-czf','mobility-production.tgz','-C','dist',...publicFiles],{stdio:'inherit'});
const sha = createHash('sha256').update(readFileSync('mobility-production.tgz')).digest('hex');
writeFileSync('mobility-production.tgz.sha256',`${sha}  mobility-production.tgz\n`);
