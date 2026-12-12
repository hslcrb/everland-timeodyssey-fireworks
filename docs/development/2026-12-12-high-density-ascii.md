# Development log — 2026-12-12 (high-density color ASCII)

## Why this revision exists
The compact 32×13 build is technically valid as a tiny decorative animation, but it cannot preserve the visible fireworks detail the user asked for. It is not an acceptable final visual reconstruction. This work supersedes that visual target; the compact build remains available as a historical fallback and is not silently deleted.

## Source inspection
- Original file: `20261211-1353-35.6834714.mp4`
- 688×474, 30fps, 1,814 frames, 60.4667 seconds.
- All 1,814 frames were decoded in order. No temporal frame skipping.
- Every full frame is resized without cropping, so original boundary clipping remains represented.

## High-density render prototype
- Logical grid: 172×79 = 13,588 cells/frame (32.66× more cells than 32×13).
- 70-character density ramp.
- 256-colour global K-means palette learned from samples across the entire video, not a hand-picked 16-colour palette.
- Perceptual luminance shaping and edge-direction glyph selection for thin radial streaks.
- Two bytes per cell: glyph index + palette index.
- Frame 0 absolute; following frames XOR-delta encoded against previous frame.
- GZIP level 9, deterministic mtime=0.

## Generated artifact and checksums
- File: `fireworks-hq.fwhq.gz`
- Frames: 1,814.
- Raw decompressed bytes: 49,300,883.
- Compressed bytes: 14,207,842.
- SHA-256: `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`.
- Preview at 00:48: 172×79, rendered to 1,376×1,106 pixels with full RGB source sampling.

## Critical release status
The high-density stream is generated and stored as a private Drive artifact. It has NOT yet been made available to the public Pages origin. The Drive artifact is not publicly shared, and the Cloudflare data service has not received this 14.2 MB payload. Do not report the high-density build as deployed or playable yet.

## Next release gates
1. Add a secure, supported binary delivery path (prefer R2 object storage or a controlled upload route) and make the compressed artifact available to the Pages player.
2. Add FWHQ2 player decoding: verify SHA-256, GZIP-decompress, parse header, reconstruct XOR frames, render 172×79 using the supplied 256-colour palette and glyph ramp.
3. Provide fit/100%/200% zoom without changing the logical grid or silently downsampling.
4. Build and type-check Next.js; inspect representative frames at the beginning, middle, and ending, including edge-clipped fireworks.
5. Deploy from GitHub main through the existing Cloudflare Pages production pipeline.
6. Verify both public custom domains and seek/playback through frame 1,813.
7. Keep the compact 32×13 mode as an optional low-density view only if it does not replace the HQ default.

## Integrity
The previous compact renderer and its source data are preserved. This change introduces a separate high-density renderer and does not overwrite prior frame assets.
