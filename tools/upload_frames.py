#!/usr/bin/env python3
"""Upload and checksum-verify the EVASCII4 stream in Cloudflare KV."""
from __future__ import annotations
import argparse, hashlib, json, os, urllib.request
from pathlib import Path

PART_BYTES = 20_000_000

def request_json(url: str, *, data: bytes | None = None, token: str | None = None):
    headers = {"Content-Type": "application/octet-stream"} if data is not None else {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=180) as response:
        return json.loads(response.read())

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("stream", type=Path, nargs="?", default=Path("public/data/fireworks.ascii.z"))
    parser.add_argument("--endpoint", default="https://fireworks-data.everland.rhee.life")
    parser.add_argument("--token", default=os.environ.get("FIREWORKS_UPLOAD_TOKEN"))
    args = parser.parse_args()

    if not args.token:
        raise SystemExit("Set FIREWORKS_UPLOAD_TOKEN or pass --token.")
    data = args.stream.read_bytes()
    if data[:8] != b"EVASCII4":
        raise SystemExit("Not an EVASCII4 stream.")

    stream_sha = hashlib.sha256(data).hexdigest()
    parts = [data[i:i + PART_BYTES] for i in range(0, len(data), PART_BYTES)]
    if len(parts) != 2:
        raise SystemExit(f"Expected exactly two KV parts; got {len(parts)}.")

    expected = {}
    for index, part in enumerate(parts):
        part_sha = hashlib.sha256(part).hexdigest()
        result = request_json(
            f"{args.endpoint.rstrip('/')}/upload/{index}",
            data=part,
            token=args.token,
        )
        if not result.get("ok") or result.get("sha256") != part_sha or result.get("bytes") != len(part):
            raise SystemExit(f"Part {index} checksum/size mismatch: {result}")
        expected[f"part{index}Bytes"] = len(part)
        expected[f"part{index}Sha256"] = part_sha
        print(json.dumps(result))

    health = request_json(f"{args.endpoint.rstrip('/')}/health")
    if not health.get("ok"):
        raise SystemExit(f"Worker health check failed: {health}")
    for key, value in expected.items():
        if health.get(key) != value:
            raise SystemExit(f"Health mismatch for {key}: expected {value}, got {health.get(key)}")
    print(json.dumps({"upload":"verified","streamBytes":len(data),"streamSha256":stream_sha,"health":health}, indent=2))

if __name__ == "__main__":
    main()
