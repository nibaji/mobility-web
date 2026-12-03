import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

import { checkReleaseMetadata, compareReleaseIds } from './release-version.mjs';

const url = 'https://mobility.nibaji.xyz';
const repository = 'nibaji/mobility-web';
const worker = 'mobility';
const format = /^Mobility v(\d{8}\.[1-9]\d*) ([0-9a-f]{40})$/;

export function latestManagedDeployment(deployments, id, commit) {
  for (const deployment of deployments) {
    const match = format.exec(deployment.annotations?.['workers/message'] ?? '');
    if (!match) continue;
    const [,previousId,previousCommit] = match;
    const order = compareReleaseIds(previousId,id);
    if (order > 0) throw new Error(`Stale release: Cloudflare already deployed v${previousId}.`);
    if (order === 0 && previousCommit !== commit) throw new Error('A deployment used this release ID for a different commit.');
  }
  const active = deployments[0];
  return active?.annotations?.['workers/message'] === `Mobility v${id} ${commit}` &&
    active.versions?.length === 1 && active.versions[0].percentage === 100 ? active : undefined;
}

async function deploy() {
  const { RELEASE_ID:id, RELEASE_COMMIT:commit, GH_TOKEN:ghToken, GITHUB_STEP_SUMMARY,
    CLOUDFLARE_API_TOKEN:cfToken,CLOUDFLARE_ACCOUNT_ID:account, WRANGLER_BIN:wrangler } = process.env;
  if (!ghToken || !cfToken || !/^[a-f0-9]{32}$/i.test(account ?? '') || !wrangler) throw new Error('Configure the production environment secrets and Wrangler.');
  if (!/^[a-f0-9]{40}$/.test(commit ?? '')) throw new Error('Invalid validated commit SHA.');
  checkReleaseMetadata(id);
  const metadata = JSON.parse(readFileSync('dist/release.json','utf8'));
  if (metadata.id !== id || metadata.commit !== commit) throw new Error('The verified artifact metadata disagrees with the release.');

  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  if (process.env.GITHUB_EVENT_NAME !== 'release' || process.env.GITHUB_REPOSITORY !== repository ||
      event.action !== 'published' || event.release?.draft !== false || event.release?.prerelease !== false ||
      !Number.isSafeInteger(event.release.id) || event.release.tag_name !== `v${id}` || !event.release.published_at) {
    throw new Error('Only a published stable release in the approved repository can deploy.');
  }

  async function github(path) {
    const response = await fetch(`https://api.github.com/repos/${repository}${path}`,{
      signal:AbortSignal.timeout(10000), redirect:'error', headers:{Authorization:`Bearer ${ghToken}`,Accept:'application/vnd.github+json'},
    });
    if (!response.ok) throw new Error(`GitHub release verification returned HTTP ${response.status}.`);
    return response.json();
  }

  const current = await github(`/releases/${event.release.id}`);
  if (current.draft || current.prerelease || !current.published_at || current.tag_name !== `v${id}`) {
    throw new Error('The release changed after publication.');
  }
  for (let page=1;;page++) {
    const releases = await github(`/releases?per_page=100&page=${page}`);
    if (!Array.isArray(releases)) throw new Error('Could not verify stable release ordering.');
    for (const release of releases) {
      if (!release.draft && !release.prerelease && release.published_at && /^v\d{8}\.[1-9]\d*$/.test(release.tag_name) &&
          compareReleaseIds(release.tag_name.slice(1),id) > 0) throw new Error(`Stale release: GitHub has published ${release.tag_name}.`);
    }
    if (releases.length < 100) break;
  }

  const api = `https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/${worker}/deployments`;
  async function deployments(bootstrap = false) {
    const response = await fetch(api,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{Authorization:`Bearer ${cfToken}`}});
    const body = await response.json();
    if (bootstrap && response.status === 404 && body.errors?.some(error => /(?:worker|script).*(?:not found|does not exist)/i.test(error.message))) return [];
    if (!response.ok || !body.success || !Array.isArray(body.result?.deployments)) throw new Error(`Cloudflare deployment lookup failed (HTTP ${response.status}).`);
    return body.result.deployments;
  }

  let currentDeployments = await deployments(true);
  let active = latestManagedDeployment(currentDeployments,id,commit);
  if (!active && currentDeployments.length && !format.test(currentDeployments[0].annotations?.['workers/message'] ?? '')) {
    // An adopted Worker or deliberate rollback may lack the pipeline annotation.
    const response = await fetch(`${url}/release.json?check=${Date.now()}`,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('Existing production has no readable release baseline. Inspect the Worker before migrating.');
    const live = await response.json();
    const order = compareReleaseIds(live.id,id);
    if (order > 0 || (order === 0 && live.commit !== commit)) throw new Error('Existing production is newer or has conflicting version metadata.');
  }
  if (!active) {
    execFileSync(wrangler,['deploy','--env','production','--strict','--tag',`v${id}`,'--message',`Mobility v${id} ${commit}`],{
      stdio:'inherit',env:{...process.env,GH_TOKEN:undefined},
    });
  }

  let lastError;
  for (let attempt=0;attempt<12;attempt++) {
    try {
      currentDeployments = await deployments();
      active = latestManagedDeployment(currentDeployments,id,commit);
      if (!active) throw new Error('Validated version is not yet the active Cloudflare deployment.');
      const options = {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)};
      const nonce = Date.now();
      const [home,version,manifest,workerScript] = await Promise.all(
        ['/', '/release.json','/manifest.webmanifest','/sw.js'].map(path => fetch(`${url}${path}?verify=${nonce}`,options)),
      );
      const live = version.ok ? await version.json() : {};
      if (live.id !== id || live.commit !== commit || !home.ok || !manifest.ok || !workerScript.ok ||
          !(await home.text()).includes('id="root"') || (await manifest.json()).short_name !== 'Mobility' ||
          !(await workerScript.text()).includes(metadata.cache)) throw new Error('Production smoke checks are not serving the verified build.');
      const summary = `Mobility v${id}\n- Commit: ${commit}\n- Cloudflare deployment: ${active.id}\n- Worker version: ${active.versions[0].version_id}\n- URL: ${url}\n`;
      console.log(summary);
      if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY,summary);
      return;
    } catch (error) { lastError = error; if (attempt < 11) await delay(5000); }
  }
  throw lastError;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await deploy();
