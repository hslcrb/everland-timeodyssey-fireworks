# EVASCII4 frame format

- Header: 24 bytes, little-endian `<8sHHIfHH`.
- Magic: `EVASCII4`.
- Header fields: magic (8 bytes), width (u16), height (u16), frame count (u32), FPS (f32), glyph count (u16), palette count (u16).
- Payload: zlib/deflate stream; decompressed payload contains exactly `frames × width × height` bytes.
- Each cell is one byte: high nibble = ASCII glyph index; low nibble = global 16-color palette index.
- Glyph ramp: ` .,:;!+*ox%#@MW$`.
- Logical frame grid: 344 × 237 cells, matching the 688:474 source aspect ratio.
- Original frame boundaries are retained; fireworks crossing the source edges remain clipped by the original frame boundary.
- Production storage: two 20,000,000-byte-or-smaller chunks in Cloudflare KV, served by `fireworks-data.everland.rhee.life`.
