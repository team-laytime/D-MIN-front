# 체선료 청구 검토(지불 담당) — 백엔드 · 서버 연결 안내

지불 담당 화면 두 개(청구 목록 · 청구 검토)는 지금 **목업**입니다. 서버 없이 가짜 API 층이 합성 데이터(SYNTHETIC)를 돌려줍니다.
이 문서는 서버를 붙일 때 바꿀 자리와 데이터 꼴을 정리합니다.

- 계산하는 쪽: D-MIN-claim의 `src/claim/review.py` · `pipeline.py` 함수(JSON → JSON). 이 레포에서는 고치지 않습니다.
- 서버: 위 함수를 HTTP로 감싸서 붙일 예정입니다.
- 프론트에서 바꿀 곳: **`src/lib/demurrageApi.js` 한 파일**입니다. 화면은 이 파일의 함수만 부르므로, 함수 이름과 돌려주는 꼴을 그대로 두고 속을 `fetch`로 바꾸면 됩니다.

## 0. 지금 목업 구조

| 파일 | 하는 일 |
|---|---|
| `src/mock/demurrage/SYN-CLAIM-*.json` | 청구 5건 = **D-MIN-claim 실제 출력**(합성 devclaim · devclaim8, 규칙만)을 날짜만 옮긴 것. `run` 꼴 그대로 + 화면용 칸(§5 끝) |
| `src/mock/demurrage/pool/` | 올리면 붙는 결과(역시 실제 출력): 새 청구 `SYN-CLAIM-820`, SOF를 받은 뒤의 `SYN-CLAIM-802-sof` |
| `tools/demurrage-mock/from_claim.py` | 목업 다시 만들기: claim 레포 파이프라인 출력 → 날짜 옮기기 → 조합별 시나리오 미리 계산(파일 머리에 순서) |
| `src/lib/demurrageApi.js` | 가짜 API 층(가짜 서버 저장소 포함) — **서버가 붙으면 이 파일만 바꿈** |
| `src/lib/demurrage.js` | 표시(금액 · 시각 · 사유 문구)와 목업 계산(고치기 적용, 볼 것 순서, 시나리오) |
| `src/state/useDemurrage.js` | 화면 상태: 고른 청구, 청구마다 지금 고른 시나리오 조합, 가짜 서버 바뀜 알림(`tick`) |
| `src/state/useContract.js`의 `contractTermsOf` | 계약 담당 화면에 같은 배의 C/P가 있으면 그 검토 상태를 함께 보임(목업 연결) — §8 |
| `src/screens/ClaimList.jsx` · `ClaimReview.jsx` · `demurrage.css` | 화면 |

목업 계산은 서버 흉내입니다. 서버가 붙으면 `demurrage.js`의 `applyEdits` · `itemsOf` · `scenarioOf`는 쓰지 않습니다.
표시 함수와 문구 표(`usd`, `timeText`, `EDIT_ERROR`, `REASON` 등)는 그대로 씁니다.

- 처음 보이는 값(대조 · 볼 것 · 의견서 · 시나리오)은 모두 실제 계산 결과입니다.
  - 시나리오는 쟁점 · 감액 후보를 켜고 끄는 **모든 조합**을 실제 `review.scenario()`로 미리 계산해 run의 `scenarios`에 넣었습니다(열쇠 `scenarioKey`).
  - 볼 것은 화면이 `itemsOf`로 다시 만들고, 실제 `review.items()` 출력과 같은지 테스트로 확인합니다.
- 흉내인 것: 고치기 뒤 다시 돌리기(`applyEdits`). 줄 값 · 점검 · 볼 것만 바뀌고 대조 · 의견서 · 시나리오는 그대로입니다. 서버가 붙으면 `review.rerun()`이 다시 대조합니다.

## 1. 화면별 데이터와 부르는 함수

| 화면 · 구역 | 필요한 데이터 | 함수(가짜 API) | 엔드포인트 |
|---|---|---|---|
| 청구 목록 | 청구마다 번호 · 선박 · 항구 · 청구액 · 재계산 · 차이 · 상태 · 빠진 서류 · 볼 것 개수 | `listClaims()` | `GET /claims` |
| 청구 목록 · 받기 | 파일 · 붙여 넣은 메일 본문 → 접수 | `receive(items, by)` | `POST /claims/receive` |
| 청구 목록 · 받은 문서 | 접수 목록(추출 중 · 새 청구 · 기존 청구에 붙음 · 예외) | `listReceipts()`, `removeReceipt(no)` | `GET /receipts`, `DELETE /receipts/{no}` |
| 청구 검토 · 받은 서류 | `run.documents`, 빠진 서류 올리기 | `receive(files, by, { claimId, kind })` | `POST /claims/{id}/documents` |
| 청구 검토 · 계약 조건 | 이 청구 계산에 쓴 용선계약 조건 | (run에 들어 있음: `run.cp_terms`) | 서버가 `item.cp_terms`를 run에 넣어 줌 (§8) |
| 청구 검토 · 요약 | `run.reconcile.claimed` · `recalculated` · `total_diff_cents`, `run.pipeline.blockers`, 지금 조합의 `scenario.amount_cents` | `getRun(id)`, `runScenario(id, choices)` | `GET /claims/{id}/run`, `POST /claims/{id}/scenarios` |
| 볼 것 | `items(run)` (중요한 순서) | `getItems(id)` | `GET /claims/{id}/items` |
| 원문 위치 | 줄 · 공제 줄의 `page` · `quote` | (run에 들어 있음) | — (문서 쪽 이미지는 §5) |
| 청구 줄 / 총 기간 · 공제 줄 / 합계 칸 | `run.extract` | `applyEdits(id, edits, by)` | `POST /claims/{id}/edits` |
| 고친 기록 | `run.edits_log` | `getRun(id)` (또는 `getEdits(id)`) | `GET /claims/{id}/edits` |
| 시나리오 | `run.reconcile.findings` · `nego_points`, `scenario(...)` | `runScenario(id, choices)` | `POST /claims/{id}/scenarios` |
| 저장한 조합 | `[{ name, choices, by, at }]` | `listScenarios(id)`, `saveScenario(id, name, choices \| null, by)` | `GET` · `PUT /claims/{id}/scenarios/saved` |
| 의견서 | `run.opinion_md` | (run에 들어 있음) | — |

