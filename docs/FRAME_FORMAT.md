# FWASCII1D frame format

## Container
- GZIP-compressed byte stream.
- SHA-256: `77a836e1b961e4e41cf2f2746b74677cb90e0a087b8138db5b3ee68d0be8383a`.
- Compressed size: 139,951 bytes.
- Base64 representation: 186,604 characters, split into six static text chunks (five 32,000-character chunks and one 26,604-character chunk).

## Decompressed payload
1. Four-byte unsigned big-endian JSON header length.
2. UTF-8 JSON header with magic `FWASCII1D`, dimensions, FPS, frame count, duration, 16-colour palette, glyph ramp and encoding identifiers.
3. Frame payload: exactly `32 × 13 × 1,814 = 754,624` bytes.

## Cell encoding
- One byte per cell.
- High nibble: palette index (0–15).
- Low nibble: glyph index (0–15).
- Glyph ramp: ` .,:;+=*ox%#@&$W`.

## Frame delta encoding
- Frame 0 is stored directly.
- Every later frame is XOR-delta encoded against the immediately preceding decoded frame.
- Playback reconstructs each frame in sequence by XORing the next delta into a persistent 416-byte previous-frame buffer.

## Source treatment
- Source: 688 × 474 at 30fps, 1,814 frames.
- Every source frame is processed; no frame skipping.
- The entire source frame is resized to 32 × 13 without cropping. Any content already clipped by the source frame boundary remains represented at the corresponding ASCII edge.
