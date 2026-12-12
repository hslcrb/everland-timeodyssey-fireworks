import { createHash } from "node:crypto";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import path from "node:path";

const root = process.cwd();
const sourceDir = path.join(root, "assets/hq-source");
const expected = {
  base64Characters: 18943792,
  bytes: 14207842,
  sha256: "3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560",
  width: 172,
  height: 79,
  frames: 1814,
  fps: 30,
};
const names = (await readdir(sourceDir)).filter((name) => /^part-\d{3}\.b64$/.test(name)).sort();
if (names.length !== 26) throw new Error(`Expected 26 HQ payload chunks, found ${names.length}`);
const base64 = (await Promise.all(names.map((name) => readFile(path.join(sourceDir, name), "utf8")))).join("");
if (base64.length !== expected.base64Characters) throw new Error(`Base64 length mismatch: ${base64.length}`);
const binary = Buffer.from(base64, "base64");
if (binary.length !== expected.bytes) throw new Error(`Binary size mismatch: ${binary.length}`);
const sha256 = createHash("sha256").update(binary).digest("hex");
if (sha256 !== expected.sha256) throw new Error(`HQ SHA-256 mismatch: ${sha256}`);
if (binary[0] !== 0x1f || binary[1] !== 0x8b || binary[2] !== 0x08) throw new Error("HQ source is not a gzip stream");
const raw = gunzipSync(binary);
const headerLength = raw.readUInt32BE(0);
const header = JSON.parse(raw.subarray(4, 4 + headerLength).toString("utf8"));
if (header.magic !== "FWHQ2" || header.width !== expected.width || header.height !== expected.height || header.frames !== expected.frames || header.fps !== expected.fps) {
  throw new Error("FWHQ2 header does not match expected source metadata");
}
const frameBytes = header.width * header.height * 2;
const payloadBytes = raw.length - 4 - headerLength;
if (payloadBytes !== frameBytes * header.frames) throw new Error(`Frame payload mismatch: ${payloadBytes}`);
const publicDir = path.join(root, "public/data");
await mkdir(publicDir, { recursive: true });
const output = path.join(publicDir, "fireworks-hq.bin");
await writeFile(output, binary);
await writeFile(path.join(publicDir, "fireworks-hq.json"), JSON.stringify({
  format: "FWHQ2",
  width: header.width,
  height: header.height,
  frames: header.frames,
  fps: header.fps,
  duration: header.duration,
  glyphs: header.glyphs,
  palette: header.palette,
  bytes: binary.length,
  sha256,
}, null, 2));
console.log(JSON.stringify({ output: "public/data/fireworks-hq.bin", ...expected, payloadBytes, palette: header.palette.length, glyphs: header.glyphs.length }, null, 2));
