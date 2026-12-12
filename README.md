# Everland Time Odyssey — Full-resolution Color ASCII Fireworks

Next.js App Router experience reconstructing the supplied 688 × 474 fireworks video as a 344 × 237 color ASCII grid at 30 fps.

- 1,814 frames; 60.4667 seconds.
- 81,528 ASCII cells per frame; no crop, thumbnail, or logical-resolution reduction.
- Original edge clipping is preserved.
- Browser playback, seek, speed, and zoom controls.
- Python/FFmpeg converter is the canonical frame pipeline.

## Convert
Python 3.11+, FFmpeg/ffprobe, OpenCV, NumPy:
`python tools/convert_fireworks.py /path/to/source.mp4 --out public/data/fireworks.ascii.z`

## Run
`npm install && npm run dev`

## Build
`npm run build` creates static export in `out/` for Cloudflare Pages.
