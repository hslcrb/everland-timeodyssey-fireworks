# Development log — 2026-12-12 (small ASCII correction)

## Correction
The production implementation had drifted to a 344 × 237 character grid. That contradicted the explicit project requirement to keep the visible ASCII output small. This correction restores the requested 32 columns × 13 rows. The larger implementation and its KV upload workflow are superseded.

## Canonical source
- Source: `20261211-1353-35.6834714.mp4`
- 688 × 474, 30fps, 1,814 frames, 60.466633 seconds.
- All frames are retained in order; no temporal frame skipping.
- Every source frame is resized as a whole to 32 × 13. No crop is applied, so source-edge clipping remains at the ASCII edges.

## Canonical renderer
- `scripts/render-ascii.py` is the Python 3.11+ canonical renderer.
- Uses a 16-colour palette and a 16-glyph ramp.
- Each cell is one byte: high nibble palette index, low nibble glyph index.
- Frame zero is stored directly; each subsequent frame is XOR-delta encoded against the previous frame.
- Header JSON is length-prefixed with a four-byte big-endian integer.
- The complete stream is GZIP-compressed deterministically (`mtime=0`).

## Verified artifact
- Grid: 32 × 13 (416 cells/frame).
- Frames: 1,814.
- Raw decompressed payload: 755,092 bytes (header + 754,624 frame bytes).
- Compressed payload: 139,951 bytes.
- Base64: 186,604 characters, split into six static text files.
- SHA-256: `77a836e1b961e4e41cf2f2746b74677cb90e0a087b8138db5b3ee68d0be8383a`.
- The canonical renderer was re-run against the supplied MP4 and reproduced the exact SHA-256.

## Browser implementation
- Small player card, 237 × 156 canvas presentation.
- Fetches manifest and six static chunks.
- Verifies SHA-256, GZIP-decompresses, validates the header and payload length, then reconstructs all frames with XOR.
- Play/pause, seek timeline and speed controls.
- No KV fetch, no data Worker dependency, no manual upload page.

## Deployment
- Next.js App Router static export on the existing Cloudflare Pages project.
- GitHub `main` remains the production source; pushes trigger automatic deployment.
- Custom domains remain `fireworks.everland.rhee.life` and `타임오디세이.rhee.life`.
- The temporary data Worker and KV created for the superseded large-grid build are left provisioned but unused. The temporary `UPLOAD_TOKEN` secret was revoked.

## Verification
- [x] Re-render all 1,814 source frames.
- [x] Match exact GZIP SHA-256 and compressed byte count.
- [x] Validate the decompressed 32 × 13 XOR frame stream.
- [x] Verify six static Base64 chunks against manifest.
- [x] Verify TypeScript and Next.js production build after this correction.
- [x] Verify Cloudflare Pages production deployment success and both custom domains active.
- [ ] Hard-refresh the existing browser tab to load the new 32 × 13 production bundle and confirm playback controls; the tab still held the previous page DOM at the time of final inspection.
