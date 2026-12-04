# Mobility V1

Mobility teaches the 22 exercises in the original chart through **Learn** and **Inspect**. Twenty modules have SVG playback and two have labelled static instructional alternatives. Eight modules identify a conventional interpretation of an ambiguous chart title. All exercise instruction remains provisional.

## Run locally

Use Node 24.12.0 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Start at the exercise library. Individual exercises can be shared with a URL such as `/#exercise/12/learn` or `/#exercise/12/inspect`. The footer and `/release.json` identify the currently loaded milestone.

**Learn** opens on a static setup pose. Step through the movement, play an individual phase or full animation where available, and use the smaller range. Written instructions, optional speech, positioning, effort, contacts, safety and references are available with progressive disclosure. **Inspect** has a separate playhead with checkpoints, relevant angles, contact and alignment guides, and matched technique comparisons. Light, dark or system appearance is remembered in the browser.

## Experimental 3D · Exercise 22

Run `pnpm dev` and open Glute Bridge. Select **3D (experimental)**. The HTTP build loads Three.js on demand. WebGL 2 is required and failures return to the SVG renderer at the current movement position. Inspect adds an oblique view and shared orbit, tilt and zoom for matched comparisons. The canvas leaves touch scrolling to the page.

Build the verification files with `pnpm check`. Then run `pnpm test:browser:3d` with Playwright and loopback access. CI uses Chromium with SwiftShader when verifying the experimental branch. Set `MOBILITY_HARDWARE_WEBGL=1` to use the browser's default backend. The suite writes WebGL screenshots, interaction results and `bridge-three-performance.json` to `test-results/`. Timing distinguishes animation-frame intervals, JavaScript draw tasks and WebGL elapsed queries when supported. The report identifies the renderer backend. The standalone file preview falls back to SVG if the browser blocks the dynamic module. The HTTP service worker caches the optional chunk on its first successful fetch.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview:file
pnpm checkpoints
```

Open `dist/mobility.html` to run the built application from disk. Open `dist/browser-checks.html` for the Chrome viewport and interaction suite. The suite covers 320×568, 360×640, 390×844, 430×932, 844×390, 768×1024, and 1440×900 and exercises all 22 modules at 430×932. The app uses fixture-controlled time and speech for repeatable edge cases. Real voice audio, physical-device touch behavior and HTTPS PWA installation require separate verification. Use `pnpm preview` on a machine that allows loopback sockets for an end-to-end service-worker check in Chrome. The Node suite verifies install, cache lookup, update waiting and cache cleanup with controlled service-worker fixtures.

The `dist/mobility-poses-*.svg` sheets show 88 rendered exercise poses. The separate bridge sheet captures intermediate poses and matched mistake comparisons.

## Project map

| Path | Responsibility |
| --- | --- |
| `src/catalogue.ts` | Original chart order, names, interpretation and availability |
| `src/exercises/content.ts` | Per-exercise content and source references |
| `src/exercises/rig.ts` and movement modules | Fixed-link geometry, constrained poses and contacts |
| `src/exercises/Figure.tsx` and `src/bridge/Instructor.tsx` | SVG rendering and overlays |
| `src/instruction/` | Definition contract, Learn, Inspect and speech |
| `src/playback/engine.ts` | Renderer-independent playback |
| `src/bridge/space-pose.ts`, `src/three/` | World-space bridge pose and procedural instructor |
| `src/bridge/ThreeStage.tsx`, `src/bridge/three-scene.ts` | Lazy WebGL stage, camera and resources |
| `src/offline.ts`, `scripts/sw.template.js` | Service-worker registration, updates and offline shell |
| `qa/` | Browser harness and rendered geometry |
| `wrangler.jsonc`, `public/_headers` | Cloudflare Static Assets, SPA routing and headers |

Read [exercise validation](EXERCISE_VALIDATION.md) for the module-by-module status, and [release instructions](RELEASE.md) for the protected preview, production gate, and rollback. Three.js is a separate V2 experiment that can reuse exercise definitions and the normalized timeline.

Milestone tags use the Asia/Kolkata `YYYYMMDD.N` convention and run CI. Only publishing a stable GitHub Release triggers production deployment. See [asset provenance](ASSET_PROVENANCE.md) for shipping and licensing details.
