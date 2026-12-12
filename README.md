# Everland Time Odyssey — Full-resolution Color ASCII Fireworks

Next.js App Router experience reconstructing the supplied 688 × 474 fireworks video as a 344 × 237 color ASCII grid at 30 fps.

- 1,814 frames; 60.4667 seconds.
- 81,528 ASCII cells per frame; no crop, thumbnail, or logical-resolution reduction.
- Original edge clipping is preserved.
- Browser playback, seek, speed, and zoom controls.
- Python/FFmpeg converter is the canonical frame pipeline.

## Convert and install the frame stream

The 41 MB compressed EVASCII4 frame stream is generated from the source MP4 and is intentionally kept out of this source-only Git commit. Put the original video at `source/fireworks.mp4`, then run:

```bash
python tools/convert_fireworks.py source/fireworks.mp4 --out public/data/fireworks.ascii.z
npm install
npm run dev
```

The converter writes both `public/data/fireworks.ascii.z` and `public/data/fireworks.ascii.json`. The JSON metadata is tracked; the generated binary stream must be added to the deployment branch before the site can play. Do not replace it with a thumbnail or a lower-resolution preview.

## Build

`npm run build` creates a Next.js static export in `out/` for Cloudflare Pages.

## Production domains

- `fireworks.everland.rhee.life`
- `타임오디세이.rhee.life`

The Pages project and custom-domain bindings are not yet provisioned. They must be created after the binary frame stream is present and a production build has been verified.
