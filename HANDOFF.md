# HANDOFF — 배우의 저장소 인수인계 (최종 갱신 2026-12-02)

> 먼저 `CLAUDE.md`(지킬 원칙·주소 규칙·실행 방법)를 읽으세요. 이 문서는 "지금 어디까지 왔고, 다음에 뭘 할지"예요.
> 공개 사이트: https://dialect-coach.vercel.app · GitHub: huhsm001lab/dialect-coach (public)

---

## 0. 한눈에 보기 (12-02 기준 — 다른 Claude 세션도 여기부터)

| 구분 | 상태 |
|---|---|
| main (배포됨) | 사투리 코치 · 대본 분석 스튜디오(**대본 분석 / 상상 탐구** 두 탭) · 연기 노트 · 무드 영상 v2(`/demo/mood.html`) · 포트폴리오용 README |
| AI | **OpenAI 키 만료 상태.** 사용자가 나중에 직접 Vercel에 새 키를 넣을 예정 (그전까지 AI 기능은 꺼짐, AI 없는 기능은 정상) |
| 저장소 공개 여부 | **공개 유지로 결정(12-01)** — 포트폴리오 링크로 쓰기 위해. 상상 탐구 마스터 지침 원문도 공개 상태로 둠 |
| 배포 확인 | 12-01 main 반영 후 **사이트에서 직접 확인은 아직 안 됨**(작업 공간에서 사이트 접속이 막혀 있었음) → 사용자가 확인 필요 |
| 진행 중인 결정 | SOKMAL과 **관리자·승인·로그인 통합** — 계획서 완성(12-02, `docs/integration-plan.md`). **SQL 실행 · SOKMAL 쪽 1~3단계 배포 완료(12-02)**, 이 저장소 쪽(5-C)은 아직 (아래 5-2의 2번) |
| 보류 | 브랜치 정리(`handoff-wip`, `claude/sleepy-bohr-5a1sng`) — **사용자가 "아직 진행하지 마"라고 함** |

## 1. 기술 구조

| 항목 | 내용 |
|---|---|
| 프레임워크 | **Node.js + Express 5** (ESM). 화면은 **프레임워크 없는 HTML·CSS·바닐라 JS** (빌드 단계 없음) |
| 로컬 실행 | `npm start` → `server/index.js`가 `web/`을 정적 제공 + `/api/*` 처리 (포트 3000) |
| 배포 | Vercel. `api/index.js`가 Express 앱을 내보내고, `vercel.json`이 모든 주소를 `/api`로 보냄 (`includeFiles: web, dialects`, `maxDuration: 300`) |
| 로그인 | **있음.** Supabase Auth, **이메일 숫자 코드(OTP)** 방식. 처음 로그인하면 자동 가입. 메일은 **사용자 Gmail SMTP**로 발송 (Supabase 대시보드에 설정됨). 코드 길이는 현재 **8자리**(Supabase 기본값) |
| 데이터 저장 | ① 로그인 안 함: 브라우저 **sessionStorage**(탭 닫으면 삭제) ② 로그인 함: Supabase **`public.records`** 표(서비스별 기록, RLS로 본인만) ③ 서버는 아무것도 저장하지 않음 (대본은 분석 후 버림). 사용량 제한 카운터만 서버 메모리에 잠깐 |
| 브라우저 라이브러리 | `web/vendor/supabase-2.119.2.js` (supabase-js UMD를 그대로 복사해 둠, CDN 안 씀) |

