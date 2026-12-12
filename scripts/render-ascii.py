#!/usr/bin/env python3
"""Render every source-video frame into compact, full-colour ASCII cell data.

The complete source frame is downsampled without cropping. Each 32x13 frame is
stored as a 4-bit palette index + 4-bit glyph index. Frames after the first are
XOR deltas from the preceding frame, then the complete stream is gzip-compressed.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np

WIDTH = 32
HEIGHT = 13
GLYPHS = " .,:;+=*ox%#@&$W"
PALETTE = np.array(
    [
        [0, 0, 0],          # black sky
        [36, 34, 42],       # dark smoke
        [116, 111, 120],    # grey smoke
        [255, 255, 255],    # white sparks
        [255, 244, 218],    # warm white
        [255, 225, 115],    # pale yellow
        [255, 185, 65],     # gold
        [255, 125, 35],     # orange
        [245, 48, 42],      # red
        [170, 24, 48],      # deep red
        [255, 88, 145],     # pink
        [224, 45, 190],     # magenta
        [145, 68, 220],     # violet
        [68, 118, 255],     # blue
        [62, 220, 250],     # cyan
        [92, 230, 145],     # green
    ],
    dtype=np.uint8,
)


def render(source: Path, output: Path) -> dict[str, object]:
    capture = cv2.VideoCapture(str(source))
    if not capture.isOpened():
        raise RuntimeError(f"Cannot open source video: {source}")

    source_width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH))
    source_height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = float(capture.get(cv2.CAP_PROP_FPS) or 30.0)
    frames: list[bytes] = []
    previous: np.ndarray | None = None

    # Work in Lab for perceptually more useful nearest-palette selection.
    palette_bgr = PALETTE[:, ::-1].reshape(1, -1, 3)
    palette_lab = cv2.cvtColor(palette_bgr, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)

    while True:
        ok, frame_bgr = capture.read()
        if not ok:
            break
        # Resize the entire frame. No crop: the original left/right/top/bottom
        # edge clipping remains represented in the first/last ASCII columns.
        small_bgr = cv2.resize(frame_bgr, (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA)
        small_rgb = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2RGB)
        luminance = (
            0.2126 * small_rgb[:, :, 0].astype(np.float32)
            + 0.7152 * small_rgb[:, :, 1].astype(np.float32)
            + 0.0722 * small_rgb[:, :, 2].astype(np.float32)
        )
        lifted = np.clip((luminance / 255.0) ** 0.76 * 255.0, 0, 255)
        glyph_index = np.rint(lifted / 255.0 * 15.0).astype(np.uint8)

        pixels_lab = cv2.cvtColor(small_bgr, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
        distances = ((pixels_lab[:, None, :] - palette_lab[None, :, :]) ** 2).sum(axis=2)
        colour_index = np.argmin(distances, axis=1).astype(np.uint8).reshape(HEIGHT, WIDTH)

        current = ((colour_index << 4) | glyph_index).reshape(-1)
        delta = current if previous is None else np.bitwise_xor(current, previous)
        frames.append(delta.tobytes())
        previous = current.copy()

    capture.release()
    if not frames:
        raise RuntimeError("The source video contains no readable frames.")

    metadata = {
        "magic": "FWASCII1D",
        "width": WIDTH,
        "height": HEIGHT,
        "fps": fps,
        "frames": len(frames),
        "duration": len(frames) / fps,
        "sourceWidth": source_width,
        "sourceHeight": source_height,
        "palette": PALETTE.tolist(),
        "glyphs": GLYPHS,
        "encoding": "xor-previous-frame",
        "cellEncoding": "high-nibble-palette-low-nibble-glyph",
    }
    header = json.dumps(metadata, separators=(",", ":")).encode("utf-8")
    raw = len(header).to_bytes(4, "big") + header + b"".join(frames)
    compressed = gzip.compress(raw, compresslevel=9, mtime=0)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(compressed)

    result = {
        **metadata,
        "rawBytes": len(raw),
        "compressedBytes": len(compressed),
        "sha256": hashlib.sha256(compressed).hexdigest(),
        "output": str(output),
    }
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Source MP4 file")
    parser.add_argument("--output", "--out", dest="output", type=Path, default=Path("public/data/fireworks-ascii.gz"))
    args = parser.parse_args()
    print(json.dumps(render(args.source, args.output), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()