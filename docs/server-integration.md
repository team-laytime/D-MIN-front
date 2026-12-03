# 서버 통합 체크리스트 (front · server · dataset · optimization · infra)

화면이 `public/data/*.json`을 읽고 엔진 · 전처리 · 리스크를 브라우저에서 직접 부르던 것을 **D-MIN-server API 하나로 바꾸는 작업**의 단계와 진행 상황을 이 문서 한 곳에서 본다. 단계를 끝내거나 막히면 이 문서를 고친다.
이 저장소의 서버 연동 문서는 이것 하나다(옛 화면 가이드 · 백엔드 가이드 · 체선료 API 문서는 서버 문서로 대체해 지움).

- 시작: 2026-12-02. 서버로 옮기기 전 화면은 태그 `pre-server-integration`.
- 서버 규칙 · API는 D-MIN-server `README.md` · `docs/adr/` · `docs/onboarding/`과 노션 「Spring 서버 API 명세」가 기준이다.
- 관련 이슈: 이 저장소 #14(화면이 엔진을 직접 부르는 구조를 `/api` 경유로).
- 담당: 1~5 · 8단계 front · server 통합팀(끝남), 6단계 **에이전트 팀**, 7단계 청구 · 계약 팀 · 서버, 9단계 배포 · 클라우드 DB **인프라 팀**.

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