## 2. 제안 엔드포인트

| 메서드 · 경로 | 요청 | 응답 | 비고 |
|---|---|---|---|
| `GET /claims` | — | `ClaimSummary[]` | 목록용 요약. 서버가 run에서 뽑아 만듦 |
| `POST /claims/receive` | multipart 파일들 또는 `{ text }` | `Receipt[]` (`status: "extracting"`) | 선주 메일(eml) · PDF · 붙여 넣은 본문. 서버가 종류를 판정해 새 청구를 만들거나 기존 청구에 붙임 |
| `POST /claims/{id}/documents` | multipart 파일 + `kind` | `Receipt` | 청구 검토의 「올리기」(어느 청구 · 어떤 서류인지 앎). SOF가 들어오면 서버가 다시 대조 |
| `GET /receipts` | — | `Receipt[]` | 「추출 중」이 끝났는지는 폴링이나 SSE로 받음(목업은 `onChange`) |
| `DELETE /receipts/{no}` | — | — | 예외 접수 지우기 |
| `GET /claims/{id}/run` | — | `Run` (+`edits_log`) | 원래 추출 + 고치기 목록 전체로 rerun한 결과 |
| `GET /claims/{id}/items` | — | `Item[]` | `items(run)`. 이미 중요한 순서 |
| `POST /claims/{id}/edits` | `{ edits: Edit[] }` | `{ run: Run, results: EditLogEntry[] }` | 목록 끝에 붙이고 rerun. `results`는 이번에 보낸 것의 결과 |
| `GET /claims/{id}/edits` | — | `EditLogEntry[]` | 감사 · 기록용 |
| `POST /claims/{id}/scenarios` | `{ choices: Choices }` | `Scenario` | 저장하지 않음. 토글할 때마다 부름 |
| `GET /claims/{id}/scenarios/saved` | — | `SavedScenario[]` | |
| `PUT /claims/{id}/scenarios/saved/{name}` | `{ choices }` | `SavedScenario[]` | 같은 이름이면 바꿈 |
| `DELETE /claims/{id}/scenarios/saved/{name}` | — | `SavedScenario[]` | 목업은 `saveScenario(id, name, null)` |
| `POST /claims/{id}/form` | `{ form_id: string \| null }` | `{ run: Run, dropped: number }` | 양식 바꾸기 → 다시 추출, 고치기 버림(§11). `"F0002"` · `"new"`(새 양식) · `null`(엔진이 다시 맞춤). 목업 `chooseForm` |
| `POST /claims/{id}/finish` | — | `{ form_id, docs }` | 검토 끝내기 → `record_review`(§11). 막는 이유가 남으면 409. 목업 `finishReview` |
| `GET /forms/stats` | — | `{ [form_id]: FormStats }` | `form_stats` 숫자만. 목업 `formStats` |
| `POST /claims/{id}/workflow` | `{ action, amount_cents?, note? }` | `Run` | 처리 상태 기록(§12). 단계에 맞지 않으면 409. 목업 `workflowAction` |
| `POST /claims/{id}/workflow/void` | `{ note }` | `Run` | 마지막 기록 정정: 지우지 않고 `{action:'void', ref, note}`를 덧붙임(사유 필수). 목업 `voidLast` |
| `GET /dashboard/claims` | — | `DashboardRow[]` | 체선료 현황용 요약(지난 청구 + 지금 청구, 금액 · 날짜만). 목업 `dashboardRows` |

- 오류 응답: 청구가 없으면 404이고, 화면은 「청구를 불러오지 못함」과 「다시 불러오기」를 보입니다.
- **고치기 거절은 오류가 아닙니다.** 200으로 돌려주고, 거절 내용은 `results[].error`에 담습니다(§4).

## 3. 서버가 저장할 것 / 저장하지 않을 것

- **저장할 것**
  - 받은 파일 원본과 접수 기록(`Receipt`), 청구에 붙은 서류 목록(`documents`: 종류 · 파일 이름 · 받은 시각 · 받은 사람이나 경로).
  - 원래 추출 결과(`extract`): 처음 파이프라인이 만든 그대로. 절대 덮어쓰지 않습니다.
  - 고치기 목록 전체(`Edit[]`, 순서대로): 서버가 `by`(로그인 사용자)와 `at`(KST ISO)을 채웁니다. 화면이 보낸 `by`는 믿지 않습니다.
  - 저장한 시나리오: 이름 · `choices` · `by` · `at`.
  - 양식: 사람이 고른 양식(`form_id`), 검토를 끝낸 기록(`at` · `by` · `form_id`). 후보는 다시 추출해도 엔진이 늘 돌려주므로 따로 두지 않는다. 양식 기억 폴더 `data/forms/`는 엔진이 쓴다(§11).
- **저장하지 않을 것:** `reconcile`, `scenario`, `items`, `opinion_md` 같은 계산 결과. 원래 추출 + 고치기 목록으로 다시 부르면 같은 값이 나옵니다.
- 고칠 때마다 `rerun(item, sof, 원래 extract, 전체 edits)`를 다시 부릅니다. 화면은 누적 상태를 들고 있지 않고, 받은 `run`을 그대로 그립니다.

## 4. 동시 편집(stale)

1. 화면은 칸을 고칠 때 **지금 보고 있는 값**을 `from`에 담아 보냅니다. 시각은 KST ISO, 수는 수 그대로입니다.
2. 서버는 rerun할 때 그 칸의 현재 값이 `from`과 같을 때만 적용합니다. 다르면 `error: "stale"`로 기록만 남깁니다.
3. 화면은 거절된 결과를 「그사이 다른 사람이 같은 칸을 고침 — 지금 값을 보고 다시 고치세요」로 보이고, 새 `run`을 그립니다. 그래서 사용자는 바뀐 값을 보고 다시 고칠 수 있습니다.

