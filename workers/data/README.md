# Frame data Worker

Production Worker: `everland-fireworks-data`  
Custom domain: `fireworks-data.everland.rhee.life`  
Compatibility date: `2026-12-12`

## Bindings

- `FIREWORKS_FRAMES`: Cloudflare KV namespace `everland-timeodyssey-fireworks-frames` (namespace ID `94b05e9aef6a4ae8aa95ef9ddafc522c`).
- `UPLOAD_TOKEN`: Cloudflare Worker secret. Never put its value in Git.

## Routes

- `GET /health`: reports whether both expected KV values are present, their lengths and hashes, and whether the upload gate has closed.
- `GET /data/0`, `GET /data/1`: public immutable binary chunks for the player.
- `POST /upload/0`, `POST /upload/1`: temporary authenticated, hash-pinned upload endpoints.
- `POST /finalize`: re-reads both stored chunks, verifies exact byte counts and SHA-256 hashes, then writes `upload-closed` so no further writes are accepted.

The expected chunk hashes are pinned in `index.js`. Uploads are idempotent only when the already-stored bytes exactly match the expected part. The 39,950,027-byte compressed stream is split into 20,000,000 and 19,950,027-byte values.

## Deployment notes

This source is tracked here for review and recovery. The production Worker is deployed separately from the Pages static export. Deploy source changes through the Cloudflare Worker API or an explicitly configured Workers Builds pipeline. The Pages Git integration does not deploy this Worker automatically.

After successful finalization, remove the `UPLOAD_TOKEN` secret and the temporary upload endpoints in a follow-up deployment; keep the public read and health routes.
