# Mobility V1 release

## Build and verify

Use Node 24 and pnpm 11.25. Install with `pnpm install --frozen-lockfile`. Run type checking, lint, tests and the production build. Generate the browser harness and pose sheets after building. Wrangler commands rebuild a clean `dist/` before packaging so review-only files stay outside deployed assets.

Update `release.json` with an Asia/Kolkata calendar date and a positive sequence, `YYYYMMDD.N`. Increment the sequence for a subsequent release on the same date. Record the identifier, Git commit and Cloudflare deployment version together.

## Repository and CI

Intended remote is a private GitHub repository named `mobility` under the owner’s chosen GitHub account, with `main` as the default branch and the Verify Mobility workflow as a required check. Confirm the exact owner before creating the remote. The included workflow runs without credentials and performs verification. When connecting to Workers Builds for protected previews, use the preview workflow, disable automatic production deployments, and keep production deployment manual.

## Private preview

Set up the `mobility` Worker and an Access policy that requires reviewer sign-in for **both** the stable and unique Preview hostnames. Confirm the policy applies before uploading exercise content. With authorized Cloudflare credentials and that policy in place, run `pnpm deploy:preview`. Verify the authenticated URL and confirm an unauthenticated request reaches Access rather than the app. Credentials are managed by Wrangler or CI environment secrets.

[Cloudflare Worker Previews](https://developers.cloudflare.com/workers/previews/get-started/) · [Cloudflare GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)

## Production

Public release requires an independent engineering review, appropriate professional validation of exercise content and SVG movements, and explicit owner approval. Confirm the eight conventional alternatives or explicitly approve their labels. Verify install, reload, offline operation and update on the private HTTPS preview first.

1. Run the complete verification suite and `pnpm deploy:check`.
2. Record the approved release identifier and source commit. Check the zone has no conflicting record for `mobility.nibaji.xyz`.
3. Run `pnpm deploy:production`. This selects the Wrangler production configuration and attaches the custom domain. Cloudflare provisions the domain's DNS and HTTPS certificate.
4. Verify the production URL, deep links, asset headers, manifest, service-worker installation, cache refresh and Access separation. Record the Wrangler deployment version.

[Static Assets configuration](https://developers.cloudflare.com/workers/static-assets/binding/) · [Custom Domains and HTTPS](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Static Assets headers](https://developers.cloudflare.com/workers/static-assets/headers/)

## Rollback

Use Cloudflare’s Deployments screen or `pnpm dlx wrangler@4 rollback VERSION_ID --env production` for the recorded last approved version. Verify the custom domain and `/release.json`, then confirm clients detect the returned worker version and install the matching cached shell. Installed clients can accept the in-app reload prompt or reopen the app. Check an offline return after the replacement shell installs.

[Cloudflare rollback documentation](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## Offline behavior

A build-generated service worker precaches the app shell, CSS, JavaScript and icons under a release-and-content-specific name. The installed version serves its own HTML and hashed assets. An updated worker precaches the complete replacement before offering a reload, then removes older Mobility caches on activation. Preference storage is optional and the app remains usable with storage restricted. External references and installed system voices depend on browser or network availability.