`from`이 없는 고치기(확인함 · 삭제 · 추가)는 이 검사를 하지 않습니다.
목업에서는 SYN-CLAIM-614에 다른 담당자(지불 담당 E)가 남긴 stale · bad ratio 거절 기록을 미리 넣어 두었습니다.

거절 코드와 화면 문구는 `src/lib/demurrage.js`의 `EDIT_ERROR`에 있습니다.
- `unknown op`, `unknown id`, `unknown field`
- `bad time`, `bad ratio`, `bad percent`, `bad value`
- `duplicate id`, `stale`
- `not a deduction form`
- `derived lines — edit deductions`

## 4-1. 받기 흐름 (선주 청구가 들어오는 방식)

- 선주 청구는 보통 **메일 + PDF 첨부**로 옵니다. 청구서 · laytime 계산서와 근거 서류(NOR · SOF · 펌핑 기록 · 항의서)이고, 브로커를 거치기도 합니다.
- 탱커 용선계약은 대개 **하역이 끝나고 약 90일 안에** 청구와 근거 서류가 모두 와야 합니다(time bar). 기한 안이면 서류가 **나눠서** 와도 된다는 판례가 있습니다.
  - 그래서 「청구서 먼저, SOF는 나중」이 흔하고, 화면에 「받은 서류」와 빠진 서류 올리기가 있습니다.
- 화면의 입구 두 개
  - 파일 올리기: PDF · eml · txt. eml은 첨부를 한 청구로 묶습니다.
  - 메일 본문 붙여 넣기: 본문에 청구 내용을 적어 보낸 경우. 첫 줄을 이름으로 씁니다.
- 서버가 할 일: 종류 판정(청구서 · laytime 계산서 · SOF · NOR · 항의서), 어느 청구인지 찾기(청구 번호 · 선박명 · 항차), 새 청구 만들기 또는 기존 청구에 붙이기, SOF가 붙으면 다시 대조.
- 예외 코드(`Receipt.error`)와 화면 문구(`RECEIPT_ERROR`)
  - `kind`: 문서 종류 미확인
  - `empty`: 빈 파일 · 빈 본문
  - `duplicate`: 중복 등록
  - `nomatch`: 붙일 청구를 찾지 못함
  - `pool`: 목업 전용, 미리 만든 결과 없음
- 목업은 파일 내용을 읽지 않고 **파일 이름(붙여 넣기는 본문)** 으로 판정합니다. 시연 예
  - `SYN-SOF-802.pdf`를 올리면 SYN-CLAIM-802(SOF 없음 → 대조 불가)가 풀립니다. 이름의 청구 번호 · SOF 번호 · 선박명으로 청구를 찾습니다.
  - 「Demurrage claim - SYN TRITON …」을 붙여 넣으면 새 청구 SYN-CLAIM-820이 생깁니다.

## 5. 타입 (TypeScript)

이 레포는 JavaScript라서 같은 내용을 `src/lib/demurrageApi.js` 머리에 JSDoc으로도 적어 두었습니다.

```ts
// 단위 규칙
type KstIso = string        // "2025-10-11T06:00:00+09:00" — 시각은 언제나 KST "+09:00"
type Cents = number         // USD 센트 정수. 화면에서 다시 반올림하지 않음 → "USD 12,345.67"
type Hours = number         // 시간 단위 소수 (예: 6.5)
type Ratio = 0 | 0.5 | 1    // counted_ratio (산입 비율)
type RateFactor = 1 | 0.5 | 0
type Percent = 0 | 50 | 100 // 공제 · 가산 줄에서 빼거나 더하는 몫
type Status = 'CLEAN' | 'DISPUTED' | 'NEEDS_REVIEW' | 'ERROR'

interface Run {             // pipeline.run_claim · review.rerun 결과
  claim_id: string
  extract: Extract | null   // 추출 전에 막히면(SOF · CP · 파일 없음) null
  reconcile: Reconcile | ReconcileError
  pipeline: { blockers: string[]; warnings: string[]; extract_review: string[]; source: string }
  opinion: unknown
  opinion_md: string
  claim_input: object | null   // 대조에 넣은 청구 입력. 대조 못 했으면 null
  edits_log?: EditLogEntry[]
  // 서버가 더하는 칸(§11): 양식별 끝낸 문서 수, 이 청구의 검토 끝낸 기록
  form_docs?: Record<string, number>
  finished?: { at: KstIso; by: string; form_id: string; edits: number; stale?: boolean } | null
}

interface FormMatch {       // extract(..., form_store) 결과의 form 칸에서 fingerprint를 뺀 것(지문은 서버 안에서만)
  id: string | null         // "F0001" · null = 새 양식
  score: number | null      // 0~1. 사람이 고른 양식(form_id 지정 · "new")으로 다시 추출하면 null
  candidates: [string, number][]   // 맞춘 후보 점수 순 최대 3. 다시 추출해도 그대로 온다
  memory_used: [string, string][]  // [kind, key]. 화면은 kind만 보인다(key는 문서 라벨 글자)
}

interface Extract {
  claim_lines: ClaimLine[]
  claim_totals: ClaimTotals
  deduction_form?: DeductionForm
  review: string[]                                  // 문서 전체에 걸린 확인 사유
  checks: { lines_ok: boolean; continuity_ok: boolean; required_ok: boolean; totals_ok: boolean }
  source: string
  port: string
  port_tz: string                                   // IANA 시간대 (예: "Asia/Singapore")
}

interface ClaimLine {
  id?: string               // 첫 추출 결과에는 없다 → 이름은 e<line_no>(review.line_id). 사람이 넣은 줄은 "h1" 등, rerun 결과에는 다 붙는다
  line_no: number
  start: KstIso; end: KstIso
  description: string
  counted_ratio: Ratio
  rate_factor?: RateFactor  // 없으면 1
  hours: Hours; hours_counted: Hours
  quote: string | null; page: number | null
  arith_mismatch: boolean
  review: string[]
  source?: string           // 사람이 넣은 줄만 "human". 그 밖은 extract.source("rule" | "llm" | "human+rule" …)
  derived?: boolean         // 공제형의 계산된 기간 줄(읽기 전용)
  source_id?: string        // 공제형: "gross" | "d1" | "a1"
}

interface ClaimTotals {
  laytime_start: KstIso; laytime_end: KstIso
  used_h: Hours; allowance_h: Hours; over_h: Hours; billed_h: Hours
  rate_per_day_cents: Cents; amount_cents: Cents
  amount_quote: { quote: string; page: number }
  arith_mismatch: boolean
}

interface DeductionForm {
  gross: { start: KstIso; end: KstIso; hours: Hours; quote: string; page: number }
  items: { id: string; kind: 'deduction' | 'addition'; start: KstIso; end: KstIso; hours: Hours; percent: Percent;
           rate_factor: RateFactor; description: string; quote: string; page: number }[]
  net_hours: Hours; net_quote: string; net_page: number
}

interface Reconcile {
  status: Status
  claimed: { laytime_start: KstIso; laytime_end: KstIso; used_h: Hours; over_h: Hours; rate_per_day_cents: Cents; amount_cents: Cents }
  recalculated: { laytime_start: KstIso | null; start_basis: string | null; laytime_end: KstIso | null; laytime_expiry: KstIso | null;
                  used_h: Hours | null; over_h: Hours | null; rate_per_day_cents: Cents | null; amount_cents: Cents | null }
  total_diff_cents: Cents | null
  findings: { type: string; line_nos: number[]; hours_diff: Hours; amount_impact_cents: Cents; depends_on: string | null; alternatives: unknown[];
              claimed: object; correct: object; slices: object[]; combined_impact_cents: Cents | null }[]   // line_nos가 빈 쟁점도 있음(RATE_ERROR 등)
  no_impact: object[]; breakdown: object
  unexplained: { kind: string; hours: Hours }[]
  under_claims: unknown[]
  nego_points: { doc_id: string | null; seq: number; kind: string; start: KstIso; end: KstIso; hours: Hours; hours_in_laytime: Hours;   // 열쇠 = `${doc_id ?? ''}#${seq}`
                 reason: string; basis: string; in_default: string /* '산입' | '이미 뺌' | '산입(체선료 중 …)' */; strength: '강' | '약'; reduce_cents?: Cents; quote?: string }[]
}
// 대조 불가: 금액 · 쟁점 칸이 아예 없다. 화면은 claimed · findings 등을 없을 수 있는 칸으로 다룬다
interface ReconcileError { claim_id: string; status: 'ERROR'; error: string /* 'PipelineBlocked' */; pipeline: Run['pipeline'] }

