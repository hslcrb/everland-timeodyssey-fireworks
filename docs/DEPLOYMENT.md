# Cloudflare production deployment

## Frontend
- Framework: Next.js App Router, static export.
- Cloudflare Pages project: `everland-timeodyssey-fireworks-web`.
- GitHub source: `hslcrb/everland-timeodyssey-fireworks`, production branch `main`.
- Build: `npm run build` (runs `npm run verify:ascii` before `next build`).
- Output directory: `out/`.
- Every push to `main` triggers a production build and deployment.

## Public domains
Cloudflare Pages custom domains are active:
- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`).

## Static frame data
- Manifest: `/data/manifest.json`.
- Chunks: `/data/frames-00.txt` through `/data/frames-05.txt`.
- Compressed GZIP: 139,951 bytes.
- SHA-256: `77a836e1b961e4e41cf2f2746b74677cb90e0a087b8138db5b3ee68d0be8383a`.
- Data is served by Cloudflare Pages static assets; the player has no dependency on KV or a data Worker.

## Legacy infrastructure
The temporary `everland-fireworks-data` Worker and KV namespace were created during a superseded 344 × 237 implementation. They are not referenced by the 32 × 13 player. The temporary `UPLOAD_TOKEN` secret has been revoked. The resources are left provisioned, not deleted, to preserve the account state; do not re-enable the old uploader.

## Release verification
- [x] Re-render all 1,814 frames from the supplied MP4.
- [x] Verify GZIP payload size and SHA-256.
- [x] Verify 32 × 13 header and XOR reconstruction.
- [x] Verify six Base64 chunks and manifest.
- [x] Run `npm run verify:ascii` before production build.
- [x] Confirm the updated Pages production build and production deployment complete successfully (deployment `1c46509a-4bc0-47b4-aab5-f7c82cc00764`, commit `7cb2f218ba143db1834698c518c1ddfa2a658461`).
- [x] Confirm both public domains are active with active HTTP validation.
- [ ] Hard-refresh the existing browser tab and verify play/pause, seek, speed and the final frame; the connected tab was still displaying its previously loaded 344 × 237 page.
