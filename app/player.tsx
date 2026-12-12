'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type FrameMeta = {
  format: string;
  source: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceFps: number;
  width: number;
  height: number;
  frames: number;
  fps: number;
  duration: number;
  characters: string;
  palette: number[][];
  frameBytes: number;
  rawFrameBytes: number;
  compressedBytes: number;
  sha256: string;
};

const DATA_ORIGIN = 'https://fireworks-data.everland.rhee.life';
const CELL = 8.4;
const FONT_SIZE = 14;
const Y_SCALE = CELL / FONT_SIZE;

export default function FireworksPlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<Uint8Array | null>(null);
  const metaRef = useRef<FrameMeta | null>(null);
  const rafRef = useRef<number>(0);
  const startRef = useRef(0);
  const pausedFrameRef = useRef(0);
  const playingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');

  const render = useCallback((index: number) => {
    const canvas = canvasRef.current;
    const bytes = framesRef.current;
    const meta = metaRef.current;
    if (!canvas || !bytes || !meta) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { width, height, frameBytes, characters, palette } = meta;
    const offset = index * frameBytes;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020207';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Render square logical cells while retaining the source frame's 688:474 ratio.
    // The monospace glyph's natural 0.6 width ratio is compensated vertically.
    ctx.setTransform(1, 0, 0, Y_SCALE, 0, 0);
    ctx.font = `${FONT_SIZE}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';

    for (let y = 0; y < height; y++) {
      let run = '';
      let runColor = -1;
      let runStart = 0;

      const flush = () => {
        if (!run || runColor < 0) return;
        const [r, g, b] = palette[runColor];
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillText(run, runStart * CELL, y * FONT_SIZE);
        run = '';
      };

      for (let x = 0; x < width; x++) {
        const value = bytes[offset + y * width + x];
        const glyphIndex = value >> 4;
        const colorIndex = value & 15;

        if (glyphIndex === 0) {
          flush();
          runColor = -1;
          continue;
        }

        if (runColor !== colorIndex) {
          flush();
          runColor = colorIndex;
          runStart = x;
        }
        run += characters[glyphIndex] ?? ' ';
      }
      flush();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadFrames() {
      try {
        const [metaResponse, part0Response, part1Response] = await Promise.all([
          fetch('/data/fireworks.ascii.json', { cache: 'force-cache' }),
          fetch(`${DATA_ORIGIN}/data/0`, { cache: 'force-cache' }),
          fetch(`${DATA_ORIGIN}/data/1`, { cache: 'force-cache' }),
        ]);

        if (!metaResponse.ok) throw new Error('프레임 메타데이터를 불러오지 못했습니다.');
        if (!part0Response.ok || !part1Response.ok) {
          throw new Error('ASCII 프레임 데이터가 아직 저장되지 않았거나 연결할 수 없습니다.');
        }

        const meta = (await metaResponse.json()) as FrameMeta;
        if (meta.format !== 'EVASCII4' || meta.width !== 344 || meta.height !== 237 || meta.frames !== 1814) {
          throw new Error('프레임 메타데이터가 예상한 원본 규격과 일치하지 않습니다.');
        }

        const [part0, part1] = await Promise.all([
          part0Response.arrayBuffer(),
          part1Response.arrayBuffer(),
        ]);
        const compressed = new Uint8Array(part0.byteLength + part1.byteLength);
        compressed.set(new Uint8Array(part0), 0);
        compressed.set(new Uint8Array(part1), part0.byteLength);

        if (compressed.byteLength !== meta.compressedBytes + 24) {
          throw new Error('압축 프레임 데이터의 크기가 메타데이터와 일치하지 않습니다.');
        }

        const digest = await crypto.subtle.digest('SHA-256', compressed);
        const streamSha256 = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        if (streamSha256 !== meta.sha256) {
          throw new Error('EVASCII4 전체 스트림 SHA-256 검증에 실패했습니다.');
        }

        const header = new DataView(compressed.buffer, compressed.byteOffset, 24);
        const magic = new TextDecoder().decode(compressed.slice(0, 8));
        if (
          magic !== 'EVASCII4' ||
          header.getUint16(8, true) !== meta.width ||
          header.getUint16(10, true) !== meta.height ||
          header.getUint32(12, true) !== meta.frames ||
          header.getFloat32(16, true) !== meta.fps ||
          header.getUint16(20, true) !== meta.characters.length ||
          header.getUint16(22, true) !== meta.palette.length
        ) {
          throw new Error('EVASCII4 헤더 검증에 실패했습니다.');
        }

        const compressedPayload = compressed.slice(24);
        const stream = new Blob([compressedPayload])
          .stream()
          .pipeThrough(new DecompressionStream('deflate'));
        const raw = new Uint8Array(await new Response(stream).arrayBuffer());

        if (raw.byteLength !== meta.rawFrameBytes || raw.byteLength !== meta.frames * meta.frameBytes) {
          throw new Error('압축 해제된 프레임 수 또는 데이터 길이가 일치하지 않습니다.');
        }

        if (cancelled) return;
        framesRef.current = raw;
        metaRef.current = meta;

        if (canvasRef.current) {
          canvasRef.current.width = Math.ceil(meta.width * CELL);
          canvasRef.current.height = Math.ceil(meta.height * CELL);
        }

        render(0);
        setReady(true);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '프레임 데이터를 처리하지 못했습니다.');
        }
      }
    }

    loadFrames();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [render]);

  const stop = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    cancelAnimationFrame(rafRef.current);
  }, []);

  const play = useCallback(() => {
    const meta = metaRef.current;
    if (!meta) return;
    if (pausedFrameRef.current >= meta.frames - 1) pausedFrameRef.current = 0;

    startRef.current = performance.now() - (pausedFrameRef.current / (meta.fps * speed)) * 1000;
    playingRef.current = true;
    setPlaying(true);

    const tick = (now: number) => {
      if (!playingRef.current) return;
      const nextFrame = Math.min(
        meta.frames - 1,
        Math.floor(((now - startRef.current) * meta.fps * speed) / 1000),
      );

      if (nextFrame !== pausedFrameRef.current) {
        pausedFrameRef.current = nextFrame;
        render(nextFrame);
        setFrame(nextFrame);
      }

      if (nextFrame >= meta.frames - 1) {
        stop();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [render, speed, stop]);

  const seek = (nextFrame: number) => {
    const meta = metaRef.current;
    if (!meta) return;
    pausedFrameRef.current = Math.max(0, Math.min(meta.frames - 1, nextFrame));
    setFrame(pausedFrameRef.current);
    render(pausedFrameRef.current);
  };

  const formatTime = (seconds: number) =>
    `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toFixed(2).padStart(5, '0')}`;

  const meta = metaRef.current;

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#">✳ TIME ODYSSEY <span>/ ASCII FIREWORKS</span></a>
        <span className="live">FRAME-BY-FRAME RECONSTRUCTION</span>
      </header>

      <section className="intro">
        <p>EVERLAND · NIGHT SPECTACLE</p>
        <h1>불꽃의 모든 순간을,<br /><em>문자로 다시 피우다.</em></h1>
        <div>688 × 474 원본 화면을 자르지 않고, 1,814개 프레임 전체를 컬러 ASCII로 재구성했습니다.</div>
      </section>

      <section className="stage">
        <div className="stagehead">
          <span>FULL FRAME OUTPUT · 344 × 237 CELLS</span>
          <span>{ready ? `${frame + 1} / ${meta?.frames.toLocaleString()} FRAMES` : 'LOADING SOURCE FRAMES'}</span>
        </div>
        <div className="viewport">
          <canvas ref={canvasRef} style={{ width: `${zoom}%` }} />
        </div>
        {error && <p className="error">{error}</p>}
        {!ready && !error && <div className="loading">FRAME DATA PREPARING · · ·</div>}
      </section>

      <section className="controls">
        <div className="transport">
          <button className="play" disabled={!ready} onClick={() => playing ? stop() : play()}>
            {playing ? 'Ⅱ PAUSE' : '▶ PLAY'}
          </button>
          <button disabled={!ready} onClick={() => seek(0)}>↺</button>
          <span>{formatTime(frame / (meta?.fps || 30))} / {formatTime(meta?.duration || 0)}</span>
        </div>
        <input
          type="range"
          min="0"
          max={(meta?.frames || 1) - 1}
          value={frame}
          onChange={(event) => seek(Number(event.target.value))}
          disabled={!ready}
        />
        <div className="settings">
          <label>PLAYBACK
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
              <option value=".5">0.5×</option>
              <option value=".75">0.75×</option>
              <option value="1">1×</option>
              <option value="1.5">1.5×</option>
            </select>
          </label>
          <label>VIEW SCALE
            <select value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>
              <option value="75">75%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
              <option value="200">200%</option>
              <option value="250">250%</option>
            </select>
          </label>
          <button onClick={() => { setZoom(100); seek(0); }}>RESET VIEW</button>
        </div>
      </section>

      <section className="specs">
        {[
          ['344 × 237', 'CHARACTER GRID'],
          ['1,814', 'ORIGINAL FRAMES'],
          ['30 FPS', 'FRAME RATE'],
          ['60.47 SEC', 'FULL DURATION'],
        ].map(([value, label]) => (
          <div key={value}><strong>{value}</strong><small>{label}</small></div>
        ))}
      </section>

      <footer>
        <span>EVERLAND TIME ODYSSEY · COLOR ASCII STUDY</span>
        <span>NO CROPPING · EDGE CLIPPING PRESERVED</span>
      </footer>
    </main>
  );
}