interface Item {            // items(run): 이미 중요한 순서
  kind: 'blocker' | 'pairing' | 'extract' | 'unexplained' | 'finding'
  reason: string            // 코드 → 화면 문구는 REASON · FINDING 표
  id?: string               // extract만: 줄 이름 · 공제 줄 id 또는 "gross". finding에는 없다 → 화면이 reconcile.findings의 line_nos로 줄을 찾는다
                            // blocker "not confirmed: line N: …"에도 없다 → 화면이 지금 추출의 line_no N 줄로 이어 준다(§10)
  page?: number; quote?: string; hours?: Hours; amount_impact_cents?: Cents
}

type Edit =
  // 시간형 문서
  | { op: 'set_line'; id: string; field: 'start' | 'end' | 'counted_ratio' | 'rate_factor' | 'hours' | 'hours_counted' | 'description'; from?: unknown; to: unknown; reason?: string }
  | { op: 'add_line'; to: Partial<ClaimLine> & { id: string; start: string; end: string }; reason?: string }
  | { op: 'delete_line'; id: string; reason?: string }
  | { op: 'set_total'; field: keyof ClaimTotals; from?: unknown; to: unknown; reason?: string }
  // 공제형 문서
  | { op: 'set_item'; id: string; field: string; from?: unknown; to: unknown; reason?: string }
  | { op: 'add_item'; to: { id: string; kind: 'deduction' | 'addition'; start: string; end: string; percent: Percent; rate_factor: RateFactor; description: string }; reason?: string }
  | { op: 'delete_item'; id: string; reason?: string }
  | { op: 'set_gross'; field: 'start' | 'end' | 'hours'; from?: unknown; to: unknown; reason?: string }
  // 둘 다
  | { op: 'confirm'; id: string }                   // 줄 확인: 줄 · 공제 줄 id 또는 "gross". 근거 없는 모델 값 막기는 이것(또는 비율 · 산입 시간 넣기)으로만 풀린다
  | { op: 'confirm'; reason: string }               // 문서 단위 확인: extract.review의 사유 문자열(예 "ocr"). id를 붙이면 서버는 unknown id로 거절
// 고치기는 늘 줄 id로 가리킨다(line_no 아님). 줄을 넣고 빼면 line_no는 시작 시각 순으로 다시 매겨지고 id는 그대로다
// 시각 입력(to)은 KST ISO 또는 "YYYY-MM-DD HH:MM"(항구 현지 시각, port_tz). 서버가 KST ISO로 바꿔 저장.
// 서버가 채움: by(로그인 사용자), at(KST ISO)

type EditLogEntry = Edit & { by: string; at: KstIso; applied: boolean; error: string | null; before: unknown }

interface Choices { concede: string[]; claim_nego: string[] }   // concede: finding type, claim_nego: "<doc_id>#<seq>"
// 기본: 모두 다툼(concede = []), 감액 후보는 주장 안 함(claim_nego = [])

