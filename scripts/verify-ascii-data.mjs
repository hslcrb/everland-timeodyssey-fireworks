import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import path from "node:path";

const dataDirectory = path.resolve("public/data");
const manifest = JSON.parse(await readFile(path.join(dataDirectory, "manifest.json"), "utf8"));
assert.equal(manifest.schema, 1, "Unsupported manifest schema");
assert.equal(manifest.encoding, "gzip+base64+xor-previous-frame", "Unexpected data encoding");
assert.ok(Array.isArray(manifest.chunks) && manifest.chunks.length > 0, "No data chunks listed");

const encoded = (await Promise.all(manifest.chunks.map((name) => readFile(path.join(dataDirectory, name), "utf8")))).join("");
const compressed = Buffer.from(encoded, "base64");
assert.equal(compressed.byteLength, manifest.compressedBytes, "Compressed byte length mismatch");
assert.equal(createHash("sha256").update(compressed).digest("hex"), manifest.sha256, "SHA-256 mismatch");

const raw = gunzipSync(compressed);
const headerLength = raw.readUInt32BE(0);
const header = JSON.parse(raw.subarray(4, 4 + headerLength).toString("utf8"));
assert.equal(header.magic, "FWASCII1D");
assert.equal(header.encoding, "xor-previous-frame");
assert.equal(header.width, 32);
assert.equal(header.height, 13);
assert.equal(header.fps, 30);
assert.equal(header.frames, 1814);
assert.equal(header.sourceWidth, 688);
assert.equal(header.sourceHeight, 474);
assert.equal(header.glyphs.length, 16);
assert.equal(header.palette.length, 16);
assert.equal(raw.byteLength - 4 - headerLength, header.width * header.height * header.frames, "Frame payload length mismatch");

// Decode the complete XOR stream and ensure every frame is reconstructible.
const cells = header.width * header.height;
const deltas = raw.subarray(4 + headerLength);
const previous = new Uint8Array(cells);
for (let frame = 0; frame < header.frames; frame += 1) {
  const offset = frame * cells;
  for (let cell = 0; cell < cells; cell += 1) previous[cell] ^= deltas[offset + cell];
}

console.log(`ASCII data verified: ${header.frames} frames · ${header.fps}fps · ${header.width}×${header.height} · ${compressed.byteLength.toLocaleString()} compressed bytes`);