# Cloudflare production deployment

## Frontend
- Framework: Next.js App Router, static export.
- Build: Cloudflare Pages `npm run build`.
- Output: `out/`.
- Cloudflare Pages project: `everland-timeodyssey-fireworks-web`.
- Production branch: `main`.
- Build runtime: Node.js 22.
- Latest successful production deployment: `784337c5-8ee3-4122-bfec-d7fae7ecd5d0`.
- Latest successful deployment commit: `07301e2cd49af4ad3f89e0df13d15b22ec4bf56e`.

## Frame data service
- Worker: `everland-fireworks-data`.
- Worker custom domain: `fireworks-data.everland.rhee.life` (enabled).
- KV namespace: `everland-timeodyssey-fireworks-frames`.
- Read routes: `GET /data/0`, `GET /data/1`.
- Upload routes: `POST /upload/0`, `POST /upload/1`, protected by the Worker `UPLOAD_TOKEN` secret binding.
- Health route: `GET /health` (no-store).
- The compressed EVASCII4 stream is split into two chunks, each no larger than 20,000,000 bytes, below the KV value limit.
- **Current data status:** the KV namespace is provisioned and the two frame keys are not yet present. Upload is still a required release gate.

## Custom domains
Both domains are attached to the Pages project and Cloudflare reports them active:
- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`).

## Release gates
1. `public/data/fireworks.ascii.json` describes 344 × 237, 1,814 frames, 30 fps. **Passed.**
2. The converter produces an EVASCII4 stream of exactly 39,950,027 bytes for the supplied source MP4. **Generated and independently checked.**
3. Both KV parts upload successfully and `GET /health` reports non-zero byte counts. **Pending upload.**
4. Cloudflare Pages build completes and deploys `out/`. **Passed.**
5. Cloudflare reports both custom domains active. **Passed.**
6. Browser playback decodes the stream, validates the header and full raw byte count (147,891,792), and can seek through frame 1,813. **Pending data upload and browser verification.**

Do not mark the release complete until all six gates pass.
