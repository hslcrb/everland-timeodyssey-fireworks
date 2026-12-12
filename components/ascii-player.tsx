"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Header = {
  magic: string;
  width: number;
  height: number;
  fps: number;
  frames: number;
  duration: number;
  glyphs: string;
  palette: number[][];
  frameEncoding: string;
};
type Animation = { header: Header; frames: Uint8Array };

const EXPECTED_SHA256 = "3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560";
const CELL_WIDTH = 9.3;
const CELL_HEIGHT = 14;
const FONT = '13px "Cascadia Mono", "DejaVu Sans Mono", Consolas, monospace';

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainder = Math.floor(safe % 60);
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

async function loadAnimation(): Promise<Animation> {
  const response = await fetch("/data/fireworks-hq.bin", { cache: "force-cache" });
  if (!response.ok) throw new Error("HQ ASCII 원본 데이터를 불러오지 못했습니다.");
  const compressed = await response.arrayBuffer();
  if (compressed.byteLength !== 14207842) throw new Error("HQ 데이터 크기가 일치하지 않습니다.");
  const digest = await crypto.subtle.digest("SHA-256", compressed);
  const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (actual !== EXPECTED_SHA256) throw new Error("HQ ASCII SHA-256 검증에 실패했습니다.");
  if (!("DecompressionStream" in globalThis)) throw new Error("이 브라우저는 GZIP 압축 해제를 지원하지 않습니다.");

  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const headerLength = view.getUint32(0, false);
  const header = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + headerLength))) as Header;
  if (header.magic !== "FWHQ2" || header.frameEncoding !== "xor-previous-frame") {
    throw new Error("지원하지 않는 HQ ASCII 프레임 형식입니다.");
  }
  if (header.width !== 172 || header.height !== 79 || header.frames !== 1814 || header.fps !== 30) {
    throw new Error("HQ ASCII 프레임 규격 검증에 실패했습니다.");
  }
  if (header.palette.length !== 256 || header.glyphs.length < 64) {
    throw new Error("HQ ASCII 팔레트 또는 글리프 데이터가 손상되었습니다.");
  }

  const cells = header.width * header.height;
  const frameBytes = cells * 2;
  const deltas = raw.subarray(4 + headerLength);
  if (deltas.byteLength !== frameBytes * header.frames) throw new Error("HQ 프레임 데이터 길이가 일치하지 않습니다.");
  const frames = new Uint8Array(deltas.length);
  const previous = new Uint8Array(frameBytes);
  for (let frame = 0; frame < header.frames; frame++) {
    const offset = frame * frameBytes;
    for (let byte = 0; byte < frameBytes; byte++) previous[byte] ^= deltas[offset + byte];
    frames.set(previous, offset);
  }
  return { header, frames };
}

