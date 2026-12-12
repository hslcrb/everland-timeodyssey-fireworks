#!/usr/bin/env python3
"""Convert the entire source video to a 344x237 color ASCII frame stream."""
import argparse,json,struct,zlib,subprocess
from pathlib import Path
import cv2,numpy as np
CHARS=" .,:;!|iIl1tfjr"
def main():
 p=argparse.ArgumentParser();p.add_argument('video',type=Path);p.add_argument('--out',type=Path,default=Path('public/data/fireworks.ascii.z'));p.add_argument('--width',type=int,default=344);p.add_argument('--height',type=int,default=237);p.add_argument('--fps',type=float,default=30);a=p.parse_args()
 info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','json',str(a.video)],text=True))['streams'][0];total=round(float(info['duration'])*a.fps)
 cmd=['ffmpeg','-v','error','-i',str(a.video),'-map','0:v:0','-vf',f'fps={a.fps},scale={a.width}:{a.height}:flags=area','-f','rawvideo','-pix_fmt','rgb24','-']
 ff=subprocess.Popen(cmd,stdout=subprocess.PIPE);a.out.parent.mkdir(parents=True,exist_ok=True)
 palette=np.array([[0,0,0],[32,32,64],[48,80,160],[64,180,255],[120,40,180],[210,50,180],[255,80,120],[220,30,30],[255,110,20],[255,190,40],[255,245,130],[80,180,100],[40,220,190],[180,180,190],[245,220,220],[255,255,255]],dtype=np.uint8)
 grid=np.indices((64,64,64),dtype=np.int16).reshape(3,-1).T*4+2
 lut=(((grid[:,None,:]-palette[None,:,:].astype(np.int16))**2).sum(axis=2)).argmin(axis=1).astype(np.uint8).reshape(64,64,64)
 header=struct.pack('<8sHHIfHH',b'EVASCII4',a.width,a.height,total,a.fps,len(CHARS),16);co=zlib.compressobj(3);out=bytearray(header);n=0
 for i in range(total):
  b=ff.stdout.read(a.width*a.height*3)
  if len(b)!=a.width*a.height*3:break
  rgb=np.frombuffer(b,np.uint8).reshape(a.height,a.width,3);gray=cv2.GaussianBlur(cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY),(3,3),.45)
  glyph=np.rint((255-gray.astype(np.float32))*(len(CHARS)-1)/255).clip(0,len(CHARS)-1).astype(np.uint8)
  color=lut[rgb[:,:,0]>>2,rgb[:,:,1]>>2,rgb[:,:,2]>>2];out.extend(co.compress(((glyph<<4)|color).astype(np.uint8).tobytes()));n+=1
  if i%300==0:print(f'{i}/{total} frames',flush=True)
 ff.stdout.close();ff.wait();out.extend(co.flush());a.out.write_bytes(out)
 meta={'format':'EVASCII4','source':a.video.name,'sourceWidth':688,'sourceHeight':474,'sourceFps':30,'width':a.width,'height':a.height,'frames':n,'fps':a.fps,'duration':n/a.fps,'characters':CHARS,'palette':palette.tolist(),'frameBytes':a.width*a.height,'compressedBytes':len(out)-24,'totalBytes':len(out)}
 a.out.with_suffix('.json').write_text(json.dumps(meta,separators=(',',':')));print(json.dumps({k:v for k,v in meta.items() if k!='palette'},indent=2))
if __name__=='__main__':main()
