import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { checkReleaseMetadata, validateReleaseId } from './release-version.mjs';

const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
const release = event.release;
if (process.env.GITHUB_EVENT_NAME !== 'release' || event.action !== 'published' ||
    release?.draft !== false || release?.prerelease !== false || !release.published_at) {
  throw new Error('This workflow requires a published stable GitHub Release.');
}
const tag = release.tag_name;
if (typeof tag !== 'string' || !tag.startsWith('v')) throw new Error('The release tag must start with v.');
const id = validateReleaseId(tag.slice(1));
const ref = `refs/tags/${tag}`;
if (git('cat-file','-t',ref) !== 'tag') throw new Error('Production requires an annotated milestone tag.');
const commit = git('rev-parse',`${ref}^{commit}`);
if (git('rev-parse','HEAD') !== commit || process.env.GITHUB_SHA !== commit) {
  throw new Error('The release event, checked-out commit and milestone tag disagree.');
}
git('merge-base','--is-ancestor',commit,'origin/main');
checkReleaseMetadata(id);
appendFileSync(process.env.GITHUB_OUTPUT,`id=${id}\ncommit=${commit}\n`);
console.log(`Validated stable release ${tag} at ${commit}.`);
