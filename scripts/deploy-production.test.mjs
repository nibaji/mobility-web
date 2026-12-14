// Runs the real deploy script in a child process against a mocked GitHub API,
// Cloudflare API, live site and Wrangler binary. Nothing leaves the machine.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { checkReleaseMetadata } from './release-version.mjs';

const script = fileURLToPath(new URL('./deploy-production.mjs', import.meta.url));
const id = checkReleaseMetadata();
const commit = 'a'.repeat(40);
const cache = 'mobility-shell-test-cache';
const previousVersion = '11111111-1111-4111-8111-111111111111';
const releaseVersion = '22222222-2222-4222-8222-222222222222';
const otherVersion = '33333333-3333-4333-8333-333333333333';
const previousMeta = { message: `Mobility v20200101.1 ${'c'.repeat(40)}`, tag: 'v20200101.1' };
const releaseMeta = { message: `Mobility v${id} ${commit}`, tag: `v${id}` };
const deployment = (name, versionId) => ({
  id: `deployment-${name}`,
  versions: [{ version_id: versionId, percentage: 100 }],
});

const fetchMock = `
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.env.MOCK_STATE;
const load = () => JSON.parse(readFileSync(file, 'utf8'));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
globalThis.fetch = async (input) => {
  const url = new URL(input);
  const state = load();
  if (url.hostname === 'api.github.com') {
    const release = { draft: false, prerelease: false, published_at: '2026-01-01T00:00:00Z', tag_name: 'v${id}' };
    return json(url.pathname.endsWith('/releases') ? [release] : release);
  }
  if (url.hostname === 'api.cloudflare.com') {
    const version = /\\/versions\\/([^/]+)$/.exec(url.pathname);
    if (version) {
      const meta = state.versions[version[1]];
      return json({ success: true, result: { id: version[1], annotations: { 'workers/message': meta.message, 'workers/tag': meta.tag } } });
    }
    return json({ success: true, result: { deployments: state.deployments } });
  }
  const serving = state.deployments[0].versions[0].version_id;
  const release = serving === '${releaseVersion}' && !state.smokeFails;
  if (url.pathname === '/release.json') {
    if (process.env.MOCK_TAKEOVER && state.deployments[0].versions[0].version_id !== process.env.MOCK_TAKEOVER) {
      state.versions[process.env.MOCK_TAKEOVER] = { message: '', tag: '' };
      state.deployments.unshift({ id: 'deployment-other', versions: [{ version_id: process.env.MOCK_TAKEOVER, percentage: 100 }] });
      writeFileSync(file, JSON.stringify(state));
    }
    return json(release ? { id: '${id}', commit: '${commit}' } : { id: '20200101.1', commit: '${'c'.repeat(40)}' });
  }
  if (url.pathname === '/manifest.webmanifest') return json({ short_name: 'Mobility' });
  return new Response(url.pathname === '/sw.js' ? '${cache}' : '<div id="root"></div>');
};
`;

const wranglerMock = `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require('node:fs');
const file = process.env.MOCK_STATE;
const state = JSON.parse(readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
if (args[0] === 'rollback') {
  state.rollbacks.push(args);
  const exit = state.rollbackFails ? 1 : 0;
  if (!exit && !state.rollbackIgnored) state.deployments.unshift({ id: 'deployment-rollback', versions: [{ version_id: args[1], percentage: 100 }] });
  writeFileSync(file, JSON.stringify(state));
  process.exit(exit);
}
state.wrangler.push(args);
state.versions['${releaseVersion}'] = ${JSON.stringify(releaseMeta)};
state.deployments.unshift(${JSON.stringify(deployment('release', releaseVersion))});
writeFileSync(file, JSON.stringify(state));
console.log('Current Version ID: ${releaseVersion}');
process.exit(state.wranglerExit ?? 0);
`;

