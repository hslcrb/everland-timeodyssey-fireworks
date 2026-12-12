# Cloudflare production deployment

## Frontend
- Framework: Next.js App Router, static export.
- Build: Cloudflare Pages `npm run build`.
- Output: `out/`.
- Cloudflare Pages project: `everland-timeodyssey-fireworks-web`.
- Production branch: `main`.
- Build runtime: Node.js 22.
- Latest successful production deployment before this documentation-only update: `784337c5-8ee3-4122-bfec-d7fae7ecd5d0`.

## Frame data service
- Worker: `everland-fireworks-data`.
- Worker custom domain: `fireworks-data.everland.rhee.life` (enabled).
- KV namespace: `everland-timeodyssey-fireworks-frames`.
- Read routes: `GET /data/0`, `GET /data/1`.
- Upload routes: `POST /upload/0`, `POST /upload/1`, protected by the Worker `UPLOAD_TOKEN` secret binding.
- Health route: `GET /health` (no-store, reports byte counts and SHA-256 for both chunks).
- Each upload is SHA-256 checked before it is stored. The uploader then compares both stored chunk hashes and byte counts with the local file.
- The compressed EVASCII4 stream is split into two chunks, each no larger than 20,000,000 bytes, below the KV value limit.
- Full stream SHA-256: `3d98778d7e8e39e9e629a1bd97c7a90473627ab5be292d198ac7009f46f40560`.
- **Current data status:** the KV namespace is provisioned and the two frame keys are not yet present. Upload is still a required release gate.

## Custom domains
Both domains are attached to the Pages project and Cloudflare reports them active:
- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`).

## Release gates
1. `public/data/fireworks.ascii.json` describes 344 × 237, 1,814 frames, 30 fps. **Passed.**
2. The converter produces an EVASCII4 stream of exactly 39,950,027 bytes and the recorded SHA-256 for the supplied source MP4. **Generated and independently checked.**
3. Both KV parts upload successfully and `GET /health` reports matching non-zero byte counts and SHA-256 values. **Pending upload.**
4. Cloudflare Pages build completes and deploys `out/`. **Passed.**
5. Cloudflare reports both custom domains active. **Passed.**
6. Browser playback verifies the full-stream SHA-256, validates the header and full raw byte count (147,891,792), and can seek through frame 1,813. **Pending data upload and browser verification.**

Do not mark the release complete until all six gates pass.
