const EXPECTED = [
  { bytes: 20000000, sha256: "1ce82f2296d7e8ba9068bd58b28247fd496208dfa38b3a5d66f356fdeffcabb2" },
  { bytes: 19950027, sha256: "bf4150ffa8eaf686f420ae7220dad9aa37e829cd25dba99a6f2d489c9fda616d" }
];

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,HEAD,POST,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
  "access-control-expose-headers": "content-length"
};
const noStore = { ...cors, "cache-control": "no-store" };
const immutable = {
  ...cors,
  "cache-control": "public, max-age=31536000, immutable",
  "content-type": "application/octet-stream"
};

async function sha256(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function authorized(request, env) {
  return Boolean(env.UPLOAD_TOKEN) &&
    request.headers.get("authorization") === "Bearer " + env.UPLOAD_TOKEN;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: noStore });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      const listed = await env.FIREWORKS_FRAMES.list({ prefix: "part-" });
      const metadata = Object.fromEntries(
        listed.keys.map((key) => [key.name, key.metadata || {}])
      );
      const part0 = metadata["part-0"] || {};
      const part1 = metadata["part-1"] || {};
      const ok =
        part0.bytes === EXPECTED[0].bytes &&
        part0.sha256 === EXPECTED[0].sha256 &&
        part1.bytes === EXPECTED[1].bytes &&
        part1.sha256 === EXPECTED[1].sha256;
      const uploadClosed = Boolean(
        await env.FIREWORKS_FRAMES.get("upload-closed")
      );

      return Response.json(
        {
          ok,
          uploadClosed,
          part0Bytes: part0.bytes || 0,
          part0Sha256: part0.sha256 || null,
          part1Bytes: part1.bytes || 0,
          part1Sha256: part1.sha256 || null
        },
        { headers: noStore }
      );
    }

    if (url.pathname.startsWith("/upload/") && request.method === "POST") {
      if (!authorized(request, env)) {
        return new Response("Unauthorized", { status: 401, headers: noStore });
      }
      if (await env.FIREWORKS_FRAMES.get("upload-closed")) {
        return new Response("Upload is finalized", { status: 410, headers: noStore });
      }

      const partText = url.pathname.slice(8);
      if (!/^[01]$/.test(partText)) {
        return new Response("Invalid part", { status: 400, headers: noStore });
      }

      const part = Number(partText);
      const expected = EXPECTED[part];
      const key = "part-" + part;
      const bytes = await request.arrayBuffer();

      if (bytes.byteLength !== expected.bytes) {
        return Response.json(
          {
            ok: false,
            error: "size_mismatch",
            bytes: bytes.byteLength,
            expected: expected.bytes
          },
          { status: 413, headers: noStore }
        );
      }

      const digest = await sha256(bytes);
      if (digest !== expected.sha256) {
        return Response.json(
          { ok: false, error: "sha256_mismatch", sha256: digest },
          { status: 422, headers: noStore }
        );
      }

      const existing = await env.FIREWORKS_FRAMES.get(key, "arrayBuffer");
      if (existing) {
        const existingSha = await sha256(existing);
        if (
          existing.byteLength === expected.bytes &&
          existingSha === expected.sha256
        ) {
          return Response.json(
            {
              ok: true,
              alreadyStored: true,
              part,
              bytes: existing.byteLength,
              sha256: existingSha
            },
            { headers: noStore }
          );
        }
        return new Response(
          "Existing part does not match expected content",
          { status: 409, headers: noStore }
        );
      }

      await env.FIREWORKS_FRAMES.put(key, bytes, {
        metadata: { bytes: bytes.byteLength, sha256: digest }
      });
      console.log(
        JSON.stringify({
          event: "frame_part_uploaded",
          part,
          bytes: bytes.byteLength,
          sha256: digest
        })
      );

      return Response.json(
        { ok: true, part, bytes: bytes.byteLength, sha256: digest },
        { headers: noStore }
      );
    }

    if (url.pathname === "/finalize" && request.method === "POST") {
      if (!authorized(request, env)) {
        return new Response("Unauthorized", { status: 401, headers: noStore });
      }
      if (await env.FIREWORKS_FRAMES.get("upload-closed")) {
        return Response.json(
          { ok: true, complete: true, alreadyClosed: true },
          { headers: noStore }
        );
      }

      const verified = [];
      for (let part = 0; part < 2; part++) {
        const value = await env.FIREWORKS_FRAMES.get(
          "part-" + part,
          "arrayBuffer"
        );
        if (!value) {
          return Response.json(
            { ok: false, complete: false, error: "part_missing", part },
            { status: 409, headers: noStore }
          );
        }

        const digest = await sha256(value);
        const expected = EXPECTED[part];
        if (
          value.byteLength !== expected.bytes ||
          digest !== expected.sha256
        ) {
          return Response.json(
            {
              ok: false,
              complete: false,
              error: "stored_part_mismatch",
              part,
              bytes: value.byteLength,
              sha256: digest
            },
            { status: 422, headers: noStore }
          );
        }

        verified.push({ part, bytes: value.byteLength, sha256: digest });
      }

      await env.FIREWORKS_FRAMES.put("upload-closed", "true", {
        metadata: { finalizedAt: new Date().toISOString(), parts: 2 }
      });
      console.log(
        JSON.stringify({ event: "frame_stream_finalized", parts: verified })
      );

      return Response.json(
        { ok: true, complete: true, parts: verified },
        { headers: noStore }
      );
    }

    const match = url.pathname.match(/^\/data\/([01])$/);
    if (match && (request.method === "GET" || request.method === "HEAD")) {
      const part = await env.FIREWORKS_FRAMES.get(
        "part-" + match[1],
        "arrayBuffer"
      );
      if (!part) {
        return new Response("Not found", { status: 404, headers: noStore });
      }

      const headers = new Headers(immutable);
      headers.set("content-length", String(part.byteLength));
      return new Response(request.method === "HEAD" ? null : part, { headers });
    }

    return new Response("Not found", { status: 404, headers: noStore });
  }
};
