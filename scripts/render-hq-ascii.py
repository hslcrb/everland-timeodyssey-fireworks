#!/usr/bin/env python3
"""Render all source frames as high-density, 256-colour ASCII cells.

FWHQ2 stores two bytes per cell (glyph index, palette index). Frame 0 is
absolute; later frames are XOR deltas from the preceding decoded frame.
The stream is gzip-compressed with mtime=0 for reproducible hashes.
"""
from __future__ import annotations
import argparse, gzip, hashlib, json, struct
from pathlib import Path
import cv2
import numpy as np

GLYPHS = " .'\x60^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$"
WIDTH, HEIGHT = 172, 79

def build_palette(video: Path, width: int, height: int, frames: int, seed: int = 20261212):
    cap=cv2.VideoCapture(str(video))
    samples=[]
    i=0
    while True:
        ok,frame=cap.read()
        if not ok: break
        if i % 4 == 0:
            small=cv2.resize(frame,(width,height),interpolation=cv2.INTER_AREA)
            rgb=cv2.cvtColor(small,cv2.COLOR_BGR2RGB).reshape(-1,3)
            samples.append(rgb[::3])
        i+=1
    cap.release()
    if not samples: raise RuntimeError("No decodable source frames")
    pixels=np.concatenate(samples).astype(np.float32)
    rng=np.random.default_rng(seed)
    if len(pixels)>250000: pixels=pixels[rng.choice(len(pixels),250000,replace=False)]
    criteria=(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,22,0.7)
    _,_,centers=cv2.kmeans(pixels,256,None,criteria,2,cv2.KMEANS_PP_CENTERS)
    return np.clip(np.rint(centers),0,255).astype(np.uint8)

def render(video: Path, output: Path, width: int=WIDTH, height: int=HEIGHT):
    cap=cv2.VideoCapture(str(video))
    if not cap.isOpened(): raise RuntimeError(f"Cannot open {video}")
    sw=int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); sh=int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps=float(cap.get(cv2.CAP_PROP_FPS) or 30.0); expected=int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    palette=build_palette(video,width,height,expected)
    levels=np.arange(32,dtype=np.uint8)*8+4
    r,g,b=np.meshgrid(levels,levels,levels,indexing="ij")
    cube=np.stack([r,g,b],axis=-1).reshape(-1,3).astype(np.int16)
    p=palette.astype(np.int16)
    d=0.299*(cube[:,None,0]-p[None,:,0])**2+0.587*(cube[:,None,1]-p[None,:,1])**2+0.114*(cube[:,None,2]-p[None,:,2])**2
    lut=np.argmin(d,axis=1).astype(np.uint8).reshape(32,32,32)
    cells=width*height; frame_bytes=cells*2; previous=None; deltas=bytearray(); count=0
    while True:
        ok,frame=cap.read()
        if not ok: break
        small=cv2.resize(frame,(width,height),interpolation=cv2.INTER_AREA)
        rgb=cv2.cvtColor(small,cv2.COLOR_BGR2RGB)
        f=rgb.astype(np.float32)
        lum=0.2126*f[:,:,0]+0.7152*f[:,:,1]+0.0722*f[:,:,2]
        shaped=np.clip((np.clip(lum/255,0,1)**0.68)*1.035,0,1)
        gi=np.rint(shaped*(len(GLYPHS)-1)).astype(np.uint8)
        gray=cv2.cvtColor(small,cv2.COLOR_BGR2GRAY)
        gx=cv2.Sobel(gray,cv2.CV_32F,1,0,ksize=3); gy=cv2.Sobel(gray,cv2.CV_32F,0,1,ksize=3)
        mag=cv2.magnitude(gx,gy); angle=(np.arctan2(gy,gx)+np.pi)%np.pi
        directional=np.zeros_like(gi)
        directional[(angle<np.pi/8)|(angle>=7*np.pi/8)]=GLYPHS.index("-")
        directional[(angle>=np.pi/8)&(angle<3*np.pi/8)]=GLYPHS.index("/")
        directional[(angle>=3*np.pi/8)&(angle<5*np.pi/8)]=GLYPHS.index("|")
        directional[(angle>=5*np.pi/8)&(angle<7*np.pi/8)]=GLYPHS.index("\\")
        mask=(mag>54)&(gi>2)&(gi<len(GLYPHS)-3); gi[mask]=directional[mask]
        ci=lut[rgb[:,:,0]>>3,rgb[:,:,1]>>3,rgb[:,:,2]>>3]
        current=np.stack([gi,ci],axis=-1).reshape(-1)
        delta=current if previous is None else np.bitwise_xor(current,previous)
        deltas.extend(delta.tobytes()); previous=current.copy(); count+=1
    cap.release()
    if count!=expected: raise RuntimeError(f"Frame count mismatch: {count} != {expected}")
    header={"magic":"FWHQ2","source":video.name,"sourceWidth":sw,"sourceHeight":sh,"sourceFps":fps,
            "width":width,"height":height,"frames":count,"fps":fps,"duration":count/fps,
            "glyphs":GLYPHS,"palette":palette.tolist(),"colorDepth":256,
            "cellEncoding":"glyph-index-byte+palette-index-byte","frameEncoding":"xor-previous-frame",
            "renderer":"global-kmeans-256+perceptual-luminance+edge-direction"}
    hb=json.dumps(header,separators=(",",":")).encode()
    raw=struct.pack(">I",len(hb))+hb+bytes(deltas)
    compressed=gzip.compress(raw,compresslevel=9,mtime=0)
    output.parent.mkdir(parents=True,exist_ok=True); output.write_bytes(compressed)
    return {"frames":count,"width":width,"height":height,"cellsPerFrame":cells,
            "glyphs":len(GLYPHS),"palette":256,"rawBytes":len(raw),"compressedBytes":len(compressed),
            "sha256":hashlib.sha256(compressed).hexdigest(),"output":str(output)}

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source",type=Path); ap.add_argument("--output","--out",dest="output",type=Path,default=Path("public/data/fireworks-hq.fwhq.gz"))
    ap.add_argument("--width",type=int,default=WIDTH); ap.add_argument("--height",type=int,default=HEIGHT)
    a=ap.parse_args(); print(json.dumps(render(a.source,a.output,a.width,a.height),ensure_ascii=False,indent=2))
if __name__=="__main__": main()