### 폴더·주요 파일
```
server/
  index.js      Express 앱: /api/health, /api/dialects, /api/convert, /api/prosody, /api/tts,
                /api/analyze, /api/config(로그인용 공개값). 사용량 제한(checkLimit), AI 업체 선택(provider)
  claude.js     Claude 호출 + ★사투리/번역 지시문(buildSystemPrompt, taskSection) + 공통 JSON 호출(claudeJSON)
  openai.js     OpenAI 호출(openaiJSON) + 변환 + AI 음성(openaiSpeech, gpt-4o-mini-tts)
  prosody.js    ★억양 악보 지시문·스키마 (AI 추정)
  analyze.js    ★대본 흐름 분석 지시문·스키마
  imagine.js    ★상상 탐구: 마스터 지침을 장별로 잘라 기능별(modules/alternative/storyboard) 호출 — /api/imagine
  prompts/inner-scene-master-v1.0.md  상상 탐구 마스터 지침 원문 (고치지 말 것)
  dialects.js   dialects/*.json 읽기 + 사용자 보고서(guides) 붙이기
  demo.js       AI 키 없을 때 단어 치환 데모
api/index.js    Vercel 입구
web/
  index.html    모든 화면(로그인 창 → 서비스 고르기(소개) → 서비스들). 서비스 = "방(room)", 화면 조각 = "탭"
  app.js        화면 동작 전부 (방·탭, 변환, 연습(음성인식), 듣기(AI 음성·억양 악보·억양 그래프), 분석, 연기 노트, 로그인, 보관함)
  style.css     디자인 (색은 맨 위 CSS 변수, 라이트/다크)
  connect.html  다른 서비스에서 연결하는 링크·코드 안내 페이지
  imagine.js    상상 탐구 탭 화면 전부 (주제 카드·내 기록 글/그림·콘티·미리보기·영상 저장)
  ambient.js    환경음 10종 (WebAudio 합성, 외부 음원 없음)
  demo/mood.html 무드 영상 v2 (신춘문예 희곡 3편 상상 장면, 1080p, 직접 만든 음악·효과음, 소리 포함 .webm 저장)
dialects/
  *.json        지역별 규칙 17개 (ko 7, en 6, zh 4). examples·sub_regions·open_questions 포함
  guides/ko-user-report.json  ★사용자 검증 보고서 — 한국어 변환 최우선 기준
  review/       2차 리서치 변경 기록 (v2-ko-a/b, v2-en, v2-zh)
supabase/       001_records.sql(표+RLS), 002_grants.sql(권한) — 둘 다 이미 실행됨
prd.md          기획서 (12장 = 서비스 구조·로드맵)
docs/           inner-scene.md(상상 탐구 구현 메모·외부 API 비용), images/(README 화면 사진)
research-review.md  리서치 검토 (1차 + 2차 요약)
```

## 2. AI 연결
| 항목 | 내용 |
|---|---|
| 업체 | **OpenAI**(현재 배포에서 사용) 또는 Anthropic Claude. 키가 있는 쪽을 자동 선택(`AI_PROVIDER`로 강제 가능) |
| 모델 | 변환·억양·분석: `OPENAI_MODEL`(기본 `gpt-4o`) / Claude는 `CLAUDE_MODEL`(기본 `claude-opus-5-5`). AI 음성: `OPENAI_TTS_MODEL`(기본 `gpt-4o-mini-tts`), 목소리 `OPENAI_TTS_VOICE`(기본 `coral`) |
| 프롬프트 위치 | 사투리·번역: `server/claude.js`의 `taskSection`·`buildSystemPrompt` (두 업체 공통으로 씀) / 억양 악보: `server/prosody.js` / 대본 분석: `server/analyze.js` / AI 음성 지시: `server/openai.js`의 `buildVoiceInstructions` |
| 출력 형식 | 모두 JSON 스키마 강제(구조화 출력) |
| ⚠️ 현재 상태 | **OpenAI 키가 만료됨(2026-11-28).** 배포 사이트에서 변환·억양·AI 음성·분석 버튼을 누르면 오류가 나요. 새 키를 Vercel `OPENAI_API_KEY`에 넣고 Redeploy 필요 |

