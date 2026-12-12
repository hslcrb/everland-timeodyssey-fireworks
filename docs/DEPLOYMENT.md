# Cloudflare production deployment

## Frontend
- Framework: Next.js App Router, static export.
- Build: `npm ci && npm run build`.
- Output: `out/`.
- Cloudflare Pages project: `everland-timeodyssey-fireworks-web`.
- Production branch: `main`.
- Build runtime: Node.js 22.

## Frame data service
- Worker: `everland-fireworks-data`.
- KV namespace: `everland-timeodyssey-fireworks-frames`.
- Data hostname: `fireworks-data.everland.rhee.life`.
- Read routes: `GET /data/0`, `GET /data/1`.
- Upload routes: `POST /upload/0`, `POST /upload/1`, protected by the Worker upload token.
- Health route: `GET /health`.
- The compressed EVASCII4 stream is split into two chunks, each no larger than 20,000,000 bytes, below the KV value limit.

## Custom domains
Attach both hostnames to the same Pages project:
- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`).

## Release gates
1. `public/data/fireworks.ascii.json` describes 344 × 237, 1,814 frames, 30 fps.
2. The converter produces an EVASCII4 stream of exactly 39,950,027 bytes for the supplied source MP4.
3. Both KV parts upload successfully and `GET /health` reports non-zero byte counts.
4. `npm run build` completes and `out/index.html` exists.
5. Both production domains return HTTP 200.
6. Browser playback decodes the stream, validates the header and full raw byte count (147,891,792), and can seek through frame 1,813.

Do not mark the release complete until all six gates pass.
