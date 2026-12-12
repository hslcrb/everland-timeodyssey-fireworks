#!/usr/bin/env python3
"""Reproduce the EVASCII4 full-frame color stream from the supplied source MP4."""
from __future__ import annotations
import argparse, hashlib, json, struct, zlib
from pathlib import Path
import cv2
import numpy as np

CHARS = " .,:;!+*ox%#@MW$"
PALETTE = np.array([
    [0, 0, 0], [133, 129, 171], [25, 12, 15], [238, 198, 188],
    [239, 104, 157], [146, 100, 96], [45, 24, 27], [97, 41, 51],
    [63, 42, 44], [215, 57, 102], [221, 167, 147], [188, 128, 117],
    [142, 56, 74], [97, 74, 76], [246, 236, 233], [7, 3, 5],
], dtype=np.uint8)

def make_lut() -> np.ndarray:
    grid = np.stack(np.meshgrid(
        np.arange(32) * 8 + 4,
        np.arange(32) * 8 + 4,
        np.arange(32) * 8 + 4,
        indexing="ij",
    ), axis=-1).reshape(-1, 3).astype(np.int16)
    palette = PALETTE.astype(np.int16)
    lut = np.empty(len(grid), dtype=np.uint8)
    for start in range(0, len(grid), 512):
        part = grid[start:start + 512]
        distance = ((part[:, None, :] - palette[None, :, :]) ** 2).sum(axis=2)
        lut[start:start + len(part)] = distance.argmin(axis=1).astype(np.uint8)
    return lut.reshape(32, 32, 32)

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("video", type=Path)
    parser.add_argument("--out", type=Path, default=Path("public/data/fireworks.ascii.z"))
    parser.add_argument("--width", type=int, default=344)
    parser.add_argument("--height", type=int, default=237)
    parser.add_argument("--fps", type=float, default=30)
    args = parser.parse_args()

    cap = cv2.VideoCapture(str(args.video))
    if not cap.isOpened():
        raise SystemExit(f"Cannot open video: {args.video}")
    source_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    source_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    source_fps = float(cap.get(cv2.CAP_PROP_FPS))
    expected_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if abs(source_fps - args.fps) > 0.001:
        raise SystemExit(f"Expected {args.fps:g} fps source; got {source_fps:g}. Resample explicitly first.")
    if source_width != 688 or source_height != 474:
        raise SystemExit(f"Expected 688x474 source; got {source_width}x{source_height}.")

    lut = make_lut()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    header = struct.pack("<8sHHIfHH", b"EVASCII4", args.width, args.height, expected_frames,
                         args.fps, len(CHARS), len(PALETTE))
    compressor = zlib.compressobj(9)
    count = 0

    with args.out.open("wb") as output:
        output.write(header)
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            small = cv2.resize(bgr, (args.width, args.height), interpolation=cv2.INTER_AREA)
            rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            luminance = np.clip(np.power(gray.astype(np.float32) / 255.0, 0.82) * 255.0, 0, 255)
            glyph = np.rint(luminance * 15.0 / 255.0).astype(np.uint8)
            color = lut[rgb[:, :, 0] >> 3, rgb[:, :, 1] >> 3, rgb[:, :, 2] >> 3]
            packed = ((glyph << 4) | color).astype(np.uint8)
            output.write(compressor.compress(packed.tobytes()))
            count += 1
            if count % 300 == 0:
                print(f"{count}/{expected_frames} frames", flush=True)
        output.write(compressor.flush())
    cap.release()

    if count != expected_frames:
        raise SystemExit(f"Frame count mismatch: expected {expected_frames}, wrote {count}")
    total_bytes = args.out.stat().st_size
    stream_sha256 = hashlib.sha256(args.out.read_bytes()).hexdigest()
    metadata = {
        "format": "EVASCII4", "source": args.video.name,
        "sourceWidth": source_width, "sourceHeight": source_height, "sourceFps": source_fps,
        "width": args.width, "height": args.height, "frames": count, "fps": args.fps,
        "duration": count / args.fps, "characters": CHARS, "palette": PALETTE.tolist(),
        "frameBytes": args.width * args.height,
        "rawFrameBytes": args.width * args.height * count,
        "compressedBytes": total_bytes - 24, "totalBytes": total_bytes,
        "sha256": stream_sha256,
        "colorQuantization": "global-kmeans-16",
        "encoding": "one byte per cell: high nibble ASCII glyph index, low nibble palette index",
    }
    args.out.with_suffix(".json").write_text(json.dumps(metadata, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({k: v for k, v in metadata.items() if k != "palette"}, indent=2))

if __name__ == "__main__":
    main()
