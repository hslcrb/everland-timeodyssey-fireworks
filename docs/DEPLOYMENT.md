# Cloudflare Pages deployment gate

This app is a Next.js 15 static export (App Router + React 19).

## Project settings

- Project name: `everland-timeodyssey-fireworks`
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `out`
- Node.js: 22
- Install command: `npm install`

## Required pre-deploy checks

1. `public/data/fireworks.ascii.z` exists and is the EVASCII4 stream.
2. `public/data/fireworks.ascii.json` reports 344 × 237, 1,814 frames, 30 fps.
3. Decompressing the stream yields exactly 147,891,792 bytes.
4. `npm run build` completes and `out/data/fireworks.ascii.z` is present.
5. The deployed root returns HTTP 200 and the browser can decode and play frame 0 through frame 1813.

## Custom domains

Attach both domains to the same Pages project:

- `fireworks.everland.rhee.life`
- `xn--2z1b73u7xdqpbgc295e.rhee.life` (IDNA form of `타임오디세이.rhee.life`)

DNS and Pages project creation have not been applied yet. Do not declare the deployment complete until both domains resolve and both routes pass the smoke test.
