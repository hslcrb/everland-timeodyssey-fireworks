# 타임 오디세이 — 작은 컬러 ASCII 불꽃놀이

에버랜드 타임 오디세이 원본 불꽃놀이 영상을 **32열 × 13행**의 작은 컬러 ASCII 애니메이션으로 재구성한 Next.js 프로젝트입니다.

## 원본 및 출력 규격

- 원본: 688 × 474, 30fps, 1,814프레임, 60.466633초
- ASCII: 32 × 13 셀, 프레임당 416문자
- 색상: 16색 불꽃 팔레트
- 프레임: 원본 순서 그대로 1,814개, 프레임 생략 없음
- 경계: 전체 프레임을 축소하며 크롭하지 않아 원본 화면 밖으로 잘린 불꽃도 ASCII 양 끝에 남음
- 인코딩: 1바이트/셀, 첫 프레임 원본 + 이후 프레임 XOR 차분
- 압축: GZIP, 139,951 bytes
- SHA-256: `77a836e1b961e4e41cf2f2746b74677cb90e0a087b8138db5b3ee68d0be8383a`
- 정적 데이터: Base64 텍스트 6개 청크

## 개발

Python 3.11+, OpenCV, NumPy, Node.js 22가 필요합니다.

```bash
python -m pip install -r tools/requirements-converter.txt
python scripts/render-ascii.py /path/to/20261211-1353-35.6834714.mp4 --output public/data/fireworks-ascii.gz
node scripts/split-ascii-data.mjs
npm run verify:ascii
npm install
npm run dev
```

기존 명령과의 호환을 위해 `python tools/convert_fireworks.py ... --out ...`도 같은 렌더러로 연결됩니다.

## 브라우저 재생

브라우저는 `/data/manifest.json`과 여섯 텍스트 청크를 읽습니다. 전체 압축 스트림의 SHA-256을 검증하고 GZIP 해제 후 XOR 차분을 순서대로 복원합니다. Canvas는 32 × 13 격자만 렌더링하며 재생/일시정지, 타임라인 탐색, 배속을 제공합니다.

## 프로덕션

- Cloudflare Pages 프로젝트: `everland-timeodyssey-fireworks-web`
- GitHub: `hslcrb/everland-timeodyssey-fireworks`, `main` 자동 배포
- 출력: Next.js static export `out/`
- 공개 도메인: `fireworks.everland.rhee.life`, `타임오디세이.rhee.life`

프레임 데이터는 정적 자산으로 배포되므로 대용량 KV 업로드나 별도 데이터 Worker가 필요하지 않습니다.
