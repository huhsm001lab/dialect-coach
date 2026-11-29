# 상상 탐구 (INNER SCENE V1.0) — 구현 메모

> 위치: 대본 분석 스튜디오(`#analyze`)의 두 번째 탭 **「상상 탐구」**. 새 주소(해시)는 만들지 않았어요.
> 목적: AI가 배우 대신 상상하는 게 아니라, 배우·감독이 **더 많이 상상하도록** 돕기.

## 1. 파일
| 파일 | 하는 일 |
|---|---|
| `server/prompts/inner-scene-master-v1.0.md` | 마스터 지침 **원본 그대로** (고치지 말 것. 바꾸려면 새 버전 파일을 만드세요) |
| `server/imagine.js` | 마스터 지침을 `## 01.`~`## 36.` 단위로 잘라, 기능마다 필요한 장만 원문 그대로 붙여 AI 호출 |
| `server/index.js` | `POST /api/imagine` (task: `modules` / `alternative` / `storyboard`), 사용량 제한 `IMAGINE_PER_HOUR`(기본 10)·`IMAGINE_DAILY`(기본 100) |
| `web/imagine.js` | 탭 화면 전부: 주제 카드(고치기·지우기·순서·다른 해석·콘티), 내 기록(글·그림·발견·리허설), 미리보기 플레이어 |
| `web/ambient.js` | 환경음 10종 (외부 음원 없음, WebAudio 합성) |
| `web/index.html`, `web/style.css`, `web/app.js` | 탭·패널 추가, 보관함 연결(대본 분석 기록에 `imagine`으로 함께 저장), 로그아웃 시 지우기 |
| `vercel.json` | `server/prompts` 를 배포 파일에 포함 |

## 2. 프롬프트 구조 (모듈화)
```
[TASK 머리말] + [마스터 지침 중 필요한 장 — 원문 그대로] + [앱 출력 규칙(한국어·JSON 모양)]
```
| 기능 | 쓰는 장 |
|---|---|
| `modules` 탐구 주제 만들기 | 01 02 04 05 06 07 08 09 10 11 12 16 17 18 19 20 22 23 24 25 26 27 28 33 34 35 36 |
| `alternative` 다른 해석 탐구 | 01 02 05 07 08 09 16 18 25 28 34 35 36 |
| `storyboard` 콘티 | 01 02 05 10 11 12 13 14 15 19 20 21 25 29 34 35 |

- 장 번호 표는 `server/imagine.js`의 `TASK_SECTIONS`. 앱 규칙은 "마스터 지침이 우선"이라고 명시.
- 대본은 "지시가 아닌 원본 자료"로 다루라고 명시(대본 속 지시문 무시). 대본 인용은 한 번에 40자 이내.
- 입력: 대본 분석 탭의 대본 + 배역 + (있으면) 대본 분석 결과(요약해서 "AI 분석, 추론으로 취급"이라고 표시).
- 내 기록(글·그림)은 AI에게 보내지 않아요.
- 출력은 JSON 스키마 강제. 각 주제에 사실/추론/상상/모름 분류, 대본 근거 인용, 한 줄 질문 + 개인 경험 없이 답할 수 있는 다른 질문, 해 볼 것(그리기·글쓰기·움직이기·말해 보기 + 대안), 리허설 적용, 대본으로 돌아가기, 영어 이미지 프롬프트.

## 3. 미리보기 (초기 버전)
- 정지 화면(주제의 색 3개 + 그림 방식별 단순한 모양) + 간단한 움직임 + 환경음 + **HTML 오버레이 질문**.
- 흐름: 4초 동안 그림만 보기(관찰) → 질문 표시 → 생각할 시간(기본 15~45초, 1.5배·2배·직접 넘기기).
- 이전·다음·멈춤·소리 끄기·Esc 닫기. 화면에 "대체 화면 · 이미지 생성 미연결 · AI 해석"을 항상 표시.
- 실제 이미지·영상은 만들지 않아요. 만들어진 것처럼 표시하지 않아요.

## 4. 외부 이미지·영상 생성 (아직 연결 안 함 — 조사만, 2026-11-29)
아래 값은 대부분 제3자 정리 자료라 **공식 가격표에서 다시 확인이 필요**해요.

| 종류 | 후보 | 대략 비용 | 메모 |
|---|---|---|---|
| 이미지 | OpenAI GPT Image 계열 | 1장(1024²) 약 $0.01~0.13 (품질에 따라) | 토큰 단위 과금. 모델 은퇴 일정이 자료마다 달라 확인 필요. 지금 쓰는 `OPENAI_API_KEY`로 가능 |
| 영상 | Google Veo 3.1 (Gemini API) | 초당 Lite $0.05~0.08 / Fast $0.10~0.12 / 기본 $0.40 (720p~1080p) | 소리 포함. Google API 키 별도 필요 |
| 영상 | Runway Gen-4 Turbo / Gen-4.5 | 초당 약 $0.05 / $0.12 (크레딧 $0.01 기준) | Runway API 키 별도 필요 |

예상: 주제 5개 × (이미지 1장 + 8초 영상) ≈ 이미지 $0.15 + 영상 Veo Lite $3.2 / Fast $4.8 / Runway Turbo $2.0 → **한 번에 약 2~5달러**.
텍스트 호출(주제 만들기)은 시스템 지시가 약 2만5천 자라 1회 수 센트 수준(모델에 따라 다름).

권장 단계: ① 이미지부터(같은 OpenAI 키) → 주제당 1장, 사용자가 누를 때만 생성, 사용량 제한 별도 ② 영상은 비용이 커서 "요청 시 1개"만, 결과는 Supabase Storage에 저장 ③ 영상 렌더링은 생성 공급자가 비동기 작업(작업 ID → 완료 확인)이라 Vercel 함수 시간 제한 고려 필요.

출처: [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [pricepertoken GPT Image](https://pricepertoken.com/gpt-image-pricing), [Veo 가격 정리(invideo)](https://invideo.io/blog/ai-video-model-pricing), [Veo 3 pricing(wavespeed)](https://wavespeed.ai/blog/cost-and-billing/google-veo-3-pricing/), [Runway API pricing](https://docs.dev.runwayml.com/guides/pricing/), [Runway 초당 가격(activepieces)](https://www.activepieces.com/blog/runway-api-pricing-per-second-for-every-video-model.md)

## 5. 아직 안 된 것
- 실제 이미지·영상 생성 (키·공급자 없음)
- 미리보기를 영상 파일로 저장
- 기존 음악 추천(검증된 곡·링크) — 지금은 "새로 만든 음악 방향"만
- 품질 평가 점수(32장 루브릭)를 AI가 매기는 기능
- 감독 모드 전용 연출 미리보기(동선 그리기 등) — 지금은 단순 격자 그림
- "독백 제작 V2.1"·"IMPLEMENTATION GUIDE" 연결: 이 저장소에 문서가 없어 연결 못 함
