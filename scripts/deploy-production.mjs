import { spawnSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

import { checkReleaseMetadata, compareReleaseIds } from './release-version.mjs';

const url = 'https://mobility.nibaji.xyz';
const repository = 'nibaji/mobility-web';
const worker = 'mobility';
const format = /^Mobility v(\d{8}\.[1-9]\d*) ([0-9a-f]{40})$/;
const tagFormat = /^v(\d{8}\.[1-9]\d*)$/;
const uuidPattern = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const uuidFormat = new RegExp(`^${uuidPattern}$`, 'i');
const versionUuidFormat = new RegExp(`^ *(?:Current )?Version ID: *(${uuidPattern}) *\\r?$`, 'gim');

function validateReleaseReference(releaseId, releaseCommit, id, commit, label) {
  const order = compareReleaseIds(releaseId, id);
  if (order > 0) throw new Error(`Stale release: Cloudflare already deployed v${releaseId}.`);
  if (order === 0 && releaseCommit !== undefined && releaseCommit !== commit) {
    throw new Error(`A ${label} used this release ID for a different commit.`);
  }
}

function deploymentAnnotation(deployment) {
  return deployment?.annotations?.['workers/message'] ?? '';
}

export function latestManagedDeployment(deployments, id, commit, versions, expectedVersionId) {
  // Cloudflare returns active first. History remains relevant to stale-release checks.
  const [active] = deployments;
  for (const deployment of deployments) {
    const direct = format.exec(deploymentAnnotation(deployment));
    if (direct) validateReleaseReference(direct[1], direct[2], id, commit, 'deployment');

    for (const { version_id: versionId } of deployment.versions ?? []) {
      const meta = versions.get(versionId);
      const message = format.exec(meta?.message ?? '');
      const tag = tagFormat.exec(meta?.tag ?? '');
      if (deployment.versions.length === 1 && direct && message && direct[0] !== message[0]) {
        throw new Error('Conflicting deployment and version metadata.');
      }
      if (message) validateReleaseReference(message[1], message[2], id, commit, 'version');
      if (tag) validateReleaseReference(tag[1], undefined, id, commit, 'version tag');
      if ((message && meta?.tag && meta.tag !== `v${message[1]}`) || (tag?.[1] === id && !message)) {
        throw new Error('Conflicting version message and tag.');
      }
    }
  }

  if (active?.versions?.length !== 1 || active.versions[0].percentage !== 100) return undefined;
  const activeVersionId = active.versions[0].version_id;
  if (!uuidFormat.test(activeVersionId ?? '') || (expectedVersionId && activeVersionId !== expectedVersionId)) return undefined;
  const meta = versions.get(activeVersionId);
  const intendedMessage = `Mobility v${id} ${commit}`;
  if (deploymentAnnotation(active) !== intendedMessage && meta?.message !== intendedMessage) return undefined;
  if (meta?.message !== intendedMessage || meta.tag !== `v${id}`) {
    throw new Error('Active Worker version lacks matching independent release metadata.');
  }
  return active;
}

export function parseUploadedVersionId(output) {
  const ids = new Set(Array.from(output.matchAll(versionUuidFormat), ([, id]) => id.toLowerCase()));
  if (ids.size !== 1) throw new Error('Wrangler deploy did not report one unambiguous uploaded Version ID.');
  return ids.values().next().value;
}

export function readVersionMetadata(body, expectedVersionId) {
  if (!body?.success || !uuidFormat.test(expectedVersionId) || body.result?.id !== expectedVersionId) {
    throw new Error(`Cloudflare version lookup did not verify UUID ${expectedVersionId}.`);
  }
  const annotations = body.result.annotations;
  return {
    message: typeof annotations?.['workers/message'] === 'string' ? annotations['workers/message'] : '',
    tag: typeof annotations?.['workers/tag'] === 'string' ? annotations['workers/tag'] : '',
  };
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
    const versionIds = new Set(list.flatMap(d => (d.versions ?? []).map(v => v.version_id)));
    const missing = [...versionIds].filter(versionId => !versionMessages.has(versionId));
    await Promise.all(missing.map(async (versionId) => {
      if (!uuidFormat.test(versionId ?? '')) throw new Error('Cloudflare deployment contains an invalid Worker version UUID.');
      const response = await fetch(`${versionsApi}/${versionId}`, {
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
        headers: { Authorization: `Bearer ${cfToken}` },
      });
      if (!response.ok) throw new Error(`Cloudflare version lookup failed for ${versionId} (HTTP ${response.status}).`);
      versionMessages.set(versionId, readVersionMetadata(await response.json(), versionId));
    }));
  }

  let currentDeployments = await deployments(true);
  await resolveVersionMessages(currentDeployments);
  let active = latestManagedDeployment(currentDeployments,id,commit,versionMessages);
  const [existing] = currentDeployments;
  const existingVersionId = existing?.versions?.length === 1 ? existing.versions[0].version_id : undefined;
  if (!active && existing && !format.test(deploymentAnnotation(existing)) &&
      !format.test(versionMessages.get(existingVersionId)?.message ?? '')) {
    // An adopted Worker or deliberate rollback may lack the pipeline annotation.
    const response = await fetch(`${url}/release.json?check=${Date.now()}`,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('Existing production has no readable release baseline. Inspect the Worker before migrating.');
    const live = await response.json();
    const order = compareReleaseIds(live.id,id);
    if (order > 0 || (order === 0 && live.commit !== commit)) throw new Error('Existing production is newer or has conflicting version metadata.');
  }
  let expectedVersionId = active?.versions[0].version_id;
  if (!active) {
    const run = spawnSync(wrangler,['deploy','--env','production','--strict','--tag',`v${id}`,'--message',`Mobility v${id} ${commit}`],{
      encoding:'utf8',env:{...process.env,GH_TOKEN:undefined},
    });
    if (run.stdout) process.stdout.write(run.stdout);
    if (run.stderr) process.stderr.write(run.stderr);
    if (run.error) throw run.error;
    if (run.status !== 0) throw new Error(`Wrangler deploy failed with exit code ${run.status ?? 'unknown'}.`);
    expectedVersionId = parseUploadedVersionId(`${run.stdout ?? ''}\n${run.stderr ?? ''}`);
  }

  let lastError;
  const maxAttempts = 24;
  for (let attempt=0;attempt<maxAttempts;attempt++) {
    try {
      currentDeployments = await deployments();
      await resolveVersionMessages(currentDeployments);
      active = latestManagedDeployment(currentDeployments,id,commit,versionMessages,expectedVersionId);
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