interface Scenario {
  amount_cents: Cents | null        // 이 조합으로 낼 금액 (대조 ERROR면 null, 이유는 notes)
  undisputed_cents: Cents | null    // 다툼 없는 몫 = 모든 쟁점을 다투고 모든 감액 후보를 주장해도 남는 금액 — 먼저 지급 가능
  exposure_cents: Cents | null      // 선주가 나중에 늘릴 수 있는 몫 — 지급 기준 아님
  recalculated_cents: Cents | null; claimed_cents: Cents
  used_h: Hours | null; over_h: Hours | null; laytime_expiry: KstIso | null
  choices: Choices
  per_item: { key: string; amount_impact_cents_alone: Cents }[]   // 하나만 바꿨을 때. 합하지 않음
  notes: string[]
}

interface SavedScenario { name: string; choices: Choices; by: string; at: KstIso }

interface ClaimSummary {   // GET /claims (서버가 run에서 뽑아 만듦)
  claim_id: string; vessel: string; owner: string | null; port: string; port_tz: string; received_at: KstIso; sof_ref: string | null
  status: Status; claimed_cents: Cents; recalculated_cents: Cents | null; diff_cents: Cents | null; items: number
  docs_missing: DocKind[]   // 검토에 필요한 서류 중 없는 것
}

type DocKind = 'invoice' | 'sof' | 'nor' | 'lop'   // invoice = 청구서 · laytime 계산서. 대조에 꼭 필요한 것: invoice · sof (pre_blockers)
interface ClaimDocument { kind: DocKind; name: string; at: KstIso; by: string | null }   // run.documents[]

interface Receipt {
  no: number; name: string; form: 'pdf' | 'eml' | 'txt' | 'paste'; at: KstIso; by: string
  status: 'extracting' | 'done' | 'error'
  kind: DocKind | null; claimId: string | null
  result: 'new' | 'attached' | null       // 새 청구를 만듦 / 기존 청구에 붙음
  error: 'kind' | 'empty' | 'duplicate' | 'nomatch' | null
}

