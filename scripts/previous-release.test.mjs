import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previousReleaseTag } from './previous-release.mjs';

const tags = ['v20261206.2', 'v20261214.10', 'v20261214.9', 'candidate/20261215.1', ''];

test('the upgrade baseline is the newest earlier published release', () => {
  assert.equal(previousReleaseTag(tags, []), 'v20261214.10');
  assert.equal(previousReleaseTag(tags, ['v20261214.10']), 'v20261214.9');
  assert.equal(previousReleaseTag(tags, [], ['v20261206.2', 'v20261214.9', 'v20261220.1']), 'v20261214.9');
  assert.throws(() => previousReleaseTag(['v20261214.9'], ['v20261214.9']), /No previous release/);
});
