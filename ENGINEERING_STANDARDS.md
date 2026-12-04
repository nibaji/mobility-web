# Engineering standards

## Ownership

- Use pnpm, Vite, React, strict TypeScript and CSS Modules. Centralize semantic color, type, spacing and touch target tokens in `src/theme.css`.
- Keep timings, exercise content and constrained geometry independent of React. A renderer receives normalized progress, a view and an optional overlay. Configure exercise camera angles and support equipment separately from the movement equations.
- Keep frame subscriptions local to the illustration and progress indicator. Controls subscribe to the values they render. Schedule one frame per playhead and clean up frames, visibility listeners and WebGL resources on interruption.
- Preserve native controls, visible focus, deliberate keyboard focus transfer, meaningful range values and text cues. Motion starts on user input.

## Instructional content

- Start with plain-language steps and one to three essential cues per step. Place body-part details, contact points, moving and stable parts, effort, relaxation and troubleshooting in progressively disclosed groups.
- Verify common setup and movement cues against credible sources. Identify optional coaching cues, defaults, and unresolved interpretations. An overlay communicates where to pay attention or direct effort.
- Keep interpretation, availability and professional review status separate. Keep incomplete exercises unavailable. Preserve original illustration attribution and record the scope of outside review.

## Verification

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `pnpm checkpoints`. Run `pnpm test:browser` against the production build and report the actual browser and viewport results.
- Verify emitted limb lengths, planted contacts, intermediate poses, hold and return. Review screenshot contact sheets from multiple camera angles and check the actual mesh surfaces at support points.
- Test manual steps, continuous playback, looping, speed, visibility, interruptions, cleanup, focus, viewport inputs, context loss and offline release upgrades. Use the injected clock and browser fixtures to reproduce edge cases.
- Keep production credentials in the GitHub production environment. The stable release workflow promotes the tested archive for the exact annotated milestone commit. Ordinary pushes and milestone tags run verification.