type CpTerms = {           // run.cp_terms = 서버가 이 청구와 짝지은 item.cp_terms (D-MIN-claim 정답지 · 입력 목록과 같은 꼴)
  cp_form: string; laytime_terms: string; laytime_load_h: Hours | null; laytime_discharge_h: Hours | null; demurrage_rate_per_day: number /* USD */
  currency: string; nor_notice_h: Hours; anchorage_to_berth_counts: boolean; berth_shift_counts: boolean; bad_weather_half: boolean
  half_rate_events: string; laytime_end_rule: string; laycan_from: string; laycan_to: string
}[]
}
```

목업 JSON에서 D-MIN-claim 출력에 없는 칸은 이것뿐입니다. 서버가 run에 같은 이름으로 붙여 주면 됩니다: `synthetic` · `vessel`(SOF 선박명) · `owner`(문서에서 찾으면) · `received_at` · `sof_ref` · `cp_terms` · `documents`. 목업 전용: `scenarios`(조합별 시나리오 — 서버는 그때그때 `POST /scenarios`), `items_real`(테스트용 실제 items), `seed_edits`.

## 6. 화면 표시 규칙

- 금액: 센트 정수 → `USD 12,345.67`(`usd()`). `null`은 `—`.
- 시각: 받은 KST ISO를 KST로 보이고, 항구 시간대(`port_tz`)가 KST와 다르면 아래 줄에 「현지」 시각을 함께 보입니다.
- 고치기 칸의 시각 입력은 항구 현지 `YYYY-MM-DD HH:MM`이고, 그대로 `to`에 넣어 보냅니다. 바꾸는 일은 서버가 합니다.
- 대조를 막는 이유(`pipeline.blockers`)가 있거나 상태가 ERROR면, 요약 맨 위에 경고를 띄우고 금액 칸을 모두 비웁니다.
- 공제형(`extract.deduction_form`이 있는 청구)은 「총 기간 + 공제 · 가산 줄」을 고칩니다. 기간 줄(`derived`)은 읽기 전용으로 보입니다.
- 고친 줄 · 칸에는 「고침」 표시가 남습니다. `edits_log`에서 적용된 것만 셉니다.
- 근거 없는 모델 값(줄 사유 끝 `from llm, no evidence`)은 일반 값과 다르게 보입니다: 줄 전체 붉은 배경, 그 칸에 「추정」, 「값 확인」 · 「값 고치기」 버튼(§10).
- 그 밖의 AI 표시는 강조만 합니다: 줄 사유 `from llm` → 출처 「AI」, 문서 사유 `totals from llm: <칸>` → 합계 칸에 「AI」, 문서 사유 `from llm` → 볼 것에 「AI가 읽음 — 원문 확인」.

## 7. 기밀

- `quote`(원문 인용)와 문서 미리보기는 **권한 있는 사용자의 이 화면에만** 보입니다.
  - 지금은 지불 담당(`payer`) 역할 메뉴에만 있습니다(`src/lib/workspace.js` `NAV`).
  - 서버도 같은 권한 검사를 해야 합니다. `GET /claims/{id}/run` · `/items`는 지불 담당만 부를 수 있게 합니다.
- 인용 · 문서 내용을 **로그, 분석 도구, 오류 리포트(예: 오류 수집 서비스의 breadcrumb · 요청 본문)에 보내지 않습니다.**
  - 프론트는 `console.log`로 인용을 찍지 않습니다.
  - 서버 접근 로그에도 요청 · 응답 본문을 남기지 않습니다.
- 청구서 · SOF · 계약서 원문을 **외부 AI나 클라우드 OCR로 보내지 않습니다.** 추출과 판독은 사내(로컬) 파이프라인에서만 합니다.
- 문서 쪽 이미지를 붙일 때:
  - 인증된 요청으로만 받습니다(예: `GET /claims/{id}/pages/{page}`). 공개 URL이나 CDN 캐시를 쓰지 않습니다.
  - 화면을 떠나면 메모리에서 버립니다.
- 목업 데이터는 모두 합성(SYNTHETIC)입니다. 실제 청구서 · SOF · 계약서를 목업에 넣지 않습니다.

## 8. 계약 조건 연결 (목업은 화면끼리, 진짜는 서버)

- **지금(목업):** 청구 검토의 「계약 조건」은 **이 청구 계산에 쓴 조건(`run.cp_terms`)** 을 보여 줍니다. 청구서 체선료율과 다르면 「다름」을 붙입니다(614의 RATE_ERROR가 그 예).
  - 계약 담당 화면에 같은 선박의 C/P가 등록돼 있으면 그 문서 번호와 검토 상태를 한 줄 덧붙입니다(`contractTermsOf`, 화면끼리 메모리를 읽는 흉내).
  - 지금 목업은 claim 레포의 합성 선박(SYN JUNO 등)이라 계약 화면 목업(SYN ALTAIR 등)과 선박이 겹치지 않아, 이 한 줄은 「아직 없습니다」로 나옵니다.
- **진짜 연결은 서버 몫입니다.**
  1. 계약 담당 확정값을 저장합니다.
  2. 청구와 C/P를 짝짓습니다.
  3. 청구 대조(D-MIN-claim)가 그 값을 씁니다.
  4. 계약 값이 바뀌면 관련 청구를 다시 대조합니다.
  5. 권한을 검사합니다.
  - 화면은 `run.contract`(위 `ContractTerms`)를 받아 그리기만 합니다.
- **서버를 만들기 전에 기획에서 정할 것**
  1. 청구와 C/P를 무엇으로 짝짓는지(C/P 번호 · 선박명 · 항차 · 선주), 짝이 애매하거나 여럿이면 누가 고르는지
  2. 계약 담당의 「검토 남음」 값을 청구 대조에 쓰는지, 확정될 때까지 막는지
  3. 청구 검토 뒤에 계약 값이 바뀌면 이미 만든 시나리오 · 의견서를 어떻게 하는지(다시 대조 · 알림 · 그대로)
  4. 스케줄러의 예상 체선료(접안 계획)와 실제 청구를 비교해 보여 줄지

## 9. 실제 출력과 맞추며 알게 된 것 (서버 · 화면이 같이 볼 것)
목업을 D-MIN-claim 실제 출력으로 바꾸면서, 손으로 만든 꼴과 달랐던 점입니다. 서버를 붙일 때 이 꼴을 그대로 주면 화면은 고칠 것이 없습니다.
- 막힘 · 경고 · 추출 사유는 **코드가 아니라 문장**입니다(`"SOF not found"`, `"hours vs times"`, `"line 3: time,ratio"`). 화면 문구 표(`REASON`)는 이 문장을 열쇠로 쓰고, 모르는 문장은 그대로 보입니다.
- 대조 불가(ERROR) `reconcile`에는 금액 · 쟁점 칸이 없습니다. 목록의 청구액은 추출 합계 칸에서 가져옵니다.
- 첫 추출 줄에는 `id`가 없습니다(`e<line_no>`로 부름). 볼 것의 쟁점 항목에는 줄 위치가 없습니다.
- 감액 후보 `doc_id`가 null이라 열쇠가 `#0` 꼴입니다. `in_default`가 「이미 뺌」인 후보는 시나리오에서 켜고 끌 수 없습니다(`per_item`에 없음).
- 공제형의 기간 줄은 총 기간을 공제 경계에서 자른 조각이고, 겹치는 공제는 가장 큰 %만 씁니다. 화면의 흉내 재계산도 같은 규칙입니다(테스트로 확인).
- 목업에 쓴 묶음: devclaim(개발용 50건) 중 603 · 610 · 614 · 802 · 820, devclaim8(공제형 추출 연습용) 9605. 평가용 묶음(evalclaim · blind 등)은 열지 않았습니다. 9605는 짝 SOF가 없는 묶음이라 SOF를 올려도 풀리지 않습니다.
- (2026-11-29) 엔진 `review.items()`는 줄 사유를 `,`로 한 번 더 잘라, `"ratio from llm, no evidence"`가 `"ratio from llm"` · `" no evidence"` 두 항목으로 나옵니다. 약속(사유 하나 = 항목 하나)과 다르므로 엔진 쪽에 알릴 것. 화면은 약속대로 한 사유로 다루고, 테스트는 비교할 때만 쪼개진 둘을 다시 붙입니다(엔진이 고쳐지면 테스트가 알려 줌).
- (2026-11-29) 목업의 문서 단위 확인이 `{op:'confirm', id:'ocr'}`였는데, 엔진은 `{op:'confirm', reason:'ocr'}`만 받습니다(id면 unknown id). 목업 · 614 시드를 엔진 꼴로 바꿨습니다.

## 10. 근거 없는 모델 값 (D-MIN-claim 2026-11-28 변경, 화면이 지킬 약속)
- **무엇:** 처음 보는 양식에서 로컬 LLM이 낸 줄의 산입 비율 · 산입 시간이 그 줄 글에 근거가 없으면, 빈칸 대신 모델 값을 채우고 줄 사유를 단다: `ratio from llm, no evidence` · `counted hours from llm, no evidence`. 짐작이다(합성 평가 35줄 중 21줄만 맞음).
- **막기:** 이런 줄이 하나라도 남으면 `pipeline.blockers`에 `not confirmed: line N: <사유>`, `reconcile.status = "ERROR"`, 금액 · 의견서 금액 없음.
- **푸는 방법(이것만):** 그 줄 `{op:'confirm', id}` 또는 `{op:'set_line', id, field:'counted_ratio'|'hours_counted', from, to}`(같은 값이어도 됨).
  안 풀리는 것: 문서 단위 확인(`reason`에 `line N:`을 붙여도), 설명만 고치기, 다른 줄 고치기, 확인한 뒤 그 줄을 다시 고치기(확인은 고치기 전 값이라 사라짐).
