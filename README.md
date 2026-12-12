# Everland Time Odyssey — Full-resolution Color ASCII Fireworks

Next.js App Router experience reconstructing the supplied 688 × 474 fireworks video as a 344 × 237 color ASCII grid at 30 fps.

- 1,814 frames; 60.4667 seconds.
- 81,528 ASCII cells per frame.
- 16-color global palette derived from source-video frame samples.
- No crop: edge-clipped trails and bursts remain clipped at the original frame boundary.
- Browser playback, seek, speed, and zoom controls.
- Python converter writes the canonical EVASCII4 frame stream.

## Production status

- Cloudflare Pages build and production deployment: **successful**.
- Custom domains: both configured and Cloudflare reports them **active**.
- The KV-backed frame service is provisioned, but the two binary frame chunks have not yet been uploaded. Until that upload is complete, the player deliberately reports that frame data is unavailable rather than showing a fake animation.

## Convert
Python 3.11+ with the pinned OpenCV and NumPy versions:
```bash
python -m pip install -r tools/requirements-converter.txt
python tools/convert_fireworks.py source/fireworks.mp4 --out public/data/fireworks.ascii.z
``

## Upload frame data
Set `FIREWORKS_UPLOAD_TOKEN` in your shell, then:
```bash
python tools/upload_frames.py public/data/fireworks.ascii.z
``
The uploader splits the 39.95 MB stream into two KV-safe chunks and verifies the Worker health endpoint.

## Run
```bash
npm install
npm run dev
``

## Production
The Next.js static export is served by Cloudflare Pages. The binary frame stream is served by the separate Cloudflare Worker `everland-fireworks-data` backed by KV.