## 3. 배포
- Vercel 프로젝트: **`dialect-coach`** (팀: 사용자 개인 팀) → https://dialect-coach.vercel.app
- main에 push하면 자동 배포.
- 환경변수 **이름** (값은 Vercel에만 있음, 문서·커밋에 쓰지 말 것):
  - AI: `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `AI_PROVIDER`
  - 로그인: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable 키, 브라우저 공개용. service_role/secret 키는 쓰지 않음)
  - 사용량 제한(선택): `RATE_PER_HOUR`, `DAILY_LIMIT`, `PROSODY_PER_HOUR`, `PROSODY_DAILY`, `TTS_PER_HOUR`, `TTS_DAILY`, `ANALYZE_PER_HOUR`, `ANALYZE_DAILY`
  - 기타: `PORT`(로컬만), `VERCEL`(Vercel이 자동 설정), `AI_MAINTENANCE`(선택, 1이면 AI 점검 중 안내를 강제로 켬)
- Supabase 프로젝트: 이름 `actor-archive`, 지역 서울. 대시보드 설정(코드 밖에 있음): Authentication → URL Configuration(Site URL·Redirect URL = 배포 주소), Custom SMTP(Gmail 앱 비밀번호), Email 템플릿(Magic Link·Confirm signup에 `{{ .Token }}` 코드 표시, 제목 "[배우의 저장소] 로그인 코드").

## 4. 지금까지 내린 결정과 이유 (날짜순)
| 날짜 | 결정 | 이유 |
|---|---|---|
| 11-27 | 로컬 웹(Express + 바닐라 JS)으로 시작, PRD 기반 | 교육생이 이해하기 쉬운 구조 |
| 11-27 | 사투리 규칙을 JSON + 출처로 관리, AI가 규칙을 참고해 변환 | 그럴듯한 가짜 사투리 방지 |
| 11-27 | 사용자 보고서(`ko-user-report.json`)를 최우선 기준으로 | 사용자가 직접 검증한 자료 |
| 11-27 | ChatGPT(OpenAI) 키로 운영, Claude도 선택 가능 | 사용자가 가진 키 |
| 11-27 | GitHub 공개 + Vercel 배포, 키는 Vercel 환경변수에만, 서버에 사용량 제한 | 공개 사이트 요금 폭주 방지 |
| 11-27 | AI 음성(OpenAI TTS), 억양 악보(AI 추정), 억양 그래프(실측 YIN) 추가 | 사투리 억양을 보고·듣고·비교 |
| 11-27 | 영어·중국어는 "사투리 변환"이 아니라 **현지 회화체 번역**, 설명은 한국어 | 사용자 요청 |
| 11-27 | 정체성: 사투리 서비스 → **배우의 저장소(서비스 안의 서비스)** | 사용자 정정: 대본 분석·영상·무드·사투리는 각각 다른 서비스 |
| 11-27 | 대본 분석 스튜디오, 연기 노트 추가. 해시 `#dialect/#analyze/#note`, `?text=` 연결 | 다른 서비스(SOKMAL)에서 링크로 열기 |
| 11-27 | 대본 분석·연기 노트에서 사투리 관련 버튼 제거 | 서비스는 서로 독립 |
| 11-27 | 무드 영상 데모(`/demo/mood.html`) 공개, 발표 PDF에 링크 | 분석→콘티→영상 흐름 예시 |
| 11-28 | 기록 저장을 localStorage → **sessionStorage** + 예전 기록 자동 삭제 | 공용 컴퓨터에서 앞사람 기록이 보임 |
| 11-28 | **로그인 도입**(Supabase), SOKMAL과 같은 계정을 쓰는 방향 | 개인 기록은 계정에 남겨야 함 (SOKMAL엔 아직 Supabase 없음 — 나중에 이 프로젝트에 연결 예정) |
| 11-28 | 흐름: **로그인 창(맨 처음) → 서비스 고르기 → 서비스** | 사용자 요청 |
| 11-28 | 메일 링크 → **숫자 코드 로그인**, Gmail SMTP | 사용자 요청 + 앱으로 만들 때도 코드가 편함 + 기본 메일은 팀원에게만·수량 제한 |
| 11-28 | 이름 **"배우의 저장소"** 확정 | 사용자 요청 (주소는 아직 `dialect-coach`) |
| 11-28 | 사투리 규칙 2차 리서치(Sonnet 4팀) 반영, 예문·지역 안 차이 추가 | 정확도 |
| 11-28 | 앱은 나중, **웹서비스 먼저** | 사용자 결정 (앱 메모: PWA는 쉬움, 앱 껍데기(WebView)는 브라우저 음성인식이 안 됨 → 휴대폰 자체 음성인식이나 서버 STT 필요) |
| 11-29 | 대본 분석 스튜디오는 **두 탭: 대본 분석 / 상상 탐구**. 콘티·상상 영상은 상상 탐구 안에(별도 "콘티·무드 영상" 탭 안 만듦), 탭 이름 "상상 탐구" 유지 | 사용자 결정 (영상이 상상의 일부라는 INNER SCENE 지침과 같은 방향) |
| 11-29 | 상상 탐구 = INNER SCENE V1.0을 공식 지침으로, 원문 보존 + 기능별 모듈 호출 | 사용자 요청. 모든 요청에 지침 전체를 보내지 않아 비용 절약 |
| 11-30 | 기본 영상은 AI 영상이 아니라 **코드 그림/AI 이미지 + 움직임 + 환경음 + 질문 오버레이** | AI 영상은 8초 약 1,000원으로 비쌈. 지침도 "영상이 준비보다 중요해지면 안 됨" |
| 11-30 | 독백 생성은 SOKMAL에서, 이 저장소엔 만들지 않음. 나중에 두 서비스 통합 희망 | 사용자 결정 |
| 11-30 | 통합: 관리자 화면은 SOKMAL `/admin` 하나, 관리자 이메일 로그인, 같은 승인제, 계획서부터 | 사용자 결정 (5-2의 2번) |
| 12-01 | GitHub 저장소 **공개 유지**(마스터 지침 원문 포함) | 포트폴리오 링크로 쓰기 위해 (한때 비공개 검토했다가 취소) |
| 12-02 | 통합: 승인 상태 · 대기 명단을 SOKMAL Redis → **공용 Supabase 표**로 옮김(관리자 키 없이 행 보안으로) | 두 서비스가 같은 승인을 보려면 같은 곳에 있어야 함 |
| 12-02 | 로그인하면 승인 없이 **무료 체험**: 독백 만들기 5 · 수정(합쳐서) 10 · 영상·이미지 3 · 해석·연기 대화·**대본 분석**·상상 탐구 글 각 5. **사투리 코치는 당분간 무료**(로그인 필요, 하루 제한 유지). 사전 신청자는 2배. 다 쓰면 "구독 준비 중" → 관리자 승인(나중에 구독) | "3번이면 돈 내고 굳이? 그냥 범용 AI 쓰지", 지금은 방향성·품질을 다듬는 단계 |
| 12-02 | 이 서비스는 **AI 기능만** 승인·체험으로 막고, 연기 노트 등 AI 없는 기능은 로그인한 누구나 | 비용은 막고 둘러볼 길은 열어 둠 |
| 12-02 | 체험은 **새 AI 키로 실제 결과를 검수한 뒤** 연다. 그 전엔 지금처럼 승인제 | 품질 확인 전 공개 방지 |
| 12-02 | 서비스 사이 이동 때 **로그인 넘겨주기**(한 번 확인), 나중에 한 주소로 합치면 제거 | 두 주소가 달라 로그인이 자동으로 이어지지 않음 |
| 12-02 | 구독 요금은 체험 후기의 "얼마면 쓸 만한가요?" 답을 보고 정함 / 열림 안내 메일 1번(문구는 계획서 10절) / 사전 신청 이메일은 동의 문구대로 정식 출시 뒤·요청 시 삭제 | 지어낸 가격 대신 실제 반응으로 |

