# Everland Time Odyssey — Full-resolution Color ASCII Fireworks

Next.js App Router static export served by Cloudflare Pages, with a KV-backed Cloudflare Worker for the binary frame stream.

- Source video: 688 × 474, 30 fps, 1,814 frames, 60.4667 seconds.
- ASCII output: 344 × 237 cells per frame (81,528 cells/frame).
- Binary stream: 39,950,027 bytes; raw decompressed data: 147,891,792 bytes.
- Full-stream SHA-256: `3d98778d7e8e39e9e629a1bd97c7a90473627ab5be292d198ac7009f46f40560`.
- No crop: edge-clipped trails and bursts remain clipped at the original frame boundary.
- Browser playback verifies stream SHA-256, header, decompressed size and supports seek/speed/zoom.

## Production

- Cloudflare Pages: `everland-timeodyssey-fireworks-web`, GitHub `main`, Next.js static export to `out/`.
- Domains: `fireworks.everland.rhee.life` and `타임오디세이.rhee.life`.
- Data Worker: `everland-fireworks-data` at `fireworks-data.everland.rhee.life`.
- KV namespace: `everland-timeodyssey-fireworks-frames`.

The 39.95 MB EVASCII4 stream is intentionally not committed to Git. It is split into two KV values and served by the data Worker. Until both values are present and checksum-verified, the player shows an explicit data-unavailable message rather than pretending playback works.

## Convert

Python 3.11+ with the pinned OpenCV and NumPy versions:

```bash
python -m pip install -r tools/requirements-converter.txt
python tools/convert_fireworks.py source/fireworks.mp4 --out public/data/fireworks.ascii.z
```

## Upload

A temporary, unlinked, no-index upload page is deployed at `/upload/`. It requires a short-lived token in the URL fragment and a locally selected EVASCII4 file. It validates the whole stream and both chunks before uploading, then asks the Worker to verify both stored KV values.

The uploader token is never stored in Git. After the data is uploaded and verified, rotate/remove the upload secret and disable the upload routes.
