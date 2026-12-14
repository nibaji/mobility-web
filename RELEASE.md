# Mobility milestones and production releases

Milestone tags preserve completed checkpoints. **Only publishing a stable GitHub Release triggers production deployment.** A draft, prerelease, branch push, merge, or milestone tag push does not deploy.

## Repository and verification

Use [nibaji/mobility-web](https://github.com/nibaji/mobility-web), with `main` as its default branch and `https://github.com/nibaji/mobility-web.git` as `origin`. CI uses Node 24.12.0 and pnpm 11.25.0, verifies a frozen lockfile, and runs on branch pushes, pull requests and milestone tag pushes. The CI browser driver runs the same responsive/exercise harness as the local review page and adds an offline/update test on loopback. Reports and failure screenshots are attached to Actions runs.

## Create a milestone

Commit changes directly to `main` after `pnpm check` and `pnpm test:browser` pass locally. No pull request is needed.

1. Write user-visible notes below the heading in [changelog/upcoming.md](changelog/upcoming.md). Commit the reviewed changes on `main` and start from a clean tree.
2. Install Playwright Chromium for the local browser check. For example, run `npm install --prefix "$PWD/test-results/browser" --no-save playwright@1.58.2` and `"$PWD/test-results/browser/node_modules/.bin/playwright" install chromium`. Export `MOBILITY_PLAYWRIGHT_MODULE="$PWD/test-results/browser/node_modules/playwright"`.
3. Run `pnpm milestone --dry-run` to preview the next ID. Run `pnpm milestone` to validate, commit, annotate and atomically push the branch and tag. Use `--prepare-only` to prepare locally when GitHub transport is unavailable. It uses local tags and changelog history and runs the local code/build checks. Before pushing a locally staged milestone, confirm remote branch, tag availability and browser verification.
4. Verify the push-triggered CI run. A tag follows `vYYYYMMDD.N`. The date is calculated in Asia/Kolkata, and the SemVer-compatible package version is `YYYYMMDD.N.0`. Published metadata, the footer and cache names use the canonical release ID.

The milestone command never creates a GitHub Release. It checks existing refs instead of overwriting tags. If the push fails after committing and tagging, inspect GitHub's branch and tag state before retrying the atomic push.

## Configure GitHub and Cloudflare

- In GitHub, enable Actions and create an environment called **production**. Add environment secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Restrict the environment to milestone tags if environment policies are available. Keep normal branch and PR verification free of Cloudflare credentials.
- Scope the Cloudflare token to the appropriate account with **Workers Scripts Edit**. Adding or changing the custom domain also requires **Workers Routes Write** for the `nibaji.xyz` zone. Verify the target Worker `mobility`, the zone, and any existing hostname record before the first release. The production Wrangler environment specifies `mobility.nibaji.xyz`; Cloudflare provisions HTTPS for the custom domain.
- Disable automatic production deployments through Workers Builds. GitHub Releases are the production authority. Optionally configure branch previews only after Cloudflare Access protects both stable and unique preview hostnames. Run `pnpm deploy:preview` with authorized credentials and verify a logged-out request is challenged before sharing a preview.
- Protect milestone tags against modification or deletion if the repository supports rulesets. Treat deployment settings and token rotation as separate management operations.

[Cloudflare routing and HTTPS](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Cloudflare Worker authorization](https://developers.cloudflare.com/workers/authorization/workers/) · [GitHub environments](https://docs.github.com/en/actions/concepts/workflows-and-actions/deployment-environments)

## Draft, publish, and verify

For a simple release the owner has asked for, skip the draft: once CI passes for the tag, run `gh release create TAG --verify-tag --title "Mobility TAG" --notes-file changelog/RELEASE_ID.md`, then verify production as described below.

Create a GitHub **draft** for an existing, pushed milestone tag. Use `gh release create TAG --verify-tag --draft --title "Mobility TAG" --notes-file changelog/RELEASE_ID.md`, or choose the existing tag in GitHub's Releases UI and save as draft. Resolve the readiness items in [exercise validation](EXERCISE_VALIDATION.md), including independent engineering review, professional review of cues and 3D movement, and testing on a protected HTTPS preview. Publish the stable release only once you have approved public availability. Publication is the owner decision that starts the pipeline.

The release job checks out the exact tagged commit, verifies its annotated tag and membership in `main`, and validates version and changelog consistency. It runs the entire CI suite and hashes a production-only archive. The production job extracts the verified archive without rebuilding it. It serializes deployments, checks current GitHub releases and recent Cloudflare deployment annotations, and rejects stale or conflicting deployments. A retry of an already active, matching version repeats smoke tests. Existing Workers without Mobility annotations require readable live release metadata before migration.

Check the Actions run summary for the release ID, commit, Worker version, deployment ID and URL. Verify `https://mobility.nibaji.xyz/release.json` and the live UI. Module-level exercise validation remains documented in [EXERCISE_VALIDATION.md](EXERCISE_VALIDATION.md).

## Troubleshoot and roll back

- Tag run without a deploy is normal. A skipped release run can indicate the release is a draft, prerelease, or outside the approved repository. Use the workflow logs to distinguish validation, credentials, and smoke-check failures.
- For hostname or permission errors, inspect Cloudflare's existing route and confirm both account and zone scopes. For a propagation failure, compare Cloudflare's active deployment with `/release.json`. A retry for the same release skips re-upload if the matching deployment is already active.
- Roll back deliberately in Cloudflare under Workers → Deployments or with `pnpm dlx wrangler@4.170.0 rollback WORKER_VERSION_ID --env production`. Record the previous release and verify `/release.json`, a deep link and online-to-offline update. Republishing an earlier milestone is not the rollback mechanism.
- Verify the complete Three.js catalogue on a review build or Access-protected preview before publishing a production milestone.

[Cloudflare Worker deployment and rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## Offline updates

Build metadata at `/release.json` bypasses service-worker caching. A waiting worker downloads the full new shell before offering reload. Activation removes superseded Mobility caches while retaining preferences in separate browser storage. A visible app also checks for updates on return to the foreground. External references require network access.