## 5. 하던 작업과 다음 할 일

### 5-1. 브랜치 `handoff-wip` (main에 합치지 않은 미완성 작업)
main 최신 + 아래 미완성 변경이 들어 있어요. **이대로 배포하면 빈 화면 서비스가 보이니 main에 그냥 합치지 마세요.**
- `web/app.js`: 방(ROOMS)에 `portfolio`(나의 포트폴리오), `records`(내 기록 전체) 추가, 대본 분석 방에 탭 `storyboard`(콘티·무드 영상) 추가, `TAB_IDS` 확장, 보관함 막대가 이 화면들에선 숨게 함, 새 기능 파일들이 쓰는 공용 창구 **`window.App`**(auth, user, room, enterRoom, selectTab, openRecord, toast, $/el/show)과 이벤트 `app:room`·`app:tab`·`app:auth`
- `web/index.html`: 위 탭 버튼·빈 패널(`#sbRoot`, `#pfRoot`, `#rcRoot`), 위쪽 메뉴에 🎬 포트폴리오·📂 내 기록 버튼, 새 스크립트 3개 연결
- `web/records.js`, `web/portfolio.js`, `web/storyboard.js`: **한 줄짜리 빈 파일** (아직 아무 기능 없음)
- `research/shinchun/storyboard.md`: 무드 영상 콘티(장면·움직임·내레이션·감정 + 장면별 속마음·배우에게 질문) — 콘티 편집기·영상 v2의 기준 자료
- 계획했던 설계(아직 코드 없음):
  - **포트폴리오**: Supabase 표 `portfolios`(user_id, slug, is_public, 이름·한 줄 소개·경력·연기 영상 링크(유튜브/비메오) 등) + 사진은 Supabase Storage(본인 폴더만 쓰기) + 공개 페이지(`slug`로 누구나 보기)
  - **내 기록 전체**: `records`를 서비스 구분 없이 목록·검색·필터, 열기 → `App.openRecord(service,row)`
  - **콘티 편집기** (⚠ 11-29 결정: 따로 탭을 만들지 않고 **상상 탐구 탭의 콘티 기능을 키우는 방식**으로 넣어요. `handoff-wip`의 `storyboard` 탭·`web/storyboard.js`는 합치지 마세요): 장면마다 배경 템플릿(등잔불 방·눈 거리·노을 벌판·여름밤 방·꿈속 방·무대 조명·비 오는 길·창가)·인물 자세·색·내레이션·속마음·질문 → `demo/mood.html`의 그리기 코드로 재생·.webm 저장. 저장하려면 `records.service` 허용값에 `storyboard` 추가 필요(SQL 수정)

