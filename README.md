# Mobility V1

Mobility covers all 22 exercises in the original chart. Glute Bridge uses a single 3D lesson. The other 21 exercises use Learn and Inspect with 19 animated SVG modules and two labelled static instructional alternatives. Eight modules identify a conventional interpretation of an ambiguous chart title. All exercise instruction remains provisional.

## Run locally

Use Node 24.12.0 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Start at the exercise library. Individual exercises can be shared with a URL such as `/#exercise/12/learn` or `/#exercise/12/inspect`. The footer and `/release.json` identify the currently loaded milestone.

**Learn** opens on a static setup pose. Step through the movement, play an individual phase or full animation where available, and use the smaller range. Written instructions, optional speech, positioning, effort, contacts, safety and references are available with progressive disclosure. **Inspect** has a separate playhead with checkpoints, relevant angles, contact and alignment guides, and matched technique comparisons. Light, dark or system appearance is remembered in the browser.

## Glute Bridge · Exercise 22

Open `/#exercise/22` on the Vite development server. The older Learn and Inspect URLs open the same lesson. **Play demo** loops from the current movement position. **Previous step** and **Next step** animate to their checkpoints and stop. With reduced motion enabled, those buttons show the checkpoint directly. The demo still requires an explicit play action.

Drag the viewport with a mouse or two fingers to rotate. Use a mouse wheel or pinch to zoom. On a focused viewport, use the arrow keys, plus, minus and Home. Side, foot-end and oblique presets and the guide pills work during playback. The guides start off.

The HTTP build loads the WebGL 2 scene on demand and caches it during service-worker installation for offline use. When the scene fails to load or initialize, the lesson shows written instructions and a retry action. Use the HTTP preview for Glute Bridge. The standalone file preview keeps the textual lesson available if the browser blocks the 3D module.

Run `pnpm check`, then `pnpm test:browser:3d` with Playwright and loopback access. CI runs Chromium with SwiftShader on the experimental branch. Set `MOBILITY_HARDWARE_WEBGL=1` to use the browser's default backend. Screenshots, test results and `bridge-three-performance.json` are saved in `test-results/`. The timing report identifies the backend and separates animation-frame intervals, JavaScript draw tasks and elapsed WebGL queries when supported.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview:file
pnpm checkpoints
```

Open `dist/mobility.html` to run the built application from disk. Open `dist/browser-checks.html` for the Chrome viewport and interaction suite. The suite covers 320×568, 360×640, 390×844, 430×932, 844×390, 768×1024, and 1440×900 and exercises the 21 SVG modules and the Glute Bridge route at 430×932. The app uses fixture-controlled time and speech for repeatable edge cases. Real voice audio, physical-device touch behavior and HTTPS PWA installation require separate verification. Use `pnpm preview` on a machine that allows loopback sockets for an end-to-end service-worker check in Chrome. The Node suite verifies install, cache lookup, update waiting and cache cleanup with controlled service-worker fixtures.

The `dist/mobility-poses-*.svg` sheets show 88 rendered exercise poses. The separate bridge sheet checks the static SVG reference geometry. The WebGL suite captures the interactive lesson.

## Project map

| Path | Responsibility |
| --- | --- |
| `src/catalogue.ts` | Original chart order, names, interpretation and availability |
| `src/exercises/content.ts` | Per-exercise content and source references |
| `src/exercises/rig.ts` and movement modules | Fixed-link geometry, constrained poses and contacts |
| `src/exercises/Figure.tsx` and `src/bridge/Instructor.tsx` | Legacy SVG rendering and static bridge preview |
| `src/instruction/` | Guided lesson, plus legacy Learn, Inspect and speech |
| `src/playback/engine.ts` | Renderer-independent playback |
| `src/bridge/space-pose.ts`, `src/three/` | World-space bridge pose and procedural instructor |
| `src/three/viewport.ts`, `src/bridge/three-scene.ts` | WebGL lifecycle and exercise-specific scene |
| `src/offline.ts`, `scripts/sw.template.js` | Service-worker registration, updates and offline shell |
| `qa/` | Browser harness and rendered geometry |
| `wrangler.jsonc`, `public/_headers` | Cloudflare Static Assets, SPA routing and headers |

Read [exercise validation](EXERCISE_VALIDATION.md) for the module-by-module status, and [release instructions](RELEASE.md) for the protected preview, production gate, and rollback. The experimental branch establishes the guided 3D experience with Glute Bridge.

Milestone tags use the Asia/Kolkata `YYYYMMDD.N` convention and run CI. Only publishing a stable GitHub Release triggers production deployment. See [asset provenance](ASSET_PROVENANCE.md) for shipping and licensing details.
