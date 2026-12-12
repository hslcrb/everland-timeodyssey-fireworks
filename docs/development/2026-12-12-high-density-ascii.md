# Development log — 2026-12-12 (high-density color ASCII)

## Why this revision exists
The compact 32×13 build was only a tiny decorative animation and could not preserve the requested fireworks detail. It is superseded as the default presentation. The compact implementation remains in Git history and its legacy data remains available as a fallback.

## Source inspection
- Original: `20261211-1353-35.6834714.mp4`
- 688×474, 30fps, 1,814 frames, 60.4667 seconds.
- All 1,814 frames decoded in order; no temporal frame skipping.
- Full frame resized without cropping; source-edge clipping remains visible at the ASCII boundaries.

## HQ renderer
- Logical grid: 172×79 = 13,588 cells/frame.
- 70-character density ramp.
- 256-colour global K-means palette learned from samples across the complete source video.
- Perceptual luminance shaping and edge-direction glyph selection for thin radial streaks.
- Two bytes per cell: glyph index + palette index.
- Frame 0 absolute; following frames XOR-delta encoded.
- Deterministic GZIP level 9, mtime=0.

## Generated source artifact
- File: `fireworks-hq.fwhq.gz`
- Frames: 1,814.
- Raw decompressed bytes: 49,300,883.
- Compressed bytes: 14,207,842.
- SHA-256: `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`.

## GitHub and deployment
- Source binary transferred directly from Drive into 26 GitHub base64 blobs.
- Build-time assembler verifies byte size, SHA-256, gzip header, FWHQ2 header and payload length.
- HQ player is the default, with seek/speed/zoom controls.
- PR #6 merged to main as `9f398fc79e850ef4e96e942e10baa8577ac70344`.
- Cloudflare Pages deployment `ad7b9e02-9404-4dcf-81cf-216b47d5016f` succeeded for build and deploy.
- Both public Pages domains are active.
- Drive source deleted after deployment; metadata readback confirms 404.
- Unused data Worker and empty KV namespace removed.

## Quality / validation boundary
The 172×79 HQ implementation is now the deployed default. Cloudflare's production build verified the assembled source and included the generated public asset. A live visual browser playback test was not available from this execution environment, so no manual visual sign-off is claimed.