### 5-2. 다음 할 일 (우선순위 순, 12-02 정리)
1. **배포 확인 (사용자)**: https://dialect-coach.vercel.app/#analyze 에 「상상 탐구」 탭, `/demo/mood.html`에 소리·1080p 선택이 보이는지
2. **SOKMAL과 관리자·승인·로그인 통합 — 계획서 완성: `docs/integration-plan.md` (12-02)**. 12-02 추가 결정은 위 4장 표(12-02 줄들)와 계획서 1절. 요약: 승인·대기 명단을 Supabase 표로, 로그인하면 무료 체험(이 서비스는 **사투리 코치 무료**, 대본 분석·상상 탐구 글 각 5번) 후 "구독 준비 중", AI 기능만 막음, 체험은 AI 검수 뒤 오픈, 넘어갈 때 로그인 넘겨주기. **이 저장소 할 일은 계획서 5-C** (서버 AI 주소 5곳 로그인 확인 + `reserve_ai`(사투리 `convert`·`prosody`·`tts`는 기록만, 늘 허용), 체험 횟수 표시, 로그인 받는 쪽). ⚠ 지금 서버 AI 주소는 로그인 확인이 없으니 **AI 키를 넣기 전에** 이 부분을 먼저 하는 게 안전. ~~SQL·SOKMAL 쪽이 먼저 끝나야 시작~~ → **12-02 저녁: 003 SQL 실행(표 6개) · SOKMAL 1~3단계 배포(sokmal-web main 465f18c) 끝 → 5-C 시작 가능** (진행 표는 계획서 맨 위). 아래 원래 메모는 참고용
   - 결정된 것: ① 관리자 화면은 **SOKMAL `/admin` 하나**로 ② 관리자 입장은 **관리자 이메일로 로그인**(지금 SOKMAL의 관리자 코드 방식 대신) ③ 배우의 저장소도 **SOKMAL과 같은 승인**을 따라 승인된 사람만 AI 사용 ④ **계획서를 먼저** 만들고 두 세션이 나눠서 구현
   - 현재 사실(SOKMAL 저장소 `huhsm001lab/sokmal-web` 읽어서 확인): 같은 Supabase 프로젝트 `actor-archive`, 이메일 숫자 코드 로그인, 공개(anon) 키만 사용·service_role 안 씀. `profiles` 표는 두 서비스 공용(`supabase/002_sokmal_shared.sql`, 실행됨), `records.service`에 `'sokmal'` 추가됨. **승인 상태(대기·승인·막음)는 SOKMAL의 Upstash Redis에만** 있음(`profile:<uid>`, `members`, `access`), 관리자 이메일은 환경변수 `SOKMAL_OWNER_EMAILS`. SOKMAL 관리자: `app/api/admin/route.ts`(헤더 `x-sokmal-admin` = `SOKMAL_ADMIN_CODE`), `public/admin/admin.js`, 메뉴 6개(한눈에·사람·AI 기준·작품 노트·기록·의견).
   - 계획서에 담을 것: 승인 상태를 Supabase 표로 옮기는 SQL(관리자만 모두 보고 바꾸는 RLS, 예: 관리자 이메일 목록 표 + `is_admin()` 함수), 배우의 저장소 서버가 AI 호출 전에 승인 확인하는 방법(사용자 토큰으로 조회), 배우의 저장소 AI 사용 기록을 남겨 관리자 화면에 보이는 방법, 로그인 한 번(두 도메인이 달라 자동 공유 안 됨 → 1단계: SOKMAL에서 넘어갈 때 로그인 넘겨주기 링크, 2단계: 나중에 도메인 통합), 누가 어느 저장소를 고칠지(**SOKMAL 코드는 SOKMAL 세션에서만 고침**)
