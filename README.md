# 에버랜드 타임 오디세이 — 고밀도 컬러 ASCII 불꽃놀이

에버랜드 타임 오디세이 불꽃놀이 원본 영상의 모든 프레임을 70종 문자와 256색으로 재구성한 Next.js 프로젝트입니다. 기본 플레이어는 작은 장식용 썸네일이 아니라 172×79 고밀도 문자 격자를 사용합니다.

## 원본 및 HQ 출력 규격

- 원본: 688 × 474, 30fps, 1,814프레임, 60.4667초
- ASCII 격자: 172 × 79 = 프레임당 13,588셀
- 문자: 70종 밀도 램프와 방향성 획 문자
- 색상: 원본 전체에서 학습한 256색 전역 팔레트
- 셀 데이터: 2바이트(글리프 인덱스 + 팔레트 인덱스)
- 프레임: 첫 프레임 절대값, 이후 프레임은 직전 프레임 대비 XOR 차분
- 크롭: 없음. 원본 프레임 경계에서 잘린 불꽃도 그대로 경계에 남음
- GZIP 원본: 14,207,842 bytes
- SHA-256: `3e512b054063cb7d5f7bdbbf406f8933d668bf0d575ba3e890d2e7e4d0379560`

## GitHub 원본 데이터와 빌드

원본 바이너리는 `assets/hq-source/part-000.b64`부터 `part-025.b64`까지 26개 Git Blob으로 직접 저장되어 있습니다. 전체 Base64 길이는 18,943,792자입니다.

빌드 전 `scripts/assemble-hq-source.mjs`가 이 청크를 이어 붙여 원본 바이너리를 복원하고 다음을 검증합니다.

1. Base64 문자 수 및 바이너리 크기
2. SHA-256 및 GZIP 시그니처
3. FWHQ2 헤더, 172×79, 1,814프레임, 30fps
4. 압축 해제 후 전체 XOR 프레임 페이로드 크기

검증에 성공하면 `public/data/fireworks-hq.bin`과 메타데이터 JSON을 생성합니다. 원본 바이너리 자체는 빌드 산출물이므로 Git에 중복 저장하지 않습니다.

## 개발

Node.js 22, Python 3.11+, OpenCV, NumPy가 필요합니다.

```bash
python -m pip install -r tools/requirements-converter.txt
python scripts/render-hq-ascii.py /path/to/20261211-1353-35.6834714.mp4 --output /tmp/fireworks-hq.fwhq.gz
npm ci
npm run build
npm run dev
```

`npm run build`는 기존 레거시 데이터 검증, HQ 원본 복원·검증, Next.js 정적 빌드를 순서대로 실행합니다.

## 브라우저 플레이어

- HQ 바이너리 SHA-256 검증 및 GZIP 해제
- FWHQ2 헤더·팔레트·프레임 길이 검증
- 1,814프레임 XOR 복원
- 30fps 재생, 일시정지, 프레임 탐색, 0.5×~2× 배속
- 50%~150% 확대. 확대는 표현 크기만 바꾸며 논리 격자를 축소하지 않음
- 전체 프레임 스크롤로 가장자리의 잘린 불꽃도 유지

## 프로덕션

- Cloudflare Pages: `everland-timeodyssey-fireworks-web`
- GitHub: `hslcrb/everland-timeodyssey-fireworks`, `main` 자동 배포
- 빌드: `npm run build`, 출력: `out/`
- `fireworks.everland.rhee.life`
- `타임오디세이.rhee.life`

프레임은 GitHub 원본 청크에서 Pages 빌드 시 정적 자산으로 조립됩니다. 별도 R2/KV 데이터 업로드 Worker나 사용자 PC를 사용하지 않습니다.
