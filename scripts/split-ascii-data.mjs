import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const input = process.argv[2] ?? "public/data/fireworks-ascii.gz";
const outputDirectory = process.argv[3] ?? "public/data";
const chunkSize = 32_000;
const bytes = await readFile(input);
const encoded = bytes.toString("base64");
const chunks = [];

await mkdir(outputDirectory, { recursive: true });
const oldChunks = (await readdir(outputDirectory)).filter((name) => /^frames-\d{2}\.txt$/.test(name));
await Promise.all(oldChunks.map((name) => rm(path.join(outputDirectory, name), { force: true })));
for (let offset = 0, index = 0; offset < encoded.length; offset += chunkSize, index += 1) {
  const name = `frames-${String(index).padStart(2, "0")}.txt`;
  chunks.push(name);
  await writeFile(path.join(outputDirectory, name), encoded.slice(offset, offset + chunkSize), "utf8");
}

const manifest = {
  schema: 1,
  encoding: "gzip+base64+xor-previous-frame",
  sha256: createHash("sha256").update(bytes).digest("hex"),
  compressedBytes: bytes.byteLength,
  base64Characters: encoded.length,
  chunkCharacters: chunkSize,
  chunks,
};
await writeFile(path.join(outputDirectory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ ...manifest, chunkCount: chunks.length }, null, 2));