# Mobility

Mobility is a beginner exercise instruction prototype. **Exercise 22, Floor Pelvic Thrusts**, opens as a provisional glute bridge. The catalogue retains all 22 titles. Eight entries require interpretation confirmation and the other incomplete entries are marked demo pending.

## Run locally

Use Node 24 and pnpm 11.25.

```sh
pnpm install
pnpm dev
```

To run from disk, run `pnpm build && pnpm preview:file` and open `dist/mobility.html` in Chrome.

## Learn and Inspect

- **Learn** opens on a static setup pose. Move through setup, lift, hold and lower one step at a time. Play the step or switch to the full demo, adjust speed, and optionally loop. The smaller lift is available throughout Learn. Details explain what contacts the floor, where to place body parts, what moves, what stays supported, expected effort, and relaxation.
- **Inspect** opens paused at the start. Seek, move through checkpoints, change the view, and turn on contact or alignment guides. Standard and mistake poses are shown at the same time and angle. Comparisons use explicit text labels. Camera changes preserve the current pose.
- Spoken instructions are optional in Learn. A manual step speaks its full cue. Continuous playback uses short cues when speech is available. Pausing, changing modes, or hiding the page stops active narration. A missing speech API or speech error leaves written instruction available.
- Suggested repetitions, sets, and tempo are informational. Maya's look and motion are original SVG. The technique, range, and tempo require professional review.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm preview:file
pnpm checkpoints
```

Open `dist/browser-checks.html` in Chrome. It runs the production app in seven viewport sizes and uses fixtures for repeatable timing, reduced motion, visibility and speech edge cases. These fixtures are distinct from physical device, audio and touch testing. Open `dist/bridge-checkpoints.svg` for starting, early and intermediate lift, top, descent, return, and technique comparisons. The checkpoint command measures the SVG paths and shoe transforms emitted by the production renderer.

The current Chrome desktop run passed at 320×568, 360×640, 390×844, 430×932, 844×390, 768×1024 and 1440×900. It checked Learn and Inspect with idle and active playback. The standalone application also passed a native keyboard tab switch and an Inspect playback check using the browser clock. Physical-device layouts, actual speech audio and iOS Safari speech are unverified.

## Code map

| Path | Responsibility |
| --- | --- |
| `src/catalogue.ts` | Chart order, original names, interpretation and availability |
| `src/instruction/definition.ts` | Shared instruction and renderer contracts |
| `src/bridge/definition.ts` | Glute bridge phases, cues, poses, views and references |
| `src/bridge/movement.ts` | Constrained joint geometry |
| `src/bridge/Instructor.tsx` | SVG overview, side and foot-end artwork |
| `src/playback/engine.ts` | Clock-injected normalized playback, with a 500 ms interruption threshold |
| `src/instruction/Studio.tsx` | Learn and Inspect control flow |
| `src/instruction/voice.ts` | Opt-in speech and cancellation |
| `qa/` | Production HTML generation, browser checks and emitted-geometry regression |

See [Glute bridge evidence notes](GLUTE_BRIDGE_EVIDENCE.md) for source coverage and uncertainties. The next isolated renderer can take the same normalized progress and use `bridgePose`; it needs to define its own camera and overlay capabilities. The foot-end drawing is a simplified alignment view.