3. **AI 키 교체 후**: 2차 리서치 반영된 변환 품질을 지역별로 시험, 상상 탐구를 실제 AI로 시험(지금까지는 가짜 응답으로 화면만 시험), 포트폴리오용 AI 결과 화면 캡처(사투리 변환·대본 분석)
4. **보관함 실제 시험**: 로그인 후 💾 저장 → 탭 닫기 → 📂 내 기록 → 열기 (상상 탐구 내용도 대본 분석 기록에 함께 저장되는지)
5. **상상 탐구 그림 품질 올리기 (B 방식)**: AI 이미지(OpenAI 이미지 API, 같은 키) + 코드 움직임 + 환경음 + 질문 오버레이. AI 영상은 비싸서(8초 약 1,000원) 기본에서 제외, 필요하면 크레딧제. 서버에서 mp4로 굽는 건 HyperFrames + AWS Lambda(사용자 AWS 계정 필요) — 비용 조사는 `docs/inner-scene.md`
6. **브랜치 정리 (보류 — 사용자 지시 전 하지 말 것)**: `claude/sleepy-bohr-5a1sng`는 main에 다 들어감(지워도 됨). `handoff-wip`의 `research/`(신춘문예 작품 콘티)는 CLAUDE.md 원칙 6상 공개 저장소에서 빼는 걸 제안함
7. **예문 검수 페이지**: 지역 출신자에게 `dialects/*.json` examples를 보여 주고 👍/👎·고친 문장 받기 (제안 상태)
8. **포트폴리오 → 내 기록 전체** (`handoff-wip`에서 이어가기, 위 5-1 설계). 콘티 편집기는 **상상 탐구 탭 안에서** 키우기
9. 로그인 다듬기: 코드 길이 6/8 결정, "Confirm signup" 템플릿 확인, 옛 로그인 대화상자(`loginDlg`) 정리
10. 이름·주소(Vercel 프로젝트명/도메인을 "배우의 저장소"에 맞게, 기존 `dialect-coach.vercel.app` 링크 유지), 앱은 PWA부터

