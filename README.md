# Mobility

Mobility teaches all 22 exercises from the original chart through one interactive 3D lesson per exercise. Nine lessons retain a labelled conventional interpretation of an ambiguous chart title. All exercise instruction remains provisional.

## Run locally

Use Node 24.12.0 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The library opens at [http://localhost:5173/](http://localhost:5173/). Share an exercise with its direct link, such as [Glute Bridge](http://localhost:5173/#exercise/22). Historical Learn and Inspect URLs resolve to the same 3D lesson. The footer and `/release.json` identify the loaded milestone.

**Play demo** loops from the current movement position. The control shows a play or pause icon. **Previous step** and **Next step** interrupt playback and animate to the requested checkpoint. With reduced motion enabled, step navigation shows the checkpoint directly. The demo starts on explicit input.

Drag with a mouse to rotate. On a touch screen, hold the 3D control on the view and move one finger. Two fingers also rotate, and a pinch zooms. Use the mouse wheel to zoom; at a zoom limit the wheel scrolls the page. With the viewport focused, use the arrow keys, plus, minus and Home. Camera presets, Reset view and alignment guides remain available during playback. Guides start off. Appearance follows the system by default. The header button shows that choice and switches among system, light and dark.

The library uses static images generated from each exercise’s Three.js scene. Live 3D loads when the exercise opens. The service worker loads the published previews, lesson assets and WebGL code during installation. A new release takes over without a prompt: reloading the page shows it, and the saved copy is used offline or when the network takes more than four seconds. WebGL 2 failure leaves the written lesson and a **Retry 3D** action available.

## Verify

```sh
pnpm check
pnpm test:browser
```

The browser suite uses a locally installed Playwright 1.58.2 and its Chromium build. Set `MOBILITY_PLAYWRIGHT_MODULE` to the package path if Playwright lives outside the repository. The test server needs loopback access. Use `MOBILITY_HARDWARE_WEBGL=1` to select the browser’s default WebGL backend. CI uses Chromium with SwiftShader.

CI publishes the `test-results/` report, including rendered WebGL poses, the offline and release-upgrade results, and browser timing. Open `webgl-poses/index.html` from the unzipped artifact to review the exercise screenshots. The performance report separates browser frame intervals, JavaScript draw tasks and elapsed WebGL queries when supported. The navigation report records live WebGL contexts and JavaScript heap snapshots across the catalogue. `pnpm checkpoints` also renders review snapshots of the same procedural meshes in software.

## Project map

| Path | Responsibility |
| --- | --- |
| `src/catalogue.ts` | Chart numbering, library groups and interpretation |
| `src/exercises/content.ts` | Exercise content and source references |
| `src/exercises/rig.ts` and movement modules | Fixed-link movement geometry and contacts |
| `src/exercises/three-scene.ts` and `src/bridge/three-scene.ts` | Exercise scenes, equipment and guide anchors |
| `src/three/` | Procedural instructor, geometry, equipment, camera and WebGL lifecycle |
| `src/instruction/GuidedStudio.tsx` and `src/playback/engine.ts` | Unified lesson and shared renderer-independent playback |
| `public/theme.js` | Theme applied before the first paint |
| `src/offline.ts` and `scripts/sw.template.js` | Service-worker registration, updates and offline shell |
| `src/routine-moves/` | 3D poses and quality checks for the `/routine` and `/powerlifting` pages, which nothing links to (see [exercise validation](EXERCISE_VALIDATION.md#daily-routine-3d-moves)) |
| `qa/` | Catalogue preview generation and Chromium verification |
| `wrangler.jsonc` and `public/_headers` | Cloudflare Static Assets, routing and headers |

See [exercise validation](EXERCISE_VALIDATION.md) for movement and review status, [asset provenance](ASSET_PROVENANCE.md) for original assets and licensing, and [release instructions](RELEASE.md) for the Asia/Kolkata milestone convention, production gate and rollback. Production deployment starts when the owner publishes a stable GitHub Release.
