import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkReleaseMetadata, compareReleaseIds, nextReleaseId, validateReleaseId } from './release-version.mjs';
import { latestManagedDeployment } from './deploy-production.mjs';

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

test('deploy history rejects older and conflicting retries, and identifies deliberate no-op reruns', () => {
  const commit = 'a'.repeat(40);
  const active = {annotations:{'workers/message':`Mobility v20261203.12 ${commit}`},versions:[{percentage:100}]};
  assert.throws(() => latestManagedDeployment([{},active],'20261203.3',commit),/Stale release/);
  assert.throws(() => latestManagedDeployment([active],'20261203.12','b'.repeat(40)),/different commit/);
  assert.equal(latestManagedDeployment([active],'20261203.12',commit),active);
  assert.equal(latestManagedDeployment([active],'20261203.13',commit),undefined);
});
