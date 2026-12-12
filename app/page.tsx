import AsciiPlayer from "@/components/ascii-player";

export default function Home() {
  return (
    <main className="page-shell">
      <div className="ambient ambient-pink" aria-hidden="true" />
      <div className="ambient ambient-gold" aria-hidden="true" />

      <section className="experience" aria-labelledby="page-title">
        <div className="eyebrow"><span className="eyebrow-dot" /> EVERLAND · TIME ODYSSEY</div>
        <h1 id="page-title">불꽃의 시간</h1>
        <p className="intro">원본 1,814프레임을 256색·70종 문자로 다시 피워낸 고밀도 ASCII.</p>

        <AsciiPlayer />

        <div className="footnote">
          <span>172 × 79 CHARACTER GRID</span>
          <span className="footnote-separator">·</span>
          <span>30 FPS</span>
          <span className="footnote-separator">·</span>
          <span>1,814 FRAMES</span>
        </div>
        <p className="signature">A high-density reconstruction of the original night sky.</p>
      </section>
    </main>
  );
}