import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkReleaseMetadata, compareReleaseIds, nextReleaseId, validateReleaseId } from './release-version.mjs';
import { latestManagedDeployment, parseUploadedVersionId, readVersionMetadata } from './deploy-production.mjs';

test('milestone selection crosses midnight in Kolkata and counts archived candidate tags', () => {
  const date = new Date('2026-12-03T18:30:00Z');
  assert.equal(nextReleaseId(['v20261203.9','candidate/20261204.2','v20261204.10'],date),'20261204.11');
  assert.throws(() => validateReleaseId('20260230.1'),/real date/);
  assert.equal(compareReleaseIds('20261006.11','20261006.9'),1);
});

test('release metadata is synchronized in the checked-out source', () => {
  const id = checkReleaseMetadata();
  assert.throws(() => checkReleaseMetadata(id === '20260601.1' ? '20260601.2' : '20260601.1'),/disagree/);
});

const commit = 'a'.repeat(40);
const olderCommit = 'c'.repeat(40);
const id = '20261203.11';
const uuid = '12345678-1234-4234-8234-1234567890ab';
const otherUuid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const message = `Mobility v${id} ${commit}`;
const currentMeta = { message, tag: `v${id}` };
const active = {
  created_on: '2026-12-03T10:00:00Z',
  versions: [{ version_id: uuid, percentage: 100 }],
};
const older = {
  created_on: '2026-12-03T12:00:00Z',
  versions: [{ version_id: otherUuid, percentage: 100 }],
};
const versions = new Map([
  [uuid, currentMeta],
  [otherUuid, { message: `Mobility v20261203.10 ${olderCommit}`, tag: 'v20261203.10' }],
]);

test('the first deployment is authoritative even when timestamps disagree', () => {
  assert.equal(latestManagedDeployment([active, older], id, commit, versions), active);
  assert.equal(latestManagedDeployment([older, active], id, commit, versions, uuid), undefined);
  assert.equal(latestManagedDeployment([active], id, commit, versions, otherUuid), undefined);
  const partial = { versions: [{ version_id: uuid, percentage: 99 }] };
  const split = { versions: [{ version_id: uuid, percentage: 95 }, { version_id: otherUuid, percentage: 5 }] };
  assert.equal(latestManagedDeployment([partial, active], id, commit, versions), undefined);
  assert.equal(latestManagedDeployment([split, active], id, commit, versions), undefined);
});

test('deployment history and split traffic reject stale or conflicting releases', () => {
  assert.throws(() => latestManagedDeployment([older, active], '20261203.10', olderCommit, versions), /Stale release/);
  assert.throws(() => latestManagedDeployment([active], id, 'b'.repeat(40), versions), /different commit/);
  const newer = { ...currentMeta, tag: 'v20261203.12' };
  const split = { versions: [{ version_id: uuid, percentage: 50 }, { version_id: otherUuid, percentage: 50 }] };
  assert.throws(() => latestManagedDeployment([split], id, commit, new Map([[otherUuid, newer]])), /Stale release/);
});

test('deployment annotations cannot substitute for independent matching version metadata', () => {
  const annotated = { ...active, annotations: { 'workers/message': message } };
  assert.equal(latestManagedDeployment([annotated], id, commit, versions, uuid), annotated);
  for (const meta of [undefined, { message, tag: '' }]) {
    assert.throws(() => latestManagedDeployment([annotated], id, commit, new Map([[uuid, meta]]), uuid), /independent release metadata/);
  }
  const conflict = { ...currentMeta, message: `Mobility v${id} ${olderCommit}` };
  assert.throws(() => latestManagedDeployment([annotated], id, commit, new Map([[uuid, conflict]]), uuid), /Conflicting/);
  const wrongTag = { ...currentMeta, tag: 'v20261203.10' };
  assert.throws(() => latestManagedDeployment([active], id, commit, new Map([[uuid, wrongTag]]), uuid), /Conflicting/);
});

test('version lookup and deploy output must identify the exact Worker UUID', () => {
  const body = { success: true, result: { id: uuid, annotations: {
    'workers/message': message, 'workers/tag': `v${id}`,
  } } };
  assert.deepEqual(readVersionMetadata(body, uuid), currentMeta);
  assert.throws(() => readVersionMetadata(body, otherUuid), /did not verify UUID/);
  assert.throws(() => readVersionMetadata({ ...body, success: false }, uuid), /did not verify UUID/);
  assert.equal(parseUploadedVersionId(`Deployed mobility\nCurrent Version ID: ${uuid.toUpperCase()}\r\n`), uuid);
  assert.throws(() => parseUploadedVersionId('Deployed mobility without version'), /Version ID/);
  assert.throws(() => parseUploadedVersionId(`Version ID: ${uuid}0`), /Version ID/);
  assert.throws(() => parseUploadedVersionId(`Version ID: ${uuid}\nCurrent Version ID: ${otherUuid}`), /unambiguous/);
});