### 2단계. 서버 호출 공통 · 로그인 — 끝남(D-MIN-front#18)
- [x] `src/lib/api.js`: 공통 호출(쿠키 · XSRF · 요청 키 · ProblemDetail · 401 → 로그인 화면 · `listAll`)
- [x] `src/lib/auth.js`: 로그인 · 로그아웃 · `GET /api/auth/me`(새로고침해도 로그인 유지) · 계정 신청. 서버 역할 → 화면 역할(SCHEDULER → scheduler · VIEWER → user · PAYER → payer · CONTRACT → contract · ADMIN → 관리자 화면)
- [x] 화면에 보이는 이름 · 직함 · 팀 · 담당 부두를 서버 계정 값으로
- [x] 목업 계정(아이디 = 역할, 비밀번호 1234)과 로그인 없이 열리던 `?view=admin` 삭제
- [x] 빌드 · 단위 테스트 53개 통과
- [x] 브라우저에서 역할마다 로그인해 첫 화면 · 메뉴 확인(스케줄러 · 이용자 · 관리자, 지불 · 계약은 권한 변경 뒤) — 12-02 확인
- [x] PR(D-MIN-front#18)

### 3단계. 기준 시각 · 계획 조건 · 운영 현황 — 끝남(D-MIN-front#20)
서버: INPUT-01 · 02 · 03 · 06 · 07 · 12 · 13 · 14, BERTH-01. 변환 층: `src/lib/serverPlan.js`
- [x] 상단 기준 시각 고르기: `GET /datasets` · `/datasets/{id}/snapshots`를 예전 `index.json` 모양(바로가기 · 기간 · 선석 겹침)으로. 고른 시각의 계획 입력이 있으면 다시 쓰고(같은 데이터 · 시각 · 기간 중 최근), 없으면 `POST /plan-inputs/from-snapshot`, 그리고 `PUT /plan-inputs/current`
- [x] 계획 조건(scen): `GET /plan-inputs/{id}/payload` · `/operating-conditions` · `/berths` · `/incidents` · `/requirements`를 예전 `buildScen`과 같은 칸 이름으로. 11-09 09:00에서 예전 데이터 파일로 만든 것과 칸마다 비교: 배 83척 · 선석 24 · 탱크 시작 재고 7묶음 · 기준 시각에 접안 중 5척 · 기존 계획 83척 · 야간 도선 기준이 같음(다른 것은 아래 「막힌 것」의 Laycan 구분 하나)
- [x] 계획 조건 고치기: 화면에서만 바꿔 두고, **계획 조건 화면을 떠날 때 · 다시 계산 · 조건 변경 결정 · 되돌리기 · 다른 기준 시각 · 로그아웃** 때 마지막으로 저장한 상태와의 차이(ETA · 사용 불가 구간 · 고정 · 조절값)를 `PATCH /plan-inputs/{id}` 한 번으로 보냄(`baseVersion`, 한 번 = 새 버전). 서버는 보낼 때마다 계획 조건 전체 사본(약 1.2MB, 지울 수 없음)을 쌓으므로 칸마다 보내지 않는다. 같은 칸을 여러 번 고쳐도 변경 하나, 고쳤다가 되돌리면 보내지 않음. 서버가 거절하면 마지막 저장 상태로 되돌리고 오류 문구. 요청 메일로 생긴 구간 · 고정은 결정 · 되돌리기로만 바뀜. 계획 조건 화면에서 고친 뒤 브라우저 탭을 바로 닫으면 그 변경은 보내지 않음
- [x] 탱크 재고 흐름 · 야간 도선 · 풍속 · 기준 시각에 접안 중인 배는 서버 값(확정 뒤에는 서버가 확정 계획 기준으로 바꿔 줌)
- [x] 데이터는 스케줄러로 로그인한 뒤에만 읽음(서버 계획 API는 스케줄러 전용)
- [x] 지운 것: `public/data/*.json` 읽기, 하역 속도 직접 계산(`/prep`), `buildScen` · `tankFlows`, `dataset.js`는 이름 · 분류 도우미만
- [x] 변경 이력(선박 카드 · 메일함): 서버 `GET /plan-inputs/{id}/history`로 채움(열 때 · 저장한 뒤 · 결정 뒤). 다른 스케줄러가 고친 것도 보임(D-MIN-front#21)
- [ ] 운영 현황은 계획 조건(scen)으로 그림 — 서버 `GET /ops/snapshot`(확정안 기준)으로 바꿀지 결정
- [ ] 선석 이름 · 좌표는 서버 값으로 받지만 `seaRoutes.js`(바다 경로) · `teams.js`(가상 하역팀)는 남음
- [x] `tools/real-data/build_dataset.py` · `build_vessel_ref.py` 삭제

### 4단계. 후보 계산 · 비교 · 리스크 · 확정 (이슈 #14) — 끝남(D-MIN-front#20)
서버: RUN-01 · 02 · 03 · 05, CAND-01 · 02 · 04, RISK-01 · 02
- [x] 처음 열 때 · 「다시 계산」: `POST /api/runs` → `GET /runs/{id}/events` SSE(`run` 이벤트, 실행과 보고서가 끝나면 닫음, 끊기면 GET으로 다시) → `/candidates` · `/candidates/{A|B|C}/tanks` · `/risks`를 예전 `rankSims` · `fetchRisks` 모양으로. 진행 표시는 실행 단계(RATES · A · B/C)에서
- [x] 같은 입력 버전은 서버의 최근 실행(`GET /runs/latest`, D-MIN-server#159)을 이어 받고, 없으면 접수(같은 조건이면 서버가 결과를 다시 써 몇 초)
- [x] B(상황형)는 서버가 고름, A 동점 규칙도 서버(`sameAsA`)
- [x] 리스크 확인 체크: `PUT · DELETE …/risks/{id}/check`, 처음 열 때 서버 확인 표시를 받음
- [x] 단독 반영 미리 계산: 서버가 실행 뒤 자동으로 줄 세움, 화면은 `GET /runs/{id}/what-ifs`를 끝날 때까지 10초마다
- [x] 로컬 서버에서 실제 front 함수로 확인: 실행 접수 → SSE → 후보 A $200,972.95 · B $225,957.46 · C $214,194.48 · 리스크 3후보 · 미리 계산 3건
- [x] 지운 것: 엔진 · 전처리 · 리스크 직접 호출과 작업 조회 · 취소, `cache.js` IndexedDB(지문 `hashText`만 남김), `presets.js` B 고르기, vite `/engine` · `/prep` · `/risk` 프록시, `precedentDiagnostics.test.js`의 옛 계산 흐름 시험 2개
- [x] 브라우저에서 클릭 확인(후보 비교 표 · 배치 그림 · 리스크 그림 · 선박 카드) — 12-02 확인
- [x] 에이전트 보고서(AGENT-01) 화면 연결 → 6단계에서 함(12-03)
- [ ] 03-03 · 10-03 B 선택이 화면 기록(강풍 · 탱크)과 같은지

### 5단계. 확정 · 조건 변경 요청 · 확정 일정 · 메일함 · 통보 메일 · 메모 — 거의 끝남(D-MIN-front#20 · #21)
서버: DECISION-01, INCIDENT-01 · 04 · 05, SCHEDULE-01 · ALERT · MAIL · NOTE
- [x] 확정 · 취소: 화면 기록은 그대로 두고 서버 `POST /runs/{id}/decisions`(SELECT · CANCEL)에도 남김. 서버 확정 번호를 씀, 서버가 거절하면 화면 기록을 되돌리고 오류 문구. 확정 뒤 탱크 재고 흐름만 서버에서 다시 받음
- [x] 적용 중인 확정: 로그인하면 `GET /schedule/confirmed`를 화면 확정 기록으로 받아 둠 → 다른 브라우저 · 새로고침 뒤에도, 이용자(VIEWER)도 같은 확정을 봄
- [x] 확정 일정(이용자): 담당 부두를 서버 계정 `pierCodes`로(전에는 '3' 고정)
- [x] 조건 변경 요청: 서버가 만든 시연 요청 3건을 받음, 한꺼번에 결정 `POST /incidents/decisions`(반영 → 새 버전 + 다시 계산, 미리 계산 결과를 다시 써 약 4초) · 되돌리기 `POST /incidents/decisions/{id}/undo`. 결정 뒤 계획 조건 · 요청 상태를 다시 읽음
- [x] 로컬 서버 확인: 확정 일정 83척 → 화면 확정 v1, 결정(안전재고 상한 75% 반영 · 나머지 반영 안 함) → 다시 계산 → 되돌리기 → 조건 · 요청 상태 원래대로
- [x] 메일함: 서버 받은메일함(`GET /alerts`, 30초마다)을 화면 메일 목록에 넣음 — 다른 스케줄러의 확정 · 취소, 이용자가 받는 통보 메일(첨부는 확정 기록으로 그림), 멘션. 변경 이력 · 조건 변경 요청 · 화면 확정과 겹치는 것은 뺌. 읽음은 `PUT /alerts/{id}/status`
- [x] 확정 통보 메일 · 메일 쓰기: 화면이 만든 메일을 보낸메일함에 두고 서버 `POST /mails`(NOTICE · MANUAL)에도 기록 → 그 부두를 맡은 이용자의 받은메일함에 들어감
- [x] 선박 메모: 선박 카드를 열면 서버 메모(`GET …/notes`), 쓰기 · 지우기 서버로. @표시는 태그로 남김(모두에게 보임)
- [x] 로컬 서버 확인: 5부두 이용자 가입 · 승인 → 스케줄러 변경 이력 · 메모 쓰기 · 지우기 → 5부두 통보 메일 기록 → 이용자 받은메일함에 첨부와 함께 → 화면 메일 목록(확정 v1에 이어짐) → 읽음
- [x] 통보 메일 내용도 서버로: 받는 곳 `GET /mail-groups?decisionId=`(생산계획팀은 확정안에 그 탱크 묶음 배가 있을 때만, 서버 ADR 0013), 미리보기 `POST /mails/preview`(고친 제목 · 본문의 태그를 서버가 채움, 잠깐 멈췄을 때 다시 받음), 보내기는 템플릿을 보내 서버가 채워 기록. 바꾸기 전 비교: 템플릿 4개 같음, 받는 곳 12곳 중 11곳 메일이 글자까지 같음(입출항은 서버가 야간 도선 제한 대상을 더 정확히 넣음)
- [ ] 확정 전 예시 미리보기는 아직 화면 예시(`mailSample.js`) — 서버에 없음(서버 T-18)
- [ ] 메모 공개 범위(나만 · 스케줄러만 · 모두) · 사람 멘션(사용자 id) — 화면에 고르는 칸이 없어 모두 공개 · 태그로만 남김
- [ ] 확정 화면의 참고 사례(precedentRef)는 서버로 보내지 않음(6단계, 에이전트 팀이 서버 사례 검색으로 바꾼 뒤)
- [ ] 화면 확정 기록(`ws.plans`)을 서버 확정 이력(`GET /decisions`)으로 완전히 바꾸기

### 6단계. 유사 사례 · 에이전트 — 에이전트 팀
서버: PRECEDENT-01, DECISION-04, AGENT-01, CAND-01 `preset.selection`, 판단 피드백(`/decisions/{id}/feedback` · `/decision-feedback`). 사례 자료 · 검증 도구(`docs/precedent-*.md` · `docs/fixtures/` · `tools/real-data/*precedent*`)는 에이전트 팀이 쓰도록 그대로 둔다. 화면 규칙은 아래 「에이전트 기능」.
- [ ] 비교 조건 · 사례 검색을 서버로(`precedent-index.json` 읽기 삭제)
- [ ] 「전체 상황 비교」(#12)를 서버로 옮기기(서버는 지금 조건 하나씩 비교만)
- [ ] 확정 때 고른 참고 사례(precedentRef)를 서버 확정에 실어 보내기(서버 ADR 0008 재검증)
- [x] 에이전트 보고서(AGENT-01) 화면 연결(4단계에서 넘어옴): 후보 비교 화면 「후보 비교 보고서」 패널. 근거 fact 칩(이름 · 서버가 서식을 붙인 값 · 출처), 규칙 보고서면 「규칙 보고서」 칩과 폴백 사유, 모의 사례 표시, 서버 라벨(가상 데이터 · 의사결정 보조용 · AI 작성)
- [x] 보고서 상태는 실행 SSE의 `agentReport`로 따라감. 실행이 끝나면 보고서를 기다리지 않고 후보 · 리스크를 바로 받고(전에는 보고서가 끝날 때까지 「계산 중」), 보고서가 끝나면 본문을 다시 읽음. 이미 끝난 실행을 이어 받았는데 보고서가 쓰는 중이면 보고서 상태만 SSE로 따라감
- [x] B 전략 판단(CAND-01 `preset.selection`): 후보 표 B 열에 「AI 선택」 · 「규칙 선택」 칩, 「후보 B 산출 근거」에 「Agent가 ○○ 선택 (규칙 기본안: △△)」 · 불확실성 · 근거 id, 또는 규칙 기본안과 폴백 사유
- [x] 판단 피드백 화면(접안 계획 업무 4번 「판단 피드백」): 검토 대기 목록 · 서버 확정 이력(`GET /decisions`)에서 고름, 「실적과 비교」(`POST …/feedback`, 요청 키) → 편차 요약 · 접안 차이 큰 배 표 · 원인(확인된 사실 · 추정 · 미확인) · 교훈 체크 · 검토 완료 / 반려(의견). 확정 화면의 「실적과 비교 · 피드백」 버튼으로도 열림
- [x] 단위 테스트(`src/lib/agent.test.js`): 보고서 → 화면 모델, B 전략 판단 글, 검토 요청, 편차 표 순서, 실적 없음 409
- [x] 로컬 통합 환경에서 에이전트를 켜고 확인(12-03, D-MIN-infra `local/compose.yaml` + agent, 2025 묶음): B 선택(`candidate.b_selection.source = AGENT`), AI 보고서 DONE(사실 검증 통과), 규칙 폴백(에이전트가 400 · 출력 상한일 때 AGENT_FAILED → 규칙 보고서), 피드백 비교(96척 매칭) · 원인 분석 · 검토 완료, 다음 실행 보고서 요청의 `decision_history`(memory:3, memory:1). 화면은 「판단 피드백」을 브라우저로 확인
- [ ] 후보 비교 화면의 「후보 비교 보고서」 · 「B 전략 판단」을 서버가 계산한 실행으로 브라우저에서 확인(로컬 확인 때 화면 쪽 실행이 서버 재시작으로 끊겨 못 봄)
- [ ] EKS에서 같은 흐름 확인: 플랫폼 Secret `dmin-agent-openai`와 api.openai.com 443 허용 뒤(D-MIN-infra `docs/cicd.md`)

### 7단계. 체선료 지불 · 계약 문서 — 막힘
서버: CLAIM-01~20, CONTRACT-01~11 (API는 있음)
- [ ] `src/lib/demurrageApi.js` 속을 `api.js`로(함수 이름 · 돌려주는 꼴 유지, D-MIN-server `docs/onboarding/domains-claim-contract.md` · `docs/integration/claim-wrapper-api.md`)
- [ ] `src/state/useContract.js`에 서버 호출 층 만들기
- [ ] **막힘**: 청구 · 계약 래퍼 HTTP 서버가 없음, 시연용 청구 · 계약 데이터 없음

### 8단계. 관리자 — 끝남(D-MIN-front#19 · 서버 문서 D-MIN-server#158)
서버: AUTH-05~10. 서버 문서: D-MIN-server `docs/onboarding/domains-identity.md`
- [x] `src/lib/accounts.js`를 서버로: 가입 신청(승인 대기 · 반려) + 계정(활성 · 비활성) + 처리 이력을 받아 화면 한 목록으로 합침(사번이 화면 id). 함수 이름 · 모양은 그대로라 `Admin.jsx`는 처리 함수가 응답을 기다리게만 바꿈(화면 그대로)
- [x] 확인 체크 · 승인 · 반려 · 권한 변경 · 활성/비활성을 서버 API로. 규칙 검사(체크 없이 승인 불가 · 반려 사유 · 역할에 맞는 팀 · 다른 창에서 바뀜 409)는 서버가 하고 화면은 서버 문구를 보임
- [x] 가짜 계정 · 브라우저 저장소 삭제, 단위 테스트를 서버 응답 → 화면 모양 · 화면 처리 → 서버 요청 검사로 바꿈
- [x] 실제 front 코드로 로컬 서버 확인: 신청 → 체크 · 승인 → 사번 로그인(담당 부두) → 비활성화(다음 요청 401) → 활성화 → 권한 변경 · 낡은 값 409, 반려(빈 사유 400 · 반려 사번 로그인 401)
- [x] 브라우저에서 관리자 화면 클릭 확인 — 12-02 확인
- 바뀐 동작: 다른 창에서 이미 활성화(비활성화)한 계정을 또 같은 상태로 바꾸면 예전엔 오류였으나 서버는 그대로 성공(이력 안 남김)
- 남은 것: 화면 권한 변경 선택지는 스케줄러 · 이용자 둘뿐이라 체선료 지불 · 계약 담당을 화면에서 줄 수 없음(지금은 API로). 선택지를 늘리면 화면이 바뀌므로 합의 필요. 목록은 지금 전부 받아 화면에서 나눔(계정이 많아지면 서버 쪽 번호로)

### 9단계. 정리 · 배포 — 인프라 팀(EKS · macserver)
인계 문서: D-MIN-infra `docs/server-integration-handoff.md`(D-MIN-infra#37)
- [x] vite `/engine` · `/prep` · `/risk` 프록시 삭제(4단계)
- [x] README 실행법을 서버 기준으로, 옛 도구 · 문서 삭제(`docs/frontend-guide.md` · `backend-guide.md` · `demurrage-review-api.md` · `contract-parser-handoff.md` · `demurrage-payer-memo.md`, `tools/perf`, `build_dataset.py` · `build_vessel_ref.py`)
- [ ] 머지 순서대로 서버 · 엔진 · 화면 이미지 배포(EKS · macserver)
- [ ] D-MIN-infra `front/default.conf.template`의 `/engine/` · `/prep/` · `/risk/`와 `DMIN_ENGINE_TOKEN` 삭제, 엔진 smoke 정리(이슈 #14)
- [ ] 클라우드 DB에 기준정보(ConfigMap, D-MIN-server#161) · 1년 묶음(`POST /api/datasets/import`) 넣기
- [x] GitHub Pages 배포 삭제(`/api`가 없어 쓸 수 없음). 배포는 EKS 하나

## 에이전트 기능 (12-03)

화면은 에이전트(D-MIN-agent)를 부르지 않는다. 서버가 에이전트를 부르고, 실패하면 규칙으로 대신한 결과를 준다. 계약: D-MIN-server `docs/integration/agent-api.md`(보고서 v1)와 에이전트 통합 계약(B 전략 · 판단 피드백 · 판단 기록 재사용). 화면 코드는 `src/lib/agent.js`(API · 변환 · 글) · `src/screens/AgentReport.jsx` · `PlanFeedback.jsx` · `Feedback.jsx`.

| 기능 | 화면 | 서버 API | 실패하면 |
|---|---|---|---|
| 후보 비교 보고서 | 후보 비교 · 확정, 「후보 비교 보고서」 패널(스케줄러) | `GET /runs/{id}/agent-report`(AGENT-01), 상태는 `GET /runs/{id}/events`의 `agentReport` | 서버 규칙 보고서(source RULE) + 「규칙 보고서」 칩 · 폴백 사유 |
| B 전략 판단 | 후보 표 B 열 칩, 「후보 B 산출 근거」 | CAND-01 `preset.selection` `{source, rule, agent, fallback, elapsedMs}` | 규칙 기본안 + 폴백 사유(AGENT_TIMEOUT · AGENT_UNAVAILABLE · NOT_ALLOWED …) |
| 판단 피드백 | 「판단 피드백」 메뉴, 확정 화면 「실적과 비교 · 피드백」 | `POST · GET /decisions/{id}/feedback`, `POST …/feedback/review`, `GET /decision-feedback?status=PENDING_REVIEW` | 실적이 없으면 409 `ERR_ACTUALS_NOT_AVAILABLE` 안내, 분석이 실패해도 편차는 보임(`analysisSource` NONE) |

- 글 속 숫자는 서버가 fact의 서식 값으로 채운 것이다. 화면은 숫자를 다시 만들지 않고, 글마다 근거 fact(이름 · 값 · 출처)를 칩으로 붙인다.
- 보고서 · B 전략 판단 · 분석은 의사결정 보조다. 계산과 확정은 그대로 엔진 · 스케줄러가 하고, 보고서를 기다리지 않고 확정할 수 있다.
- 검토 완료(REVIEWED)한 피드백과 체크한 교훈만, 실적 확인 시각이 지난 뒤의 계산에서 서버가 에이전트에 보낸다(판단 기록 재사용). 반려(REJECTED)는 쓰지 않는다.

## 막힌 것 · 다른 팀에 필요한 것

| 무엇 | 왜 막혔나 | 맡을 곳 |
|---|---|---|
| ~~서버 CI~~ | 로컬 테스트로 대신하기로 해 `ci.yml` 삭제(D-MIN-server#160). macserver 자동 배포도 빠져 인프라 팀이 다시 정함 | — |
| 클라우드 DB 데이터 | 스키마는 Flyway가 올림. 기준정보 로더를 클라우드에서도 돌게 고침(D-MIN-server#161, 손으로 만든 ConfigMap 파일). 묶음 zip은 2.6MB라 Ingress 기본 업로드 한도(1MB)에 걸릴 수 있음 | infra(D-MIN-infra#37) |
| 체선료 · 계약 화면 | 서버가 부르는 청구 래퍼(D-MIN-claim#6) · 계약 래퍼(D-MIN-contract#23) HTTP 서버가 없음. 시연용 청구 · 계약 데이터를 넣는 코드도 없음 | claim · contract · server |
| 유사 사례 「전체 상황 비교」 | 이 저장소 #12(12-02)의 상황 비교 검색이 서버에 없음(서버는 조건 하나씩 비교만) | agent |
| ~~에이전트 보고서~~ | 12-03 에이전트 통합으로 화면 연결(6단계). 에이전트가 꺼져 있거나 실패하면 서버 규칙 보고서 | — |
| 활동 기록 화면 | 서버는 로그인 기록만 남기고 읽는 API가 없음(화면은 메뉴에서 빠져 있어 급하지 않음) | server(필요하면) |
| 「시연 초기화」 메뉴 | 서버 데이터는 추가만 하는 표라 화면에서 되돌리는 API가 없음(설계). 로컬은 `reset.sh` | 메뉴 처리 결정 |
| 확정 전 메일 예시 미리보기 | 서버도 아직 front 예시를 씀(server ADR 0013 T-18) | server |
| 공공데이터(AIS · 입항 신고) | 서버 코드는 있음. 서비스 키가 없어 DB가 비어 있음(지금 화면은 안 씀) | 키 발급 |
| 기상 예보 · 탱크 재고 자동 수집 | 출처가 정해지지 않아 묶음 값을 그대로 씀(server T-14) | 팀 결정 |
| 작업 여유(`buffer/`) | 지금 묶음은 재고 보정 전 물량 기준(줄인 27척). 다음 묶음부터 `export_optimizer → tank_plan → buffer_multiplier` | dataset |
| ~~서버 입력 오류 문구~~ | D-MIN-server#159로 해결(언어가 없어도 한국어, `spring.web.locale: ko`) | — |
| ~~계획 조건 응답의 Laycan 구분~~ | D-MIN-server#159로 해결(`contract.laycanCase`) | — |
| ~~계획 입력의 최근 실행~~ | D-MIN-server#159로 해결(`GET /runs/latest`) | — |
| 시간별 풍속 범위 | 서버 운영 조건은 T − 24h ~ 계획 끝만 줌(예전 화면은 데이터 끝까지). 계획 기간 그림에는 충분 | 확인만 |
| ~~가입 신청 팀 목록~~ | D-MIN-server#159로 해결(`GET /api/auth/teams`, 화면이 처음 열 때 받음) | — |
| 체선료 지불 · 계약 담당 부여 | 관리자 화면 권한 변경 선택지가 둘뿐(화면을 바꾸려면 합의) | front · 팀 결정 |

## 정한 것

| 날짜 | 무엇 |
|---|---|
| 12-02 | 적재할 묶음은 `dataset_laytime`의 1년치 `optimizer_2025-01-01`(재고 보정까지 끝난 것) |
| 12-02 | 재고 보정은 D-MIN-dataset이 한다(최적화 팀과 합의). 결과를 옛 묶음과 바이트 비교하지 않는다 |
| 12-02 | 기준정보는 지금 화면 값으로 한 번 만들고, 그 뒤로는 만든 JSON이 기준(데이터 팀이 묶음과 함께 관리) |
| 12-02 | 계획 기간 기본은 3일. 서버는 엔진에 늘 `horizon.days`를 보내고 엔진 기본값도 3일 |
| 12-02 | 로컬 통합 환경은 Docker(서버를 이미지 안에서 JDK 25로 빌드). 에이전트는 끄고, 청구 · 계약 래퍼는 띄우지 않는다 |
| 12-02 | 유사 사례(6단계)는 에이전트 팀, 배포 · 클라우드 DB(9단계)는 인프라 팀이 맡는다 |
| 12-02 | 보이는 화면은 바꾸지 않는다. 예외: 계정 신청이 실패했을 때만 로그인 화면과 같은 모양의 오류 상자 |
| 12-03 | 에이전트 통합(사용자 승인): 에이전트는 서버만 부르고 화면은 `/api`만 부른다. 후보 비교 보고서 패널 · B 전략 판단 · 「판단 피드백」 메뉴를 더한다(보이는 화면 원칙의 예외) |
| 12-03 | 실행이 끝나면 에이전트 보고서를 기다리지 않고 후보를 보이고 확정할 수 있게 한다(보고서는 의사결정 보조) |

## PR

| 저장소 | PR | 내용 | 상태 |
|---|---|---|---|
| D-MIN-server | #155 | 엔진 요청에 계획 기간 `horizon.days` | 머지 |
| D-MIN-optimization | #11 | 계획 기간 기본 3일 · `make_tank_plan` 이관 안내 | 머지 |
| D-MIN-dataset | #2 | 재고 보정(`tank_plan`) 이관 | 머지 |
| D-MIN-front | #15 | `/api` 프록시 · 기준정보 생성 스크립트 | 머지 |
| D-MIN-infra | #34 | 로컬 개발 전용 통합 환경 | 리뷰 대기 |
| D-MIN-front | #18 | 서버 로그인 · 공통 호출 · 이 문서(2단계) | 머지 |
| D-MIN-front | #19 | 관리자 화면을 서버로(8단계, #18 위) | 머지 |
| D-MIN-server | #158 | 계정 · 로그인 · 관리자 도메인 가이드 | 리뷰 대기 |
| D-MIN-front | #20 | 계획 조건 · 후보 · 리스크 · 확정 · 조건 변경 결정을 서버로(3 · 4 · 5단계, #19 위) | 머지 |
| D-MIN-front | #21 | 메일함 · 통보 메일(서버 미리보기) · 메모 · 변경 이력, 서버 조회로 임시 방편 걷어냄, 옛 도구 · 문서 정리(5 · 9단계, #20 위) | 머지 |
| D-MIN-server | #159 | 최근 실행 · 팀 목록 · Laycan 구분 · 한국어 검증 문구(ADR 0037) | 머지 |
| D-MIN-front | #22 | #19 · #20 · #21이 앞 PR 브랜치로 머지돼 main에 빠진 것 + 정리(문서 · Pages) | 리뷰 대기 |
| D-MIN-server | #161 | 기준정보 로더를 local 프로필 밖에서도(클라우드 DB 적재) | 리뷰 대기 |
| D-MIN-server | #160 | 꺼 둔 CI 워크플로 삭제 | 리뷰 대기 |
| D-MIN-infra | #37 | 인프라 팀 인계(front 정리 · 이미지 순서 · 클라우드 DB 데이터 넣기) | 리뷰 대기 |
