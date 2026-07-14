# 🐦 갈매러 (Galmaerer)

> 성적이 아닌 **매력**을 인증하는 취미 도전 플랫폼

학생들이 좋아하는 취미를 발견하고, 작은 도전 미션을 수행하고, 취미 시험을 통과해 배지·인증서를 받으며 자신의 성장과 매력을 증명하는 서비스입니다.

## 실행 방법

```bash
cd galmaerer
npm install     # 최초 1회
npm start       # http://localhost:3100
```

- 체험 계정(호스트): **galmaerer / galmaerer**
- 첫 실행 시 예시 취미 6종(운동·그림·독서·동물 지식·만들기·요리)이 자동으로 생성됩니다.
- 로컬에서는 데이터가 `data.json` 파일에 저장됩니다. (삭제하면 예시 데이터가 다시 시드됩니다.)

## Vercel 배포 (온라인 공개)

Vercel은 서버리스라 파일 저장이 불가능하므로, 클라우드 저장소 **Upstash Redis(무료)**를 연결합니다. 로컬은 파일, 배포는 Redis를 자동으로 사용합니다.

1. **Vercel에 GitHub 저장소 임포트**
   [vercel.com](https://vercel.com) 로그인 → **Add New… → Project** → `soave424/galmaerer` 선택 → Framework Preset은 **Other** → Deploy
2. **Upstash Redis 연결 (데이터 저장소)**
   프로젝트 → **Storage** 탭 → **Create Database → Upstash for Redis** 생성 → 이 프로젝트에 **Connect**
   (환경변수 `KV_REST_API_URL` / `KV_REST_API_TOKEN` 또는 `UPSTASH_REDIS_REST_URL` / `_TOKEN` 이 자동 주입됩니다.)
3. **재배포**
   Deployments → 최신 배포 **Redeploy** (환경변수가 반영되도록)

배포된 주소로 접속하면 됩니다. 저장소 연결 없이 배포하면 회원가입·인증 데이터가 저장되지 않으니 2단계는 필수입니다.

> 환경변수 이름은 `KV_REST_API_URL`·`KV_REST_API_TOKEN`(또는 `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`) 중 무엇이든 인식합니다.

## 주요 기능

| 기능 | 설명 |
|---|---|
| **취미 발견** | 메인 검색창 + 취미 아이콘 그리드에서 관심 분야 탐색 |
| **취미 페이지** | 소개글 · 명예의 전당 · 미션별 포인트 · 미션 인증 · 체험 프로그램 링크 |
| **도전 미션** | 미션 인증 시 포인트 적립. 사진·글 첨부, 공개/비공개 선택 |
| **취미 시험** | 일정 포인트를 모으면 잠금 해제 → 문제은행에서 랜덤 10문제 출제 |
| **문제은행** | 호스트가 낸 문제로 시작 → 시험을 통과한 마스터들이 문제를 계속 추가 |
| **명예의 전당** | 시험 통과자(마스터)가 각 취미 페이지 상단에 점수순으로 등재 |
| **취미인스타** | 미션 인증이 모이는 피드. 좋아요·응원 댓글, 공개/비공개 토글 |
| **배지·인증서** | 마이페이지에서 도전 배지와 마스터 인증서 확인 |
| **악플 방지** | 금칙어 필터 + 도배(레이트리밋) 차단. 인증글·댓글·닉네임 모두 검사 |

## 서비스 차별성

- **우리가 만드는 시험**: 시험을 성적 도구가 아니라 좋아하는 것을 배우고 도전하고 확인하는 방식으로 전환
- **매력을 인증**: 교과 성적 대신 취미·관심·재능·꾸준한 도전을 배지와 인증서로 가시화
- **자기 발견과 진로 탐색**: 내가 좋아하는 것에서 출발해 나의 매력과 진로를 찾도록 지원

## 기술 구성

- **백엔드**: Node.js + Express (네이티브 컴파일 의존성 없음)
- **저장소**: 로컬은 `data.json` 파일, 배포(Vercel)는 Upstash Redis — `store.js`가 자동 전환
- **인증**: bcryptjs 비밀번호 해시 + 쿠키 세션
- **프론트엔드**: 순수 JS SPA (해시 라우터), 빌드 도구 불필요
- **배포**: Vercel 서버리스 (`api/index.js` 진입점, `vercel.json` 라우팅)

## 파일 구조

```
galmaerer/
├── app.js           # Express 앱(모든 API 라우트) — 재사용 모듈
├── server.js        # 로컬 실행 진입점 (app.listen)
├── api/index.js     # Vercel 서버리스 진입점 (app 내보내기)
├── store.js         # 저장소 추상화 (파일 ↔ Redis 자동 전환)
├── db.js            # 인메모리 상태 + 요청별 로드/저장
├── seed.js          # 예시 취미 시드 (applySeed)
├── moderation.js    # 악플 방지 (금칙어 + 레이트리밋)
├── vercel.json      # Vercel 빌드·라우팅 설정
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js       # SPA 전체 로직
└── data.json        # 로컬 런타임 데이터 (git 제외)
```