- **화면:** 볼 것 맨 위 막힘 항목을 누르면 그 줄로 가고, 줄에서 「값 확인」(= confirm id) · 「값 고치기」(= 비율 · 산입 시간 set_line). 요약 경고에 「설명만 고치거나 문서 단위로 확인해서는 풀리지 않습니다」를 적는다. 원문 칸은 그 줄 인용 · 쪽을 보이고 「모델 추정 — 확인 필요」를 단다.
- **다시 돌리기:** `rerun(item, sof, extract, edits)`의 `extract`는 늘 처음 `run_claim`이 낸 원래 추출, `edits`는 지금까지 고치기 전체. rerun 결과의 고친 추출을 다음 rerun에 넣지 않는다(확인 기록이 줄 번호로 넘어가 엉뚱한 줄을 가릴 수 있음). 서버는 원래 추출 + 고치기 목록만 저장한다(§3과 같음).
- **목업 사례:** `SYN-CLAIM-8705`(devclaim10 holdout, LLM 합치기 녹화 재생, 근거 없는 비율 2줄). 짝 SOF가 없는 묶음이라 SOF 막기를 빼고 추출 뒤 단계만 실제 함수로 돌렸다(막기가 있으면 SOF 짝 확인 전에 멈추므로 결과는 같다).
  목업은 대조를 다시 하지 않으므로, 두 줄을 다 풀어도 금액은 비어 있고 「목업은 다시 대조하지 않음」이 나온다. 막기가 풀리고 남는 순서(줄 번호 다시 매기기 포함)는 엔진 `apply_edits` + `after_extract`와 같은 결과임을 확인했다.
- **기밀:** quote와 문서 값은 화면에만. 로그 · 오류 메시지 · 외부 전송에 넣지 않는다(§7). 외부 AI API · 클라우드로 보내지 않는다.

## 11. 양식 기억 (D-MIN-claim 2026-11-29 변경, 화면이 지킬 약속)
설계 전문은 D-MIN-claim `docs/design_form_memory.md`. 담당자가 검토를 끝낸 문서의 고친 기록으로, 같은 양식의 다음 문서를 더 잘 읽는다(승인 단계 없음).
- **추출:** 서버는 `extract(path, ..., form_store="data/forms", form_id=None)`로 읽는다. 결과 `form` = `{id, score, candidates, memory_used, fingerprint}`.
  `pipeline.run_claim`은 아직 `form_store`를 받지 않으므로 서버가 `extract` → `after_extract`를 차례로 부른다.
- **검토 시작 전에 양식 확인:** 요약 아래 양식 줄에 「양식 F0005 · 지난 문서 2건과 같은 양식 · 일치 1.00」, 없으면 「새 양식 — 처음 보는 양식」. 양식 기억을 쓴 곳은 종류(합계 라벨 등)와 개수만.
  「지난 문서 N건」은 `form_stats`의 `docs`(이 청구를 끝냈으면 1을 뺌).
- **양식 바꾸기:** 후보(`form.candidates`) 중 하나나 「새 양식」을 고르면 다시 추출한다: `extract(..., form_store, form_id="F0002")`, 새 양식은 `form_id="new"`(엔진 `form_memory.NEW_FORM` — 맞추지 않고 기억 없이 읽음, 결과 `form.id` null).
  `form_id=None`은 "엔진이 맞춰라"이다(새 양식이 아님). 고른 결과는 `score`가 null이고 후보는 그대로 온다. 고친 것이 있으면 「고친 기록 N건은 버려집니다」 경고 뒤에(줄 id가 달라짐). 끝낸 기록은 「끝낸 뒤 바뀐 것 있음」이 되고 다시 끝내야 새 양식으로 옮겨 간다.
- **기억에서 나온 값(막지 않음, 상태 NEEDS_REVIEW):** 줄 사유 `from form memory` → 출처 「양식 기억」 · 사유 문구, 문서 사유 `from form memory: <칸>` → 그 합계 칸에 「양식 기억」 칩 · 볼 것 「양식 기억으로 채운 합계 칸: …」,
  `from form memory: skip_section` · `date_order` · `form memory skip not applied` → 볼 것 문구. 그 양식에서 사람이 바꾸지 않고 끝낸 문서가 두 건 쌓이면 엔진이 표시를 뗀다(회사 줄이 없는 양식은 늘 붙음).
- **검토 끝내기(꼭):** 양식 줄의 「검토 끝내기」 → 서버가 `form_memory.record_review("data/forms", {claim_id, form_id, finished_at, pages: pages_of(path)[0], extract: 처음 추출(form 칸 포함), edits: 고치기 전체, fingerprint: form.fingerprint})`.
  `form_id`는 지금 추출의 `form.id` 그대로(사람이 고른 것 포함). 새 양식이면 null → 엔진이 새 F번호를 만든다. 같은 청구로 다시 부르면 앞 기록을 바꿔 넣는다. 화면 규칙: 막는 이유가 남아 있으면 끝내지 않는다.
- **기밀(꼭):** `data/forms/`(검토 기록 · 양식 기억 · 지문)는 원문과 같은 기밀. `form.fingerprint`, record의 `pages` · `extract`는 서버 안에서만 쓰고 화면 응답 · 로그 · 오류 메시지 · 외부 전송에 넣지 않는다.
  밖으로 내도 되는 것은 `form_stats` 숫자와 form_id뿐. 목업 JSON에도 지문을 넣지 않았다(테스트로 확인). `memory_used`의 key(문서 라벨 글자)는 화면에 보이지 않는다.
- **목업:** `from_claim.py`가 양식 기억 폴더를 `RUN/forms`에 새로 만든다. 목록 밖 문서(608 · 613 · 605 · 615 · 620 · 604 · 602 · 607 · 815, 8706 · 8707)를 정답지대로 고쳤다고 흉내 내 먼저 기록하고(엔진 `simulate_forms`와 같은 방식), 목업 청구를 그 폴더로 다시 추출했다.
  8708(devclaim10 holdout)은 8706 · 8707로 배운 양식 F0005와 맞고, 합계 라벨 기억으로 `from form memory: used_h`가 붙는다. 다른 양식 · 새 양식으로 다시 추출한 실제 결과는 `form_alts`(열쇠 `"F0001"` · `"new"`)에 있다(추출이 같으면 넣지 않고 화면이 form 칸만 바꿈).
  `"new"`와 「다시 추출해도 후보 그대로」는 엔진 `feat/form-example`(f8addb0)에만 있고 main(e81a108)에는 없다. 그래서 목업의 새 양식은 빈 양식 폴더로 읽고(기억 없이 읽는 것과 같음) 양식 칸만 엔진 꼴로 맞췄다. main에 합쳐지면 `from_claim.py`의 shortcut을 지운다.
  기억을 쓰지 않은 청구는 기억 없이 읽은 것과 같은지 확인한다. 목업 「검토 끝내기」는 문서 수만 바꾼다(기억 항목은 서버가 셈).
