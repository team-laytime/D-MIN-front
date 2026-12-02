# 서버 통합 체크리스트 (front · server · dataset · optimization · infra)

화면이 지금은 `public/data/*.json`을 읽고 엔진 · 전처리 · 리스크를 브라우저에서 직접 부르며, 계정 · 체선료 · 계약은 목업이다.
이것을 **D-MIN-server API 하나로 바꾸는 작업**의 단계와 진행 상황을 이 문서 한 곳에서 본다. 단계를 끝내거나 막히면 이 문서를 고친다.

- 시작: 2026-12-02. 서버로 옮기기 전 화면은 태그 `pre-server-integration`.
- 서버 규칙 · API는 D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`과 노션 「Spring 서버 API 명세」가 기준이다.
- 관련 이슈: 이 저장소 #14(화면이 엔진을 직접 부르는 구조를 `/api` 경유로).

## 원칙

1. **서버가 기준이다.** 화면이 계산하던 값이 서버 응답에 없으면 화면에서 다시 계산하지 않고 서버 쪽 이슈로 올린다(서버는 명세에 없는 결정을 ADR로 남긴다).
2. **보이는 화면은 바꾸지 않는다.** 배치 · 디자인 · 문구는 그대로 두고 데이터를 가져오는 곳만 바꾼다. 바꿔야 하면 먼저 합의한다.
3. **서버 호출은 `src/lib/api.js` 한 곳을 거친다.** 화면 · 상태 코드에서 `fetch`를 직접 쓰지 않는다(세션 쿠키 · `X-XSRF-TOKEN` · `Idempotency-Key` · ProblemDetail 오류 · 401 처리 · 커서 목록).
4. **옮긴 화면의 옛 코드는 그 단계에서 지운다.** 목업 · JSON 읽기 · 브라우저 계산을 남겨 두지 않는다.
5. 서버 값 규칙: 금액은 USD **센트 정수**(화면에서 다시 반올림하지 않음), 소수는 **문자열**(`"18000.50"`), 시각은 `+09:00` ISO, 엔진 · 파서 JSON 덩어리는 snake_case 그대로, 서버 봉투는 camelCase.

## 로컬에서 돌려 보기

D-MIN-infra `local/README.md`(로컬 개발 전용, 배포와 상관없음).

```bash
# 작업 폴더(저장소들이 나란히 있는 곳)에서
docker compose -f D-MIN-infra/local/compose.yaml up -d --build   # DB · Redis · 엔진 · 전처리 · 리스크 · 서버
node D-MIN-front/tools/real-data/build_reference_data.mjs         # 기준정보(처음 한 번)
D-MIN-infra/local/reset.sh                                        # DB를 지우고 1년 묶음 적재(약 15초)
cd D-MIN-front && npm run dev                                     # http://localhost:5175 (/api → 127.0.0.1:8080)
```

| 계정 | 로그인 | 만드는 법 |
|---|---|---|
| 시스템 관리자 | `admin` / `admin1234` | 서버 `local` 프로필이 만든다 |
| 스케줄러 · 이용자 | 사번 / 신청 때 비밀번호 | 화면 「회원가입」 → 관리자가 확인 체크 후 승인 |
| 체선료 지불 · 계약 담당 | 사번 | 관리자가 권한 변경으로 준다(가입 신청으로는 못 고름) |

## 단계별 체크리스트

표시: `[x]` 끝남 · `[ ]` 남음 · **막힘**은 아래 「막힌 것」 표 참고.

### 0단계. 로컬 통합 환경 — 끝남
- [x] DB · Redis · 엔진 · 전처리 · 리스크 · 서버를 compose 하나로(D-MIN-infra#34)
- [x] vite `/api` 프록시(D-MIN-front#15)
- [x] 서버 상태 `GET /api/system/status` db · engine · prep UP, 화면 경유 로그인 · 로그아웃
- [x] 실행 진행 SSE가 vite 프록시를 지나 끝까지 온다

### 1단계. 데이터 적재 — 끝남
- [x] 기준정보 JSON(선석 24 · 부두 묶음 10 · 제품군 33 · 선박명표 687)을 지금 화면 값으로 생성(`tools/real-data/build_reference_data.mjs`, 결과는 저장소 밖)
- [x] 재고 보정을 D-MIN-dataset으로 이관(`python -m laytime_data.tank_plan`, D-MIN-dataset#2). 앞으로 데이터 팀이 재고 보정까지 끝난 1년 묶음을 공유한다
- [x] 1년 묶음 적재: 입항 5,762 · 과거 실적 37,511 · 탱크 설정 7 · 생산계획 371 · 기상 92,028시간 · 여유 시간
- [x] 2025-11-09 09:00 계획 입력 83척(화면 규칙과 배 하나하나까지 같음) → 실행 SUCCEEDED(A · B · C · 리스크 · 규칙 보고서)
- [x] 버그: 서버가 엔진 요청에 계획 기간을 빠뜨려 실행이 실패 → D-MIN-server#155. 엔진 기본값도 3일로 → D-MIN-optimization#11
- [ ] 03-03 · 10-03 시연 날짜의 B 선택(강풍 · 탱크)이 화면 기록과 같은지 — 4단계에서 화면으로 확인
- [ ] 시연 요청 3건의 단독 반영 미리 계산이 끝까지 도는지 — 4단계에서 확인

### 2단계. 서버 호출 공통 · 로그인 — 코드 끝남, PR 전
- [x] `src/lib/api.js`: 공통 호출(쿠키 · XSRF · 요청 키 · ProblemDetail · 401 → 로그인 화면 · `listAll`)
- [x] `src/lib/auth.js`: 로그인 · 로그아웃 · `GET /api/auth/me`(새로고침해도 로그인 유지) · 계정 신청. 서버 역할 → 화면 역할(SCHEDULER → scheduler · VIEWER → user · PAYER → payer · CONTRACT → contract · ADMIN → 관리자 화면)
- [x] 화면에 보이는 이름 · 직함 · 팀 · 담당 부두를 서버 계정 값으로
- [x] 목업 계정(아이디 = 역할, 비밀번호 1234)과 로그인 없이 열리던 `?view=admin` 삭제
- [x] 빌드 · 단위 테스트 53개 통과
- [ ] 브라우저에서 역할마다 로그인해 첫 화면 · 메뉴 확인(스케줄러 · 이용자 · 관리자, 지불 · 계약은 권한 변경 뒤)
- [x] PR(D-MIN-front#18)

### 3단계. 기준 시각 · 계획 조건 · 운영 현황
서버: INPUT-01 · 02 · 03 · 06 · 07 · 08 · 09 · 12 · 13 · 14, OPS-01, BERTH-01
- [ ] 상단 기준 시각 고르기: `GET /api/datasets` · `/datasets/{id}/snapshots` → `POST /plan-inputs/from-snapshot` → `PUT /plan-inputs/current`
- [ ] 계획 조건 보기: `GET /plan-inputs/{id}/payload` · `/operating-conditions` · `/presets`
- [ ] 계획 조건 고치기: `PATCH /plan-inputs/{id}`(ETA · 사용 불가 구간 · 고정 · 조절값, `baseVersion`, 409 STALE 처리) · `PUT /requirements`
- [ ] 변경 이력: `GET /plan-inputs/{id}/history`
- [ ] 운영 현황 지도 · 재생: `GET /ops/snapshot`
- [ ] 선석 이름 · 부두 묶음 · 하역팀 · 좌표를 `GET /berths`에서(그 뒤 `dataset.js` 부두 규칙 · `seaRoutes.js` `BERTH_GEO` · `teams.js` 삭제)
- [ ] 지울 것: `public/data/*.json` 읽기, `tools/real-data/build_dataset.py` · `build_vessel_ref.py`

### 4단계. 후보 계산 · 비교 · 리스크 · 확정 (이슈 #14)
서버: RUN-01~05, CAND-01~04, RISK-01 · 02, DECISION-01, AGENT-01
- [ ] 「다시 계산」: `POST /api/runs`(`Idempotency-Key`) → `GET /runs/{id}/events` SSE(`addEventListener('run')`, 끝나면 `close()`) · 취소 `POST /runs/{id}/cancel`
- [ ] 후보 비교 표 · 탱크 · 선박 근거: `GET /runs/{id}/candidates` · `/candidates/{A|B|C}/tanks` · `/vessels/{id}/evidence`
- [ ] 리스크 · 확인 체크: `GET /runs/{id}/risks`, `PUT · DELETE .../risks/{riskId}/check`
- [ ] 단독 반영 미리 계산: `GET /runs/{id}/what-ifs`(서버가 자동으로 줄 세움)
- [ ] 확정 · 취소: `POST /runs/{id}/decisions`(판단 근거 · 참고 사례)
- [ ] 보고서 요약: `GET /runs/{id}/agent-report`(에이전트 꺼짐이면 규칙 보고서)
- [ ] 화면이 계산하던 값과 서버 응답을 칸마다 대조 → 서버에 없는 값은 서버 이슈로
- [ ] 지울 것: `dataset.js`의 `/engine` · `/prep` · `/risk` 직접 호출(13곳) · `Compare.jsx` · `state/app.jsx`의 직접 호출, `cache.js`(IndexedDB), `presets.js`의 B 고르기, `risk.js` 문구 규칙. 테스트 목(`precedentDiagnostics.test.js`) 함께

### 5단계. 조건 변경 요청 · 메일함 · 통보 메일 · 확정 일정 · 메모
서버: INCIDENT-01 · 02 · 04 · 05, ALERT-01 · 02, MAIL-01~06, REPORT-01, SCHEDULE-01, OPS-02, NOTE-01
- [ ] 조건 변경 요청 목록 · 한꺼번에 결정 · 되돌리기(시연 요청 메일 3건은 서버가 만든다)
- [ ] 메일함 · 읽음
- [ ] 확정 통보 메일: 받는 곳 · 템플릿 · 미리보기 · 기록 · 첨부(json을 받아 화면이 파일을 그림) · 보고서
- [ ] 확정 일정(이용자): 담당 부두를 서버 `myPierCodes`에서(지금 `Schedule.jsx`는 '3' 고정) · 모니터링
- [ ] 선박 메모(나만 보기 · 멘션)
- [ ] 지울 것: `workspace.js`의 확정 이력 · 메일 · 메모 · 받은 메일 상태 저장, `incidents.js` 시연 메일 만들기, `mailGroups.js`

### 6단계. 유사 사례
서버: PRECEDENT-01, DECISION-04
- [ ] 비교 조건 · 사례 검색을 서버로(`precedent-index.json` 읽기 삭제)
- [ ] **막힘**: 「전체 상황 비교」(#12)는 서버에 없음

### 7단계. 체선료 지불 · 계약 문서 — 막힘
서버: CLAIM-01~20, CONTRACT-01~11 (API는 있음)
- [ ] `src/lib/demurrageApi.js` 속을 `api.js`로(함수 이름 · 돌려주는 꼴 유지, `docs/backend-guide.md`)
- [ ] `src/state/useContract.js`에 서버 호출 층 만들기
- [ ] **막힘**: 청구 · 계약 래퍼 HTTP 서버가 없음, 시연용 청구 · 계약 데이터 없음

### 8단계. 관리자 — 끝남(D-MIN-front#19 · 서버 문서 D-MIN-server#158)
서버: AUTH-05~10. 서버 문서: D-MIN-server `docs/onboarding/domains-identity.md`
- [x] `src/lib/accounts.js`를 서버로: 가입 신청(승인 대기 · 반려) + 계정(활성 · 비활성) + 처리 이력을 받아 화면 한 목록으로 합침(사번이 화면 id). 함수 이름 · 모양은 그대로라 `Admin.jsx`는 처리 함수가 응답을 기다리게만 바꿈(화면 그대로)
- [x] 확인 체크 · 승인 · 반려 · 권한 변경 · 활성/비활성을 서버 API로. 규칙 검사(체크 없이 승인 불가 · 반려 사유 · 역할에 맞는 팀 · 다른 창에서 바뀜 409)는 서버가 하고 화면은 서버 문구를 보임
- [x] 가짜 계정 · 브라우저 저장소 삭제, 단위 테스트를 서버 응답 → 화면 모양 · 화면 처리 → 서버 요청 검사로 바꿈
- [x] 실제 front 코드로 로컬 서버 확인: 신청 → 체크 · 승인 → 사번 로그인(담당 부두) → 비활성화(다음 요청 401) → 활성화 → 권한 변경 · 낡은 값 409, 반려(빈 사유 400 · 반려 사번 로그인 401)
- [ ] 브라우저에서 관리자 화면 클릭 확인
- 바뀐 동작: 다른 창에서 이미 활성화(비활성화)한 계정을 또 같은 상태로 바꾸면 예전엔 오류였으나 서버는 그대로 성공(이력 안 남김)
- 남은 것: 화면 권한 변경 선택지는 스케줄러 · 이용자 둘뿐이라 체선료 지불 · 계약 담당을 화면에서 줄 수 없음(지금은 API로). 선택지를 늘리면 화면이 바뀌므로 합의 필요. 목록은 지금 전부 받아 화면에서 나눔(계정이 많아지면 서버 쪽 번호로)

### 9단계. 정리 · 배포
- [ ] vite `/engine` · `/prep` · `/risk` 프록시 삭제
- [ ] D-MIN-infra `front/default.conf.template`의 `/engine/` · `/prep/` · `/risk/`와 `DMIN_ENGINE_TOKEN` 삭제, 엔진 smoke 정리(이슈 #14)
- [ ] 클라우드(EKS) 서버에 기준정보 · 1년 묶음 적재(아래 「막힌 것」)
- [ ] README · `docs/frontend-guide.md`의 실행법을 서버 기준으로

## 막힌 것 · 다른 팀에 필요한 것

| 무엇 | 왜 막혔나 | 맡을 곳 |
|---|---|---|
| 서버 CI | `CI` 워크플로가 수동으로 꺼져 있어 PR 검사가 돌지 않는다 | server |
| 클라우드 DB 데이터 | 스키마는 Flyway가 올림. 기준정보 로더가 `@Profile("local")`이라 클라우드에서 기준정보를 넣을 수 없고, 그래서 묶음 적재도 422 | server |
| 체선료 · 계약 화면 | 서버가 부르는 청구 래퍼(D-MIN-claim#6) · 계약 래퍼(D-MIN-contract#23) HTTP 서버가 없음. 시연용 청구 · 계약 데이터를 넣는 코드도 없음 | claim · contract · server |
| 유사 사례 「전체 상황 비교」 | 이 저장소 #12(12-02)의 상황 비교 검색이 서버에 없음(서버는 조건 하나씩 비교만) | server · 사례 담당 |
| 에이전트 보고서 | D-MIN-agent가 뼈대뿐. 그동안 서버 규칙 보고서(`AGENT_DISABLED`) | agent |
| 활동 기록 화면 | 서버는 로그인 기록만 남기고 읽는 API가 없음(화면은 메뉴에서 빠져 있어 급하지 않음) | server(필요하면) |
| 「시연 초기화」 메뉴 | 서버 데이터는 추가만 하는 표라 화면에서 되돌리는 API가 없음(설계). 로컬은 `reset.sh` | 메뉴 처리 결정 |
| 확정 전 메일 예시 미리보기 | 서버도 아직 front 예시를 씀(server ADR 0013 T-18) | server |
| 공공데이터(AIS · 입항 신고) | 서버 코드는 있음. 서비스 키가 없어 DB가 비어 있음(지금 화면은 안 씀) | 키 발급 |
| 기상 예보 · 탱크 재고 자동 수집 | 출처가 정해지지 않아 묶음 값을 그대로 씀(server T-14) | 팀 결정 |
| 작업 여유(`buffer/`) | 지금 묶음은 재고 보정 전 물량 기준(줄인 27척). 다음 묶음부터 `export_optimizer → tank_plan → buffer_multiplier` | dataset |
| 서버 입력 오류 문구 | 검증 오류가 영어 기본값(`must not be blank`). 화면은 자주 나오는 것만 바꿔 보임 | server |
| 가입 신청 팀 목록 | 서버 설정(`dmin.identity.teams`)과 `src/lib/accounts.js`에 따로 있음. 조회 API 없음 | server |
| 체선료 지불 · 계약 담당 부여 | 관리자 화면 권한 변경 선택지가 둘뿐(화면을 바꾸려면 합의) | front · 팀 결정 |

## 정한 것

| 날짜 | 무엇 |
|---|---|
| 12-02 | 적재할 묶음은 `dataset_laytime`의 1년치 `optimizer_2025-01-01`(재고 보정까지 끝난 것) |
| 12-02 | 재고 보정은 D-MIN-dataset이 한다(최적화 팀과 합의). 결과를 옛 묶음과 바이트 비교하지 않는다 |
| 12-02 | 기준정보는 지금 화면 값으로 한 번 만들고, 그 뒤로는 만든 JSON이 기준(데이터 팀이 묶음과 함께 관리) |
| 12-02 | 계획 기간 기본은 3일. 서버는 엔진에 늘 `horizon.days`를 보내고 엔진 기본값도 3일 |
| 12-02 | 로컬 통합 환경은 Docker(서버를 이미지 안에서 JDK 25로 빌드). 에이전트는 끄고, 청구 · 계약 래퍼는 띄우지 않는다 |
| 12-02 | 보이는 화면은 바꾸지 않는다. 예외: 계정 신청이 실패했을 때만 로그인 화면과 같은 모양의 오류 상자 |

## PR

| 저장소 | PR | 내용 | 상태 |
|---|---|---|---|
| D-MIN-server | #155 | 엔진 요청에 계획 기간 `horizon.days` | 머지 |
| D-MIN-optimization | #11 | 계획 기간 기본 3일 · `make_tank_plan` 이관 안내 | 머지 |
| D-MIN-dataset | #2 | 재고 보정(`tank_plan`) 이관 | 머지 |
| D-MIN-front | #15 | `/api` 프록시 · 기준정보 생성 스크립트 | 머지 |
| D-MIN-infra | #34 | 로컬 개발 전용 통합 환경 | 리뷰 대기 |
| D-MIN-front | #18 | 서버 로그인 · 공통 호출 · 이 문서(2단계) | 리뷰 대기 |
| D-MIN-front | #19 | 관리자 화면을 서버로(8단계, #18 위) | 리뷰 대기 |
| D-MIN-server | #158 | 계정 · 로그인 · 관리자 도메인 가이드 | 리뷰 대기 |