export default function AsciiPlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const frameRef = useRef(0);
  const [animation, setAnimation] = useState<Animation | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadAnimation().then((result) => {
      if (!active) return;
      animationRef.current = result;
      setAnimation(result);
      setPlaying(true);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "재생 데이터를 불러오지 못했습니다.");
    });
    return () => { active = false; };
  }, []);

  const drawFrame = useCallback((index: number) => {
    const canvas = canvasRef.current;
    const data = animationRef.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !context || !data) return;
    const { header, frames } = data;
    const width = Math.ceil(header.width * CELL_WIDTH);
    const height = header.height * CELL_HEIGHT;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.fillStyle = "#020207";
    context.fillRect(0, 0, width, height);
    context.font = FONT;
    context.textBaseline = "top";
    context.textAlign = "left";
    const offset = index * header.width * header.height * 2;
    for (let y = 0; y < header.height; y++) {
      for (let x = 0; x < header.width; x++) {
        const cell = offset + (y * header.width + x) * 2;
        const glyphIndex = frames[cell];
        if (glyphIndex === 0) continue;
        const color = header.palette[frames[cell + 1]];
        if (!color) continue;
        context.fillStyle = `rgb(${color[0]} ${color[1]} ${color[2]})`;
        context.fillText(header.glyphs[glyphIndex] ?? "#", x * CELL_WIDTH, y * CELL_HEIGHT);
      }
    }
  }, []);

  useEffect(() => {
    if (!animation) return;
    drawFrame(frame);
  }, [animation, frame, drawFrame]);

  useEffect(() => {
    if (!animation || !playing) return;
    let raf = 0;
    let last = 0;
    let accumulator = 0;
    const duration = 1000 / (animation.header.fps * speed);
    const tick = (now: number) => {
      if (!last) last = now;
      accumulator += Math.min(now - last, 100);
      last = now;
      if (accumulator >= duration) {
        const steps = Math.floor(accumulator / duration);
        accumulator %= duration;
        const next = (frameRef.current + steps) % animation.header.frames;
        frameRef.current = next;
        drawFrame(next);
        if (next % 3 === 0 || next === animation.header.frames - 1) setFrame(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animation, playing, speed, drawFrame]);

  const seek = (value: number) => {
    const next = Math.max(0, Math.min((animation?.header.frames ?? 1814) - 1, value));
    frameRef.current = next;
    setFrame(next);
    drawFrame(next);
  };
  const duration = animation?.header.duration ?? 60.4667;
  const currentTime = animation ? frame / animation.header.fps : 0;
  const status = error ? "ERROR" : !animation ? "VERIFYING SOURCE" : playing ? "PLAYING · HQ" : "PAUSED";
  const canvasWidth = animation ? Math.ceil(animation.header.width * CELL_WIDTH) : Math.ceil(172 * CELL_WIDTH);

  return (
    <section className="player-card" aria-label="High-density ASCII fireworks player">
      <div className="player-topline">
        <span className="player-status"><span className={playing && animation ? "status-light is-live" : "status-light"} />{status}</span>
        <span className="player-duration">{formatTime(duration)}</span>
      </div>
      <div className="ascii-stage">
        {error ? <div className="player-error" role="alert">{error}</div> : !animation ? (
          <div className="player-loading" role="status"><span className="loading-orbit" /> HQ 프레임과 색상 팔레트 검증 중</div>
        ) : null}
        <canvas ref={canvasRef} className="ascii-canvas" style={{ width: `${canvasWidth * zoom / 100}px` }} role="img" aria-label="에버랜드 타임 오디세이 고밀도 컬러 ASCII 불꽃놀이" />
      </div>
      <div className="player-controls">
        <button className="play-button" type="button" onClick={() => setPlaying((value) => !value)} disabled={!animation || !!error} aria-label={playing ? "일시정지" : "재생"}>{playing ? "Ⅱ" : "▶"}</button>
        <div className="timeline-wrap">
          <input className="timeline" aria-label="재생 위치" type="range" min={0} max={Math.max(0, (animation?.header.frames ?? 1814) - 1)} value={frame} disabled={!animation || !!error} onChange={(event) => seek(Number(event.currentTarget.value))} style={{ "--progress": `${animation ? frame / (animation.header.frames - 1) * 100 : 0}%` } as React.CSSProperties} />
          <div className="time-labels"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
        </div>
        <select className="speed-select" aria-label="재생 속도" value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option>
        </select>
      </div>
      <div className="player-zoom">
        <span>DETAIL SCALE</span>
        {[50, 75, 100, 125, 150].map((value) => <button type="button" key={value} className={zoom === value ? "zoom-active" : ""} onClick={() => setZoom(value)}>{value}%</button>)}
      </div>
      <div className="player-bottomline"><span>{animation ? `FRAME ${String(frame + 1).padStart(4, "0")} / ${animation.header.frames}` : "FRAME ---- / 1814"}</span><span>172 × 79 · 256 COLOR · 70 GLYPHS</span></div>
    </section>
  );
}
