// Picks the baseline for the upgrade test: the newest release that users can have
// received before the checked-out commit. Writes `tag` and `commit` step outputs.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compareReleaseIds, validateReleaseId } from './release-version.mjs';

const isReleaseTag = (tag) => {
  try { return tag.startsWith('v') && Boolean(validateReleaseId(tag.slice(1))); }
  catch { return false; }
};

// `merged` lists tags reachable from HEAD and `atHead` those on HEAD itself.
// `published` lists stable GitHub Release tags; a fork without any falls back to tags.
export function previousReleaseTag(merged, atHead, published = []) {
  const earlier = merged.filter(tag => isReleaseTag(tag) && !atHead.includes(tag));
  const released = published.length ? earlier.filter(tag => published.includes(tag)) : earlier;
  const newest = released.sort((a, b) => compareReleaseIds(a.slice(1), b.slice(1))).at(-1);
  if (!newest) throw new Error('No previous release tag is reachable from this commit. Fetch the full history and tags.');
  return newest;
}

async function publishedTags(repository, token) {
  const tags = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`, {
      signal: AbortSignal.timeout(10000), redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) throw new Error(`GitHub release lookup returned HTTP ${response.status}.`);
    const releases = await response.json();
    tags.push(...releases.filter(release => !release.draft && !release.prerelease).map(release => release.tag_name));
    if (releases.length < 100) return tags;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository, GITHUB_OUTPUT: output } = process.env;
  const published = token && repository ? await publishedTags(repository, token) : [];
  const tag = previousReleaseTag(git('tag', '--merged', 'HEAD').split('\n'), git('tag', '--points-at', 'HEAD').split('\n'), published);
  const commit = git('rev-parse', `refs/tags/${tag}^{commit}`);
  if (output) appendFileSync(output, `tag=${tag}\ncommit=${commit}\n`);
  console.log(`Upgrade baseline: ${tag} at ${commit}.`);
}
