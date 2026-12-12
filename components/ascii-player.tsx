"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

type AsciiHeader = {
  magic: string;
  width: number;
  height: number;
  fps: number;
  frames: number;
  duration: number;
  palette: number[][];
  glyphs: string;
  encoding: string;
};

type Manifest = {
  schema: number;
  encoding: string;
  sha256: string;
  compressedBytes: number;
  chunks: string[];
};

type AnimationData = { header: AsciiHeader; frames: Uint8Array };

const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainder = Math.floor(safe % 60);
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
};

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function loadAnimation(): Promise<AnimationData> {
  const manifestResponse = await fetch("/data/manifest.json", { cache: "force-cache" });
  if (!manifestResponse.ok) throw new Error("애니메이션 목록을 불러오지 못했습니다.");
  const manifest = (await manifestResponse.json()) as Manifest;
  const pieces = await Promise.all(manifest.chunks.map(async (path) => {
    const response = await fetch(`/data/${path}`, { cache: "force-cache" });
    if (!response.ok) throw new Error("ASCII 프레임 데이터를 불러오지 못했습니다.");
    return response.text();
  }));
  const compressed = decodeBase64(pieces.join(""));
  if (compressed.byteLength !== manifest.compressedBytes) throw new Error("데이터 크기 검증에 실패했습니다.");

  if (globalThis.crypto?.subtle) {
    const digestBuffer = new ArrayBuffer(compressed.byteLength);
    new Uint8Array(digestBuffer).set(compressed);
    const digest = await crypto.subtle.digest("SHA-256", digestBuffer);
    const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (actual !== manifest.sha256) throw new Error("ASCII 데이터 무결성 검증에 실패했습니다.");
  }

  if (!("DecompressionStream" in globalThis)) throw new Error("이 브라우저는 압축 해제를 지원하지 않습니다.");
  const stream = new Blob([compressed.buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const headerLength = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getUint32(0, false);
  const headerStart = 4;
  const headerEnd = headerStart + headerLength;
  const header = JSON.parse(new TextDecoder().decode(raw.subarray(headerStart, headerEnd))) as AsciiHeader;
  if (header.magic !== "FWASCII1D" || header.encoding !== "xor-previous-frame") throw new Error("지원하지 않는 ASCII 데이터 형식입니다.");

  const cells = header.width * header.height;
  const deltas = raw.subarray(headerEnd);
  if (deltas.byteLength !== cells * header.frames) throw new Error("프레임 데이터가 손상되었습니다.");
  const frames = new Uint8Array(deltas.byteLength);
  const previous = new Uint8Array(cells);
  for (let frame = 0; frame < header.frames; frame++) {
    const offset = frame * cells;
    for (let cell = 0; cell < cells; cell++) previous[cell] ^= deltas[offset + cell];
    frames.set(previous, offset);
  }
  return { header, frames };
}

export default function AsciiPlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<AnimationData | null>(null);
  const frameRef = useRef(0);
  const [animation, setAnimation] = useState<AnimationData | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadAnimation()
      .then((result) => {
        if (!active) return;
        animationRef.current = result;
        setAnimation(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "재생 데이터를 불러오지 못했습니다.");
      });
    return () => { active = false; };
  }, []);

  const drawFrame = useCallback((frameIndex: number) => {
    const canvas = canvasRef.current;
    const data = animationRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !data) return;
    const { header, frames } = data;
    const cellWidth = 7.4;
    const cellHeight = 12;
    const width = Math.ceil(header.width * cellWidth);
    const height = header.height * cellHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.fillStyle = "#050508";
    context.fillRect(0, 0, width, height);
    context.font = '11px "SFMono-Regular", Consolas, "Liberation Mono", monospace';
    context.textBaseline = "alphabetic";
    const offset = frameIndex * header.width * header.height;
    for (let y = 0; y < header.height; y++) {
      for (let x = 0; x < header.width; x++) {
        const value = frames[offset + y * header.width + x];
        const glyphIndex = value & 15;
        if (glyphIndex === 0) continue;
        const colorIndex = value >> 4;
        const [red, green, blue] = header.palette[colorIndex];
        context.fillStyle = `rgb(${red} ${green} ${blue})`;
        context.fillText(header.glyphs[glyphIndex] ?? "#", x * cellWidth, y * cellHeight + 10);
      }
    }
  }, []);

  useEffect(() => {
    if (!animation) return;
    drawFrame(frame);
  }, [animation, drawFrame]);

  useEffect(() => {
    if (!animation || !playing) return;
    let raf = 0;
    let last = 0;
    let accumulator = 0;
    const frameDuration = 1000 / (animation.header.fps * speed);
    const tick = (now: number) => {
      if (!last) last = now;
      accumulator += Math.min(now - last, 100);
      last = now;
      if (accumulator >= frameDuration) {
        const steps = Math.floor(accumulator / frameDuration);
        accumulator %= frameDuration;
        const next = (frameRef.current + steps) % animation.header.frames;
        frameRef.current = next;
        setFrame(next);
        drawFrame(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animation, playing, speed, drawFrame]);

  const togglePlayback = () => setPlaying((value) => !value);
  const seek = (value: number) => {
    frameRef.current = value;
    setFrame(value);
    drawFrame(value);
  };
  const totalSeconds = animation ? animation.header.duration : 60.47;
  const currentSeconds = animation ? frame / animation.header.fps : 0;
  const statusText = error ? "ERROR" : !animation ? "LOADING" : playing ? "PLAYING" : "PAUSED";

  return (
    <div className="player-card">
      <div className="player-topline">
        <span className="player-status"><span className={playing && animation ? "status-light is-live" : "status-light"} /> {statusText}</span>
        <span className="player-duration">{formatTime(totalSeconds)}</span>
      </div>
      <div className="ascii-stage">
        {error ? (
          <div className="player-error" role="alert">{error}</div>
        ) : !animation ? (
          <div className="player-loading" role="status"><span className="loading-orbit" /> 밤하늘을 불러오는 중</div>
        ) : null}
        <canvas
          ref={canvasRef}
          className="ascii-canvas"
          role="img"
          aria-label="에버랜드 타임 오디세이 불꽃놀이 컬러 ASCII 애니메이션"
        />
      </div>
      <div className="player-controls">
        <button className="play-button" type="button" onClick={togglePlayback} disabled={!animation || !!error} aria-label={playing ? "일시정지" : "재생"}>
          {playing ? "Ⅱ" : "▶"}
        </button>
        <div className="timeline-wrap">
          <input
            aria-label="재생 위치"
            className="timeline"
            type="range"
            min={0}
            max={Math.max(0, (animation?.header.frames ?? 1814) - 1)}
            value={frame}
            disabled={!animation || !!error}
            onChange={(event) => seek(Number(event.currentTarget.value))}
            style={{ "--progress": `${animation ? (frame / (animation.header.frames - 1)) * 100 : 0}%` } as CSSProperties}
          />
          <div className="time-labels"><span>{formatTime(currentSeconds)}</span><span>{formatTime(totalSeconds)}</span></div>
        </div>
        <select className="speed-select" aria-label="재생 속도" value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}>
          <option value={0.5}>0.5×</option>
          <option value={1}>1×</option>
          <option value={1.5}>1.5×</option>
          <option value={2}>2×</option>
        </select>
      </div>
      <div className="player-bottomline">
        <span>{animation ? `${frame + 1} / ${animation.header.frames}` : "— / 1,814"}</span>
        <span>SMALL-SCALE COLOR ASCII</span>
      </div>
    </div>
  );
}