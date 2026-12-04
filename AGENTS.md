# Mobility agent guidelines

Read [ENGINEERING_STANDARDS.md](ENGINEERING_STANDARDS.md) and the affected code before editing. Preserve the original catalogue numbering, interpretation status and professional review status.

- Keep playback independent of React and illustration. The single lesson uses the shared PlaybackEngine and one playhead.
- Establish contacts, moving parts, stable parts and teaching intent before adding an exercise. Check the resting pose, intermediate poses, end range and return path. Publish a demonstration only after it communicates the intended movement.
- Use one to three plain-language cues per step. Put body-part relationships, expected effort, relaxation and troubleshooting in optional details. Document the evidence for instructional cues.
- Preserve keyboard operation, normal mobile page scrolling, safe areas, and compact controls. Support manual steps and static positions.
- Update [CHANGELOG.md](CHANGELOG.md) for behavior changes and the [README](README.md) when setup or verification changes.
- Run type checking, lint, tests and a production build. Report the viewports and browsers actually exercised.
- Use [RELEASE.md](RELEASE.md) and the milestone command for version changes. Milestone tags preserve checkpoints. Only publishing a stable GitHub Release triggers production deployment.
- Keep credentials, local paths, personal information, generated output and unapproved assets outside tracked content. Review [asset provenance](ASSET_PROVENANCE.md) before a public push.
