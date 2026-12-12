# Development log — 2026-12-12 (direct Drive → GitHub transfer)

## User direction
The generated HQ binary must move directly from Google Drive into the existing GitHub repository. After the GitHub copy is committed and independently verified, delete the Drive copy. Do not use the user's PC, another storage provider, R2, KV or an additional staging architecture.

## Source artifact
- Drive file: `everland-timeodyssey-fireworks-hq.fwhq.gz`
- Drive file ID: `14xfZkZM0IJoF1ZY1aA-2qqBh-_Qo5fqh`
- Size: 14,207,842 bytes
- SHA-256: `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`
- Source metadata and checksum were read from Google Drive.

## Direct transfer implementation
- Google Drive connector returns the raw binary as Base64 in its bounded legacy raw-file response.
- The Base64 payload is committed directly as 26 UTF-8 Git blobs under `assets/hq-source/part-NNN.b64` because the GitHub connector request transport rejects one 18.9 MB request.
- No user computer, public file share, Cloudflare R2, KV or external file host is used.
- `scripts/assemble-hq-source.mjs` concatenates those chunks, decodes the original binary, checks byte length and SHA-256, checks the gzip signature, decompresses it, validates FWHQ2 metadata and frame payload size, then writes `public/data/fireworks-hq.bin` for the Next.js static build.
- The encoded source chunks remain the canonical GitHub source; the generated public binary is a build artifact.

## HQ player
- FWHQ2: 172×79 cells, 1,814 frames, 30 FPS, 70 glyphs, 256-colour global palette.
- Two bytes per cell: glyph index and palette index.
- Frame zero is absolute; subsequent frames use XOR deltas.
- Browser validates SHA-256, GZIP header, FWHQ2 header, frame count, palette and decoded payload before rendering.
- Zoom controls change presentation size only; logical resolution remains 172×79.
- Playback, seek, speed, and frame counter remain available.

## Release gates
1. Commit all 26 Base64 chunks and assembly script to the existing PR branch.
2. Read back the exact chunk blobs and verify reconstructed size/hash.
3. Integrate the HQ player and build script.
4. Run Next.js production build and check static asset size/hash.
5. Merge the PR to main and verify Cloudflare Pages deployment.
6. Verify both public hostnames and test frame 0, middle, and frame 1813.
7. Delete the Drive source only after the GitHub commit and asset checks pass.

## Integrity policy
The previous 32×13 player remains in Git history as a fallback until the HQ production release is verified. Do not report HQ production playback as live before all release gates pass.