- **목업 다시 만들기와 방식 B(엔진 답, 2026-11-29):** 방식 B(같은 양식의 지난 검토 문서를 LLM 예시로)는 양식이 맞은 문서에서 LLM을 부를 때만 질문을 바꾼다.
  양식이 없거나 새 양식이거나 규칙만으로 검산이 통과한 문서는 녹화된 답을 그대로 쓴다. B가 main에 합쳐진 뒤 목업을 다시 만들면 로컬 Ollama가 필요한 것은 8707(기록) · 8708뿐이다.
  Ollama는 D-MIN-contract와 같이 쓰므로 돌리기 전에 사용자에게 묻는다.
- 9605에서 `conflicting amount_cents`가 사라진 것은 엔진의 의도된 변경이다(`Less …` 공제 줄 뒤의 `Amount payable`은 청구액 후보가 아님 — devclaim12).

## 12. 처리 상태와 체선료 현황 (2026-11-30, 엔진 밖 업무 기록 — 서버가 저장)
- **처리 상태:** 대조 결과(`reconcile.status`)와 따로 담당자가 진행하는 단계. `접수(received) → 검토 중(reviewing) → 협상 중(negotiating) → 합의(agreed) → 지급 완료(paid)`, 그리고 `보류(on_hold)`.
  - 기록은 덧붙이기만: `events = [{at, by, action, amount_cents?, note?}]`, `action` = `start` · `offer`(우리 제안액) · `counter`(선주 역제안액) · `agree`(합의액) · `pay`(지급액) · `hold`(사유) · `resume`.
  - 지금 상태는 기록을 차례로 적용해 만든다(`demurrage.js` `workflowOf`, 단계에 맞지 않는 기록은 건너뜀). 화면 `run.workflow = {stage, offer_cents, counter_cents, agreed_cents, agreed_at, paid_cents, paid_at, events}`.
  - 정정: 잘못 넣은 마지막 기록은 `void` 줄로 취소한다(취소된 기록은 없던 것으로 계산, 표에는 취소선으로 남음). 금액은 쉼표를 허용하고, 청구액보다 크거나 지급액이 합의액과 다르면 화면이 경고만 한다.
  - 규칙: 「선주에게 의견 보냄」은 검토 중일 때 검토를 끝낸 뒤(§11 `record_review`)에만. 금액 기본값은 제안 = 선택한 시나리오 예상 지급액, 합의 = 마지막 역제안 · 제안, 지급 = 합의액.
- **체선료 현황(메뉴 1, 지불 담당 첫 화면):** 기간 = 월(기본) · 분기 · 연 · 직접 지정. 기준일은 청구 = 접수일, 합의 = 합의일, 지급 = 지급일. 「지금 진행 중」은 기간과 상관없이 지급 전인 청구.
  - 숫자: 접수 청구액 · 합의 금액 · 절감액(청구 − 합의, 합의 건) · 지급 금액 · 평균 처리 기간(접수 → 지급). 표: 월별 추이(6개월) · 처리 상태별 · 선주별 · 쟁점 유형별. 계산은 `dashboardOf` · `monthlyOf`(테스트 있음).
  - 그래프: 월별 추이(접수 청구액 · 지급 금액 선 그래프, 축 하나), 협상 성과(달마다 합의 금액 + 협상으로 줄인 금액 쌓은 막대). 마우스 · 키보드(←/→)로 그 달 값, 「표로 보기」로 숫자 표. 색은 dataviz 검증기로 확인(어두운 테마 통과, 밝은 테마는 대비 경고라 표 보기를 둠).
  - 협상 성과(합의 건, 합의일 기준): 과다 청구액 = Σ(청구 − 재계산), 협상 절감액 = Σ(청구 − 합의), 선주 청구 수용 = 과다 청구액 − 협상 절감액. 청구별 표(절감액 큰 순). 재계산이 없는 건(대조 불가)은 찾은 차액에서 뺀다.
  - `DashboardRow = {claim_id, vessel, owner, port, received_at, claimed_cents, recalculated_cents, issues[], stage, agreed_cents, agreed_at, paid_cents, paid_at}`. 원문 · 인용은 없다.
- **목업:** 지난 청구 45건 `src/mock/demurrage/history.json`(`tools/demurrage-mock/history.py`) — 청구액 · 재계산액 · 쟁점 · 선박 · 선주는 엔진 실제 대조 결과(devclaim, 목업 5건 제외), 접수일 · 합의 · 지급은 규칙으로 만든 합성. 지금 청구의 처음 기록은 `workflow.json`(합성).
- **목록 순서 · 지난 청구:** `GET /claims`는 진행 중(접수 · 검토 중 · 협상 중 · 합의) → 보류 → 완료(지급) 순, 같은 묶음은 최근 접수 순(`byPriority`). 지난 청구도 함께 나온다(`archived: true`).
  목업의 지난 청구 45건은 요약만 있어 검토 화면이 읽기 전용(금액 · 쟁점 · 처리 기록)으로 연다. 서버는 끝난 청구도 보관한 run을 `GET /claims/{id}/run`으로 주면 된다(그때는 일반 검토 화면).
- **아직 안 한 것:** 시효(time bar) — 청구 접수 기한 · 남은 날은 계약 조항과 하역 완료일이 있어야 해서 넣지 않았다. 선주 포털로 청구를 받는 흐름(SK Seagate 등)은 출처 확인 전.
