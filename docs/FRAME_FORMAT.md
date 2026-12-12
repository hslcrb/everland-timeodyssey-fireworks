# EVASCII4 frame format

- 24-byte little-endian header: magic (8 bytes), width (u16), height (u16), frame count (u32), FPS (f32), glyph count (u16), palette count (u16).
- Header magic: `EVASCII4`.
- Remaining bytes: zlib/deflate stream.
- Decompressed stream: exactly `frames × width × height` bytes.
- Each byte: high nibble = ASCII glyph index; low nibble = 16-color palette index.
- Character grid: 344 × 237, full 688:474 source aspect ratio. No cropping.
