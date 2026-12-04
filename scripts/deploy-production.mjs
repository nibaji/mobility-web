import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

import { checkReleaseMetadata, compareReleaseIds } from './release-version.mjs';

const url = 'https://mobility.nibaji.xyz';
const repository = 'nibaji/mobility-web';
const worker = 'mobility';
const format = /^Mobility v(\d{8}\.[1-9]\d*) ([0-9a-f]{40})$/;

export function deploymentMessage(deployment, versionMessages = new Map()) {
  const direct = deployment?.annotations?.['workers/message'];
  if (direct) return direct;
  if (deployment?.versions?.length === 1) return versionMessages.get(deployment.versions[0].version_id) ?? '';
  return '';
}

function orderDeployments(deployments) {
  return deployments
    .map((deployment, index) => ({
      deployment,
      index,
      created: deployment?.created_on ? Date.parse(deployment.created_on) : Number.NaN,
    }))
    .sort((a, b) => {
      const aValid = Number.isFinite(a.created);
      const bValid = Number.isFinite(b.created);
      if (aValid && bValid && a.created !== b.created) return b.created - a.created;
      return a.index - b.index;
    })
    .map(({ deployment }) => deployment);
}

export function latestManagedDeployment(deployments, id, commit, versionMessages = new Map()) {
  const ordered = orderDeployments(deployments);
  for (const deployment of ordered) {
    const match = format.exec(deploymentMessage(deployment, versionMessages));
    if (!match) continue;
    const [,previousId,previousCommit] = match;
    const order = compareReleaseIds(previousId,id);
    if (order > 0) throw new Error(`Stale release: Cloudflare already deployed v${previousId}.`);
    if (order === 0 && previousCommit !== commit) throw new Error('A deployment used this release ID for a different commit.');
  }
  const active = ordered[0];
  return deploymentMessage(active, versionMessages) === `Mobility v${id} ${commit}` &&
    active?.versions?.length === 1 && active.versions[0].percentage === 100 ? active : undefined;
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
  const versionsApi = `https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/${worker}/versions`;
  const versionMessages = new Map();
  async function deployments(bootstrap = false) {
    const response = await fetch(api,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{Authorization:`Bearer ${cfToken}`}});
    const body = await response.json();
    if (bootstrap && response.status === 404 && body.errors?.some(error => /(?:worker|script).*(?:not found|does not exist)/i.test(error.message))) return [];
    if (!response.ok || !body.success || !Array.isArray(body.result?.deployments)) throw new Error(`Cloudflare deployment lookup failed (HTTP ${response.status}).`);
    return body.result.deployments;
  }

  async function resolveVersionMessages(list) {
    const missing = list
      .filter(d => !d?.annotations?.['workers/message'] && d?.versions?.length === 1 && d.versions[0].version_id)
      .map(d => d.versions[0].version_id)
      .filter((versionId, index, all) => all.indexOf(versionId) === index && !versionMessages.has(versionId))
      .slice(0, 10);
    await Promise.all(missing.map(async (versionId) => {
      const response = await fetch(`${versionsApi}/${versionId}`, {
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
        headers: { Authorization: `Bearer ${cfToken}` },
      });
      if (!response.ok) return;
      const body = await response.json();
      const message = body?.result?.annotations?.['workers/message'];
      versionMessages.set(versionId, typeof message === 'string' ? message : '');
    }));
  }

  let currentDeployments = await deployments(true);
  await resolveVersionMessages(currentDeployments);
  let active = latestManagedDeployment(currentDeployments,id,commit,versionMessages);
  const newestExisting = orderDeployments(currentDeployments)[0];
  if (!active && currentDeployments.length && !format.test(deploymentMessage(newestExisting, versionMessages))) {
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
  const maxAttempts = 24;
  for (let attempt=0;attempt<maxAttempts;attempt++) {
    try {
      currentDeployments = await deployments();
      await resolveVersionMessages(currentDeployments);
      active = latestManagedDeployment(currentDeployments,id,commit,versionMessages);
      if (!active) throw new Error('Validated version is not yet the active Cloudflare deployment.');
      const nonce = Date.now();
      const [home,version,manifest,workerScript] = await Promise.all(
        ['/', '/release.json','/manifest.webmanifest','/sw.js'].map(path =>
          fetch(`${url}${path}?verify=${nonce}`,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})),
      );
      const live = version.ok ? await version.json() : {};
      if (live.id !== id || live.commit !== commit || !home.ok || !manifest.ok || !workerScript.ok ||
          !(await home.text()).includes('id="root"') || (await manifest.json()).short_name !== 'Mobility' ||
          !(await workerScript.text()).includes(metadata.cache)) throw new Error('Production smoke checks are not serving the verified build.');
      const summary = `Mobility v${id}\n- Commit: ${commit}\n- Cloudflare deployment: ${active.id}\n- Worker version: ${active.versions[0].version_id}\n- URL: ${url}\n`;
      console.log(summary);
      if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY,summary);
      return;
    } catch (error) {
      lastError = error;
      console.log(`Verification attempt ${attempt + 1}/${maxAttempts} pending: ${error.message}`);
      if (attempt < maxAttempts - 1) await delay(5000);
    }
  }
  throw lastError;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await deploy();
