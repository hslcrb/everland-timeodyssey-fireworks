# Cloudflare production deployment

## Frontend
- Framework: Next.js App Router, static export.
- Cloudflare Pages project: `everland-timeodyssey-fireworks-web`.
- GitHub source: `hslcrb/everland-timeodyssey-fireworks`, production branch `main`.
- Build: `npm run build`; output: `out/`; Node.js 22.
- Latest verified production deployment at the time of this record: `913fc34c-a548-40b4-aeca-bac417a287a2`, commit `e6c92cbfa89ec75522d41d3bd56ac6e921425c82`, build and deploy stages successful.

## Custom domains
Both Cloudflare Pages domain records have status `active` and validation status `active`:
- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`).

## Frame data service
- Worker: `everland-fireworks-data`.
- Custom domain: `fireworks-data.everland.rhee.life` (enabled).
- KV namespace: `everland-timeodyssey-fireworks-frames` (`94b05e9aef6a4ae8aa95ef9ddafc522c`).
- Read routes: `GET /data/0`, `GET /data/1`.
- Upload routes: `POST /upload/0`, `POST /upload/1`; protected by Worker secret `UPLOAD_TOKEN`.
- Finalization route: `POST /finalize`; verifies both stored values and closes further uploads.
- Health route: `GET /health`; no-store and reports stored byte counts and SHA-256 hashes.
- Observability: Workers Logs enabled; Traces enabled at 10% sampling.

## EVASCII4 stream
- Source: 688 × 474, 30 fps, 1,814 frames.
- Logical grid: 344 × 237, 81,528 bytes per frame.
- Header: 24 bytes; magic `EVASCII4`.
- Compressed total: 39,950,027 bytes.
- Decompressed frame payload: 147,891,792 bytes.
- Full stream SHA-256: `3d98778d7e8e39e9e629a1bd97c7a90473627ab5be292d198ac7009f46f40560`.
- KV part 0: 20,000,000 bytes; SHA-256 `1ce82f2296d7e8ba9068bd58b28247fd496208dfa38b3a5d66f356fdeffcabb2`.
- KV part 1: 19,950,027 bytes; SHA-256 `bf4150ffa8eaf686f420ae7220dad9aa37e829cd25dba99a6f2d489c9fda616d`.

## Release gates
1. Pages project, main-branch Git integration, successful production build/deploy: **passed**.
2. Both custom domains active: **passed**.
3. Data Worker, KV binding, upload secret and routes provisioned: **passed**.
4. KV currently has no `part-0` or `part-1` keys: **pending data transfer**.
5. Browser upload page `/upload/` deployed: **included in this change; pending production deployment**.
6. Browser player verifies full-stream SHA-256, header, 147,891,792-byte decompressed payload and frame navigation: **pending successful KV upload and live browser test**.

Do not mark release complete until the two KV parts are present, `/health` reports the expected hashes, and the public player can seek to frame 1,813.