**완료된 것 (11-28 ~ 12-01)**
- ~~"AI 점검 중" 안내~~ (11-28): 키 오류 시 `/api/health`의 `aiDown` → 화면 안내, `AI_MAINTENANCE=1`로 강제
- ~~무드 영상 v2~~ (11-28, main 반영 11-30): 1080p/720p, WebAudio로 직접 만든 음악·효과음, 장면 10초(질문 읽을 시간), 카메라 앞 입자층·빛줄기·블룸, 소리 포함 .webm 저장. 설정은 `web/demo/mood.html` 맨 위 ①
- ~~상상 탐구 (INNER SCENE V1.0)~~ (11-29, main 반영 11-30): 대본 분석 스튜디오 두 번째 탭. `docs/inner-scene.md` 참고. 마스터 지침 원문 `server/prompts/inner-scene-master-v1.0.md`(고치지 말 것), 기능별 호출 `server/imagine.js`, `/api/imagine`
- ~~상상 탐구 영상 파일로 저장~~ (11-30): 미리보기 → ⏺ 저장 → **내 기기 다운로드 폴더**에 .webm(그림+질문 글자+환경음). 계정 갤러리 저장은 아직 없음(Supabase Storage 필요)
- ~~포트폴리오용 저장소 정리~~ (12-01): README 새로 씀(화면 사진 `docs/images/`), 실행 안내·PRD 머리말·package.json 설명 갱신, 전체 기록에서 키·비밀번호 없음 확인

### 5-3. 알려진 버그·약점
- 연기 노트: 화면 폭이 바뀌어 글이 다시 줄바꿈되면 손그림이 글자와 어긋날 수 있음 / PNG 저장에 스케치 페이지가 빠짐 / 되돌리기는 새로고침 후 안 됨 / 키보드만으로 글 선택 불가
- 사투리 규칙: 학술 근거 못 찾은 대표 표현(경상 `-아이가`·`-데이`, 전라 `-랑께`·`허벌나게`, 충청 `됐슈` 뉘앙스, 청두·동북 어기사, 뉴욕 문법), 억양 데이터 전반 부족 → 지역 출신자 검수 필요. 강원 `옥시기`는 2차 리서치에서 확인됐지만 사용자 보고서는 '사용 자제' (보고서 우선 중)
- gpt-4o가 영어 번역에서 발음 팁을 가끔 영어로 씀 (지시문은 한국어 강제)
- 사용량 제한은 서버 메모리 기준이라 Vercel 인스턴스마다 따로 셈 (대략적). OpenAI 쪽 월 한도 설정 권장
- 음성인식은 Chrome에서만 안정적, 사투리를 표준어로 받아 적는 경향 (점수는 암기 확인용으로 안내 중)

## 6. 사용자(송무)가 요청했는데 아직 안 한 것
- ~~관리자·승인·로그인 통합 계획서~~ (12-02 완성, `docs/integration-plan.md`) → 구현은 남음. 미정 항목은 계획서 7절
- 🎬 나의 포트폴리오 / 📂 내 기록 전체 페이지
- 🎞 콘티 편집기 (상상 탐구 탭 안에서)
- 사투리 "더 확실하게": 지역 출신자 검수(검수 페이지 제안 상태)
- 6자리 코드로 받고 싶어 했으나 Supabase가 8자리를 보내서 화면을 8자리로 맞춰 둠 (6자리로 바꿀지 미정)
- 상상 탐구 영상을 계정 갤러리에 저장 (지금은 기기 다운로드만)

