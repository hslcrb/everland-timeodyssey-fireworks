# Development log — 2026-12-12 (direct Drive → GitHub transfer and production release)

## User direction
Move the generated HQ binary directly from Google Drive into the existing GitHub repository, delete the Drive source after verifying the GitHub copy, and deploy the HQ player through the existing Cloudflare Pages main-branch pipeline. Do not use the user's PC, an extra storage provider, R2, KV or a separate upload system.

## Source artifact and integrity
- Drive file: `everland-timeodyssey-fireworks-hq.fwhq.gz`
- Drive file ID: `14xfZkZM0IJoF1ZY1aA-2qqBh-_Qo5fqh`
- Size: 14,207,842 bytes
- SHA-256: `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`
- Original file was re-read from Google Drive using the connected Drive connector.
- Its binary gzip signature and exact size were checked before chunking.

## Direct Drive → GitHub transfer
- GitHub cannot accept one 18.9 MB base64 request through the connector transport, so the exact Base64 string was split into 26 sequential Git blobs.
- Paths: `assets/hq-source/part-000.b64` … `assets/hq-source/part-025.b64`.
- 25 chunks are 750,000 characters each; final chunk is 193,792 characters.
- Total Base64 length: 18,943,792 characters.
- All 26 blobs are present in the merged GitHub main tree; combined blob sizes equal exactly 18,943,792 bytes.
- No user's computer, public Drive share, R2, KV, Dropbox or external file host was used.

## Build-time reconstruction
- `scripts/assemble-hq-source.mjs` concatenates the 26 committed chunks and decodes the original gzip binary.
- It fails the build unless:
  - Base64 length = 18,943,792
  - binary length = 14,207,842
  - SHA-256 = `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`
  - gzip signature is valid
  - FWHQ2 header declares 172×79, 1,814 frames, 30fps
  - decompressed frame payload = 172 × 79 × 2 × 1,814 bytes
- On success, the script writes `public/data/fireworks-hq.bin` and `public/data/fireworks-hq.json` before Next.js static export.
- The generated public binary is not redundantly committed; GitHub's 26 source chunks are canonical.

## HQ player implementation
- Default logical grid: 172×79.
- 70 glyphs and 256-colour global palette learned from the complete source.
- Two bytes per cell: glyph index and palette index.
- Frame 0 absolute; remaining frames XOR-delta encoded.
- Browser checks compressed SHA-256, decompresses GZIP, validates FWHQ2 header and payload, then reconstructs all frames.
- Canvas draws at the full logical grid; zoom changes display scale only.
- Controls: play/pause, seek, speed, zoom and frame counter.
- No crop; original edge clipping remains represented.

## GitHub release
- PR #6 merged: `https://github.com/hslcrb/everland-timeodyssey-fireworks/pull/6`
- Merge commit: `9f398fc79e850ef4e96e942e10baa8577ac70344`
- Main now contains all 26 source chunks, assembler, HQ player, updated page/CSS/README and development logs.

## Cloudflare production deployment
- Pages project: `everland-timeodyssey-fireworks-web`
- Deployment ID: `ad7b9e02-9404-4dcf-81cf-216b47d5016f`
- Deployment URL: `https://ad7b9e02.everland-timeodyssey-fireworks-web.pages.dev`
- Commit: `9f398fc79e850ef4e96e942e10baa8577ac70344`
- Build stage: success.
- Deploy stage: success.
- Pages deployment file manifest includes `/data/fireworks-hq.bin` and `/data/fireworks-hq.json`.
- Both Pages custom domains are active and validation status is active:
  - `fireworks.everland.rhee.life`
  - `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA for `타임오디세이.rhee.life`).

## Drive source deletion
- After the GitHub merge and successful production Pages build, the Drive source file was permanently deleted by explicit user instruction.
- A follow-up Drive metadata lookup returned HTTP 404 `File not found`, confirming deletion.

## Cleanup of superseded infrastructure
- The temporary `everland-fireworks-data` Worker created for the abandoned KV transfer path was deleted.
- The temporary `everland-timeodyssey-fireworks-frames` KV namespace was empty and deleted.
- The Worker-only DNS record and custom domain were removed automatically with the Worker.
- The actual Pages custom domains were preserved and remain active.

## Verification caveat
- Cloudflare Pages build and deploy succeeded; its deployment manifest contains the HQ binary asset.
- GitHub Actions runner was unavailable (`runner_id=0`), so the temporary GitHub Actions workflow could not run and was removed rather than leaving a permanently failing check.
- External HTTP page fetch from the Cloudflare API execution tool is restricted to the Cloudflare API host; a browser-side playback session was not available in this environment. Do not claim a human visual playback test was performed.
