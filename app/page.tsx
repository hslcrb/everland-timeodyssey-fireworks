import AsciiPlayer from "@/components/ascii-player";

export default function Home() {
  return (
    <main className="page-shell">
      <div className="ambient ambient-pink" aria-hidden="true" />
      <div className="ambient ambient-gold" aria-hidden="true" />

      <section className="experience" aria-labelledby="page-title">
        <div className="eyebrow"><span className="eyebrow-dot" /> EVERLAND · TIME ODYSSEY</div>
        <h1 id="page-title">불꽃의 시간</h1>
        <p className="intro">60초의 밤하늘을 작은 컬러 ASCII로 담았습니다.</p>

        <AsciiPlayer />

        <div className="footnote">
          <span>32 × 13 CHARACTERS</span>
          <span className="footnote-separator">·</span>
          <span>30 FPS</span>
          <span className="footnote-separator">·</span>
          <span>1,814 FRAMES</span>
        </div>
        <p className="signature">A small tribute to the night sky.</p>
      </section>
    </main>
  );
}