function run(overrides = {}, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'mobility-deploy-'));
  try {
    const file = (name, contents) => {
      writeFileSync(join(dir, name), typeof contents === 'string' ? contents : JSON.stringify(contents));
      return join(dir, name);
    };
    mkdirSync(join(dir, 'dist'));
    file('dist/release.json', { id, commit, cache });
    const state = file('state.json', {
      deployments: [deployment('previous', previousVersion)],
      versions: { [previousVersion]: previousMeta },
      wrangler: [], rollbacks: [], ...overrides,
    });
    const event = file('event.json', { action: 'released', release: {
      id: 1, draft: false, prerelease: false, published_at: '2026-01-01T00:00:00Z', tag_name: `v${id}`,
    } });
    const wrangler = file('wrangler.cjs', wranglerMock);
    chmodSync(wrangler, 0o755);
    const mock = file('fetch.mjs', fetchMock);
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, script], {
      cwd: dir, encoding: 'utf8', timeout: 60000,
      env: {
        PATH: process.env.PATH, MOCK_STATE: state, RELEASE_ID: id, RELEASE_COMMIT: commit,
        GH_TOKEN: 'mock', CLOUDFLARE_API_TOKEN: 'mock', CLOUDFLARE_ACCOUNT_ID: '0'.repeat(32),
        WRANGLER_BIN: wrangler, GITHUB_EVENT_PATH: event, GITHUB_EVENT_NAME: 'release',
        GITHUB_REPOSITORY: 'nibaji/mobility-web', MOBILITY_VERIFY_DELAY_MS: '0', ...env,
      },
    });
    return { status: result.status, output: result.stdout + result.stderr, ...JSON.parse(readFileSync(state, 'utf8')) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const rolledBack = {
  deployments: [deployment('manual-rollback', previousVersion), deployment('release', releaseVersion), deployment('previous', previousVersion)],
  versions: { [previousVersion]: previousMeta, [releaseVersion]: releaseMeta },
};

test('a first publication deploys once and passes the smoke test', () => {
  const result = run();
  assert.equal(result.status, 0, result.output);
  assert.equal(result.wrangler.length, 1);
  assert.equal(result.rollbacks.length, 0);
});

test('re-running a release after a rollback does not redeploy it', () => {
  const result = run(rolledBack);
  assert.equal(result.wrangler.length, 0, result.output);
  assert.notEqual(result.status, 0);
  assert.match(result.output, /MOBILITY_REDEPLOY_RELEASE/);
});

test('an explicit override for this exact release redeploys it', () => {
  assert.equal(run(rolledBack, { MOBILITY_REDEPLOY_RELEASE: 'v20200101.1' }).wrangler.length, 0);
  const result = run(rolledBack, { MOBILITY_REDEPLOY_RELEASE: `v${id}` });
  assert.equal(result.status, 0, result.output);
  assert.equal(result.wrangler.length, 1);
});

test('re-running an active release only repeats the smoke test', () => {
  const result = run({ ...rolledBack, deployments: rolledBack.deployments.slice(1) });
  assert.equal(result.status, 0, result.output);
  assert.equal(result.wrangler.length, 0);
});

test('a failed smoke test restores the previous version and fails the job', () => {
  const result = run({ smokeFails: true });
  assert.notEqual(result.status, 0);
  assert.equal(result.rollbacks.length, 1, result.output);
  assert.deepEqual(result.rollbacks[0].slice(0, 5), ['rollback', previousVersion, '--env', 'production', '--yes']);
  assert.match(result.output, /Rolled production back to Worker version 11111111/);
});

test('a failed or ignored automatic rollback says how to roll back by hand', () => {
  for (const fault of [{ rollbackFails: true }, { rollbackIgnored: true }]) {
    const result = run({ smokeFails: true, ...fault });
    assert.notEqual(result.status, 0);
    assert.match(result.output, /AUTOMATIC ROLLBACK FAILED/);
    assert.match(result.output, new RegExp(`rollback ${previousVersion} --env production`));
  }
});

test('a failing retry of an already active release is left in place', () => {
  const result = run({ ...rolledBack, deployments: rolledBack.deployments.slice(1), smokeFails: true });
  assert.notEqual(result.status, 0);
  assert.equal(result.rollbacks.length, 0);
  assert.match(result.output, new RegExp(`rollback ${previousVersion} --env production`));
});

test('a version deployed by someone else during the smoke test is not overwritten', () => {
  const result = run({ smokeFails: true }, { MOCK_TAKEOVER: otherVersion });
  assert.notEqual(result.status, 0);
  assert.equal(result.rollbacks.length, 0, result.output);
});

test('a failed Wrangler deploy reports the rollback command', () => {
  const result = run({ wranglerExit: 1 });
  assert.notEqual(result.status, 0);
  assert.match(result.output, new RegExp(`rollback ${previousVersion} --env production`));
});