## 7. 저장소 밖에 있는 관련 작업·자료 (참고)
- **SOKMAL** 코드: GitHub `huhsm001lab/sokmal-web`(공개). 프롬프트 원문·기획 문서는 비공개라 그 저장소에 없음. **독백 생성(생성→평가→수정)은 SOKMAL에서 만드는 중 — 이 저장소에 만들지 말 것.** 사용자는 나중에 두 서비스를 하나로 합치고 싶어 함
- 사용자가 준 지침 문서(이 저장소에 없음, 사용자 보관): SOKMAL `IMPLEMENTATION GUIDE V1.0`, `MONOLOGUE CREATION SYSTEM V2.1`. `MASTER_PHILOSOPHY.md`, `SCRIPT_ANALYSIS_MASTER_V1.0.md`는 아직 못 받음
- 상상 탐구 시험 영상·포트폴리오 원고·포트폴리오 캡처 3장: 사용자가 대화 첨부로 받아 보관(저장소에 없음). 시험 대본은 창작 독백 「자석」(이삿날 저녁 원룸, 언니 혜원이 냉장고 자석을 떼며 문가의 동생에게 같이 살자고 돌려 말함)
- **HyperFrames**(HTML→MP4 오픈소스, Apache-2.0): Claude Code 플러그인 `hyperframes@hyperframes`로 시험 사용. 사용 기록(telemetry)은 **꺼 둠**(사용자 결정 전). 사용자의 클라우드 환경 "sokmal-web"에 자동 설치 setup script 저장됨(다른 계정·환경에는 없음)
- Higgsfield 계정은 무료 플랜이라 GPT Image 모델 사용 불가(유료 플랜 필요)였음
- 비용 추정(대략, 확인 필요): 작품 1개 탐구 텍스트 AI 약 500원 / AI 이미지 1장 40~180원 / AI 영상 8초 약 1,000원. 1인 월 4작품: 무료 그림 방식 약 2,000원, +이미지 약 3,500원, +영상 약 2만 원
- 발표 PDF·소개 슬라이드: 사용자 보관

## 8. 다른 Claude 세션과 주고받는 법
- 이 저장소를 고친 세션은 끝나기 전에 **아래 "작업 기록"에 한 줄씩 추가**하고, 5-2 목록의 상태를 고쳐 주세요.
- main에 올리는 것(= 배포)과 브랜치 삭제는 **사용자에게 먼저 확인**받아요. 작업은 별도 브랜치에서 해요.
- SOKMAL 저장소는 이 저장소 세션에서 고치지 않아요(동시에 고치면 충돌).

### 작업 기록
| 날짜 | 누가(세션) | 한 일 | 남은 일·주의 |
|---|---|---|---|
| 12-02 | 원래 작업 세션 | HANDOFF 0장·5-2·6~8장 최신화 | 다른 Claude 작업 후 이 표에 이어서 적기 |
| 12-02 | 다른 Claude 세션 | 통합 계획서 `docs/integration-plan.md` 작성(코드·SQL 실행 없음). 같은 날 SOKMAL 소개 페이지를 사전 신청용으로 바꿔 배포(sokmal-web main a5f64ea) — 배우의 저장소 소개 구역 포함, 링크 없음 | 구현은 계획서 순서대로(SQL → SOKMAL → 자료 옮기기 → 이 저장소). 이 저장소 코드는 안 고침 |
| 12-02 | 다른 Claude 세션 | 계획서에 무료 횟수·사전 신청자 2배·여는 시점·요금 정하는 방법·보관 기간·안내 메일 초안 반영, HANDOFF 4장에 12-02 결정 추가 | 미정: 사투리 무료 기간, 메일 발송 서비스, 개인정보 처리방침, 월 AI 예산 (계획서 7절) |
| 12-02 저녁 | 다른 Claude 세션 | (SOKMAL 저장소에서) 003 SQL 실행, 관리자 이메일 로그인 · 대기 명단 · 승인 상태를 Supabase로 옮겨 배포. 이 저장소는 HANDOFF · 계획서 진행 표만 갱신 | 5-C 시작 가능. 무료 체험 스위치는 꺼짐, AI 키도 꺼짐 |
