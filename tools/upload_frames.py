#!/usr/bin/env python3
"""Upload the generated EVASCII4 stream to the Cloudflare KV-backed data Worker."""
from __future__ import annotations
import argparse, os, urllib.request, json
from pathlib import Path

PART_BYTES = 20_000_000

def main():
    p=argparse.ArgumentParser()
    p.add_argument("stream",type=Path,nargs="?",default=Path("public/data/fireworks.ascii.z"))
    p.add_argument("--endpoint",default="https://fireworks-data.everland.rhee.life")
    p.add_argument("--token",default=os.environ.get("FIREWORKS_UPLOAD_TOKEN"))
    a=p.parse_args()
    if not a.token:
        raise SystemExit("Set FIREWORKS_UPLOAD_TOKEN or pass --token.")
    data=a.stream.read_bytes()
    if data[:8] != b"EVASCII4":
        raise SystemExit("Not an EVASCII4 stream.")
    parts=[data[i:i+PART_BYTES] for i in range(0,len(data),PART_BYTES)]
    if len(parts)>2:
        raise SystemExit(f"Expected at most two KV parts; got {len(parts)}.")
    for index,part in enumerate(parts):
        req=urllib.request.Request(
            f"{a.endpoint.rstrip('/')}/upload/{index}",
            data=part,
            headers={"Authorization":f"Bearer {a.token}","Content-Type":"application/octet-stream"},
            method="POST",
        )
        with urllib.request.urlopen(req,timeout=180) as response:
            result=json.loads(response.read())
            print(json.dumps(result))
    with urllib.request.urlopen(f"{a.endpoint.rstrip('/')}/health",timeout=30) as response:
        print("Health:",response.read().decode())

if __name__=="__main__":
    main()
