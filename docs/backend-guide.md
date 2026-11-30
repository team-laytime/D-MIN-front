# 백엔드 연결 안내 — 체선료 지불 담당 · 계약 문서 담당 화면

두 담당 화면은 지금 **목업**입니다. 서버 없이 프론트 안의 가짜 저장소가 합성 데이터(SYNTHETIC)를 돌려줍니다.
이 문서는 백엔드 작업을 시작할 때 보는 **입구**입니다. 세부 꼴과 규칙은 아래 두 문서에 있고, 여기서는 해당 절로 연결합니다.

| 담당 | 화면(메뉴) | 프론트에서 바꿀 곳 | 계산하는 쪽 | 세부 문서 |
|---|---|---|---|---|
| 체선료 지불 담당 (`payer`) | 체선료 현황 · 청구 목록 · 청구 검토 | `src/lib/demurrageApi.js` **한 파일**. 함수 이름과 돌려주는 꼴을 두고 속만 `fetch`로 | D-MIN-claim (`extract` · `pipeline` · `review` · `form_memory`) | [demurrage-review-api.md](demurrage-review-api.md) |
| 계약 문서 담당 (`contract`) | 계약 문서 · 추출값 검토 | `src/state/useContract.js`. **API 층이 아직 없음** → 이 문서 §4에 제안 | D-MIN-contract 파서 (`run.extract_file` · `reconcile` · `edits`) | [contract-parser-handoff.md](contract-parser-handoff.md) |

- 엔진 · 파서는 **함수만** 제공합니다(JSON → JSON). 저장 · 사용자 · 권한 · 비동기 실행은 서버 몫입니다.
- 목업 JSON은 대부분 **엔진 · 파서의 실제 출력**(합성 문서)을 날짜만 옮긴 것입니다. 그래서 목업 파일 꼴이 곧 응답 꼴입니다.

---

## 1. 화면 띄워 보기

```bash
npm install
npm run dev          # http://localhost:5175
node --test src/lib/*.test.js   # 변환 · 집계 테스트
```

| 계정 | 비밀번호 | 첫 화면 |
|---|---|---|
| `payer` (지불 담당 D) | `1234` | 체선료 현황 |
| `contract` (계약 담당 C) | `1234` | 계약 문서 |

- 화면에서 한 일(고치기 · 처리 기록 · 등록 · 검토)은 브라우저 메모리에만 남습니다. **새로고침하면 처음으로** 돌아갑니다.
- 상단 사용자 메뉴의 「시연 초기화」로도 처음 상태로 돌릴 수 있습니다.
- 「올리기」 · 「붙여 넣기」는 파일 내용을 읽지 않습니다. **파일 이름(붙여 넣기는 본문)** 으로 미리 만든 결과를 골라 붙입니다.

## 2. 목업 사례 — 무엇을 보면 되나

### 체선료 지불 담당

| 청구 | 대조 결과 | 볼 것 |
|---|---|---|
| SYN-CLAIM-603 | CLEAN | 문제없는 청구 |
| SYN-CLAIM-610 | DISPUTED | 쟁점 2개 · 감액 후보 → 시나리오 토글 |
| SYN-CLAIM-614 | NEEDS_REVIEW | 스캔 OCR, 체선료율 다름, **다른 담당자가 남긴 거절 기록(stale)** |
| SYN-CLAIM-802 | ERROR | SOF 없음 → 「청구 등록」에서 `SYN-SOF-802.pdf`를 올리면 대조가 풀림 |
| SYN-CLAIM-9605 | ERROR | 공제형 청구, 짝 SOF 없음 |
| SYN-CLAIM-8705 | ERROR | **근거 없는 모델 값** 2줄 → 「값 확인」 · 「값 수정」으로 풀림 |
| SYN-CLAIM-8708 | ERROR | **양식 기억**(양식 줄 · 양식 바꾸기 · 검토 끝내기) + 근거 없는 모델 값 4줄 |
| SYN-CLAIM-820 | 새 청구 | 「청구 등록」에 `Demurrage claim - SYN TRITON …` 본문을 붙여 넣으면 생김 |
| 지난 청구 45건 | 합의 · 지급 완료 등 | 체선료 현황 집계, 목록에서 읽기 전용으로 열림 |

청구 검토 위쪽 「처리 상태」에서 검토 시작 → 의견 보냄 → 선주 회신 → 합의 → 지급, 보류 · 기록 취소까지 눌러 볼 수 있습니다.

### 계약 문서 담당

| 문서 · 선박 | 볼 것 |
|---|---|
| SYN VEGA (스캔 C/P SYN-CP-304) | 스캔본 검토: 근거 줄 확대 · 박스, 같은 쪽 한꺼번에 확인 |
| SYN PROCYON (스캔 C/P SYN-CP-315) | 체선료율 **두 OCR 엔진 값 다름** → 검토 필수 |
| SYN BELLATRIX | `Fixture recap - SYN BELLATRIX` 붙여 넣기 → 「recap만 있음」, 이어서 `SYN-CP-312.pdf` 올리기 → 문서 간 불일치 |
| `SYN-CP-302.pdf` · `SYN-SC-310.pdf` 등 올리기 | **양식 기억**: 「양식 기억에서 옴」 표시, 매매계약서는 「양식 기억 확인」 검토 필수, 「양식이 틀림」 · 「되돌리기」 |
| 등록 목록의 오류 4건 | `scan_0602.pdf` 선박명 판독 실패 · `.eml` 문서 종류 미확인 · `scan_0413.pdf` 판독 불가 · `SYN-CP-301.pdf` 중복 |

---

## 3. 체선료 지불 담당: 화면 → 함수 → 엔드포인트 → 엔진

엔드포인트 이름 · 요청 · 응답 꼴은 [demurrage-review-api.md §2](demurrage-review-api.md), 타입은 §5에 있습니다.

| 화면 · 행동 | 프론트 함수 | 엔드포인트 | 서버가 부를 것 |
|---|---|---|---|
| 체선료 현황 | `dashboardRows()` | `GET /dashboard/claims` | 없음(서버 DB 요약). 집계는 화면이 함(`dashboardOf`) |
| 청구 목록 | `listClaims()` | `GET /claims` | 저장된 run에서 요약 뽑기. 진행 중 → 보류 → 완료, 최근 접수 순 |
| 「청구 등록」 파일 · 본문 | `receive(items, by)` | `POST /claims/receive` | 종류 판정 → `extract(path, …, form_store, form_id=None)` → `pipeline.after_extract(…)` |
| 받은 문서 목록 · 삭제 | `listReceipts()` · `removeReceipt(no)` | `GET /receipts` · `DELETE /receipts/{no}` | 없음 |
| 청구 검토 열기 | `getRun(id)` | `GET /claims/{id}/run` | `review.rerun(item, sof, 원래 extract, 고치기 전체)` |
| 검토 항목 | `getItems(id)` | `GET /claims/{id}/items` | `review.items(run)` |
| 빠진 서류 올리기 | `receive(files, by, {claimId, kind})` | `POST /claims/{id}/documents` | SOF면 다시 대조 |
| 「값 확인」 · 「값 수정」 · 행 추가 · 삭제 | `applyEdits(id, edits, by)` | `POST /claims/{id}/edits` | 고치기 목록에 덧붙이고 `review.rerun(…)` |
| 수정 이력 | `getEdits(id)` | `GET /claims/{id}/edits` | 없음 |
| 시나리오 토글 | `runScenario(id, choices)` | `POST /claims/{id}/scenarios` | `review.scenario(item, sof, run, choices)` (저장 안 함) |
| 「현재 선택 저장」 | `listScenarios` · `saveScenario` | `GET` · `PUT` · `DELETE /claims/{id}/scenarios/saved…` | 없음 |
| 양식 바꾸기 | `chooseForm(id, formId)` | `POST /claims/{id}/form` | `extract(…, form_id="F0002" \| "new" \| None)` 다시 추출, **고치기는 버림** |
| 「검토 끝내기」 | `finishReview(id, by)` | `POST /claims/{id}/finish` | `form_memory.record_review("data/forms", {…})`. 막는 이유가 남으면 409 |
| 양식별 숫자 | `formStats()` | `GET /forms/stats` | `form_stats()` (숫자 · form_id만) |
| 처리 상태 버튼 | `workflowAction(id, action, {amount_cents, note}, by)` | `POST /claims/{id}/workflow` | 없음(업무 기록). 단계에 맞지 않으면 409 |
| 「기록 취소」 | `voidLast(id, note, by)` | `POST /claims/{id}/workflow/void` | 없음. 지우지 않고 `{action:'void', ref, note}` 덧붙임 |

- 화면에 꼭 지켜야 할 엔진 약속: 근거 없는 모델 값([§10](demurrage-review-api.md)), 양식 기억([§11](demurrage-review-api.md)), 처리 상태 · 현황([§12](demurrage-review-api.md)).
- 서버가 붙으면 `src/lib/demurrage.js`의 목업 계산(`applyEdits` · `itemsOf` · `scenarioOf`)은 쓰지 않습니다. 표시 함수 · 문구 표는 그대로 씁니다.

## 4. 계약 문서 담당: 제안 엔드포인트 (새로 제안)

계약 화면은 아직 가짜 API 층이 없고, `useContract.js` 저장소 안에 흉내(파일 이름으로 결과 고르기, 1.8초 뒤 붙이기)가 섞여 있습니다.
아래는 지불 담당 쪽과 같은 꼴로 맞춘 **제안**입니다. 서버가 정해 주면 프론트에서 `useContract.js`를 그 API로 바꿉니다.

| 화면 · 행동 | 지금 함수 | 제안 엔드포인트 | 요청 → 응답 | 서버가 부를 것 |
|---|---|---|---|---|
| 등록 문서 목록 | `state.regs` | `GET /contract/docs` | → `Reg[]` | 없음 |
| 파일 올리기 | `registerFiles(files, by)` | `POST /contract/docs` | multipart → `Reg[]` (`status: "extracting"`) | `run.extract_file` (비동기, 한 번에 하나) |
| 「붙여 넣은 메일 등록」 | `registerText(text, by)` | `POST /contract/docs/paste` | `{text}` → `Reg` | 같음 (recap) |
| 「삭제」 · 「다시 올리기」 | `removeReg(no)` | `DELETE /contract/docs/{no}` | — | 관련 검토 기록 처리 정해야 함 |
| 문서 추출 결과 | `DOCS[doc_id]` | `GET /contract/docs/{doc_id}` | → 파서 문서 JSON (`source` · `work` 빼고) | `data/out/<doc_id>.json` |
| 근거 쪽 이미지 | `pageImage(doc_id, page)` · `pageCount` | `GET /contract/docs/{doc_id}/pages/{n}` | → 이미지 | `ocr.page_images()` |
| 「원본 보기」 | `docFile(doc_id)` | `GET /contract/docs/{doc_id}/file` | → 원본 PDF · 텍스트 | 저장한 원본 |
| 선박(거래) 목록 · 추출값 표 | `DEALS`, `dealViews(state)` | `GET /contract/deals` | → `deals` + 검토 기록 | `reconcile.reconcile` (+ `reconcile.load`가 검토 기록 반영) |
| 「원문과 일치」 · 같은 쪽 한꺼번에 확인 | `review` · `reviewMany` | `POST /contract/reviews` | `{doc, field, action:"confirm", note?}[]` | `data/review/edits.jsonl`에 덧붙이기 |
| 「고친 값 저장」 · 불일치 값 고르기 | `review(…, value, from)` | `POST /contract/reviews` | `{doc, field, action:"set", old, new}` | 같음 |
| 「양식이 틀림」 · 「되돌리기」 | `chooseForm(doc_id, choice, by)` | `POST /contract/docs/{doc_id}/form` | `{choice: "new" \| "F3" \| "auto"}` | `edits.jsonl`에 `{field:"_form", action:"set", new}`. **다음 일괄 실행 때 반영** |
| 고를 수 있는 양식 번호 | `formIds()` | `GET /contract/forms` | → `[{id}]` | `data/forms/forms.json`의 `id`만 |
| (지불 담당 화면) 계약 조건 | `contractTermsOf(state, vessel)` | 청구 run에 `contract`로 넣어 줌 | — | [demurrage-review-api.md §8](demurrage-review-api.md) |

```ts
interface Reg {               // 등록 한 건
  no: number
  doc_id: string | null       // 파서가 끝나야 생김
  kind: 'cp' | 'recap' | 'sales' | null
  form: 'pdf' | 'scan' | 'docx' | 'eml' | 'txt' | 'paste'
  name: string                // 파일 이름 · 메일 첫 줄
  at: string; by: string      // 서버가 채움
  status: 'extracting' | 'done' | 'error'
  error: 'vessel' | 'kind' | 'empty' | 'duplicate' | null   // + 파서 실행 실패 키(미정)
}
```

- 화면의 검토 key는 **거래 단위**(`<거래 key>:<칸>`)이고 파서는 **문서 단위**(`doc`, `field`)입니다. 쓸 때 그 행의 출처 문서(`row.src.doc_id`)로 바꿔 보냅니다.
- 화면이 읽는 문서 · 거래 꼴, 검토 필수 판정 규칙은 [contract-parser-handoff.md §3 · §4](contract-parser-handoff.md)에 있습니다. 검토 필수는 파서 `review[]`가 아니라 칸의 `evidence` · `checks`로 화면이 정합니다.

---

## 5. 누가 무엇을 맡나

| | 서버가 저장 | 매번 다시 계산(저장 안 함) | 화면이 함 |
|---|---|---|---|
| 지불 담당 | 받은 원본 · 접수 기록 · 서류 목록, **원래 추출(덮어쓰지 않음)**, 고치기 목록 전체, 저장한 시나리오, 고른 양식 · 검토 끝낸 기록, 처리 기록(덧붙이기만) | 대조 · 검토 항목 · 시나리오 · 의견서 (`rerun`으로 같은 값이 나옴) | 처리 상태 계산(`workflowOf`), 현황 집계, 표시 문구 |
| 계약 담당 | 받은 원본 · 등록 목록, 파서 출력, 검토 기록(`edits.jsonl`, 덧붙이기만), 쪽 이미지 | 거래 묶음(`reconcile`) | 검토 필수 판정 · 출처 표시 · 양식 기본값(`contract.js`) |

## 6. 공통 약속

- **사용자 · 시각:** `by` · `at`은 **서버가 로그인 사용자로 채웁니다.** 화면이 보낸 `by`는 믿지 않습니다. 시각은 KST ISO(`+09:00`), 금액은 USD **센트 정수**.
- **동시 편집:** 고치기는 지금 보고 있는 값을 `from`에 담아 보냅니다. 현재 값과 다르면 **오류가 아니라 200 + `results[].error: "stale"`** 로 돌려줍니다(지불 담당 §4).
- **느린 추출:** 엔진 · 파서는 로컬 Ollama라 한 건에 수 분이 걸릴 수 있습니다. 등록은 「추출 중」으로 먼저 돌려주고 끝나면 붙이는 **비동기** 흐름(폴링 또는 SSE)이어야 하고, 파서 · Ollama 호출은 **한 번에 하나씩**이 안전합니다.
- **오류 키:** 화면 문구는 키로 정합니다. 지불 담당 `RECEIPT_ERROR` · `EDIT_ERROR`(`demurrage.js`), 계약 담당 `ERROR`(`useContract.js`). 청구가 없으면 404 → 화면이 「다시 불러오기」를 보입니다.
- **권한:** 지불 담당 데이터(`run` · `items`)는 `payer`만, 계약 데이터는 `contract`만. 계약 조건을 지불 담당에 넘기는 건 서버가 run에 넣어서.

## 7. 기밀 (꼭)

- 원문 인용(`quote`), 문서 값, 양식 기억 폴더(`data/forms/`), 파서 `data/` 아래 전부는 원문과 같은 기밀입니다.
- **화면 응답에 넣지 않을 필드:** 파서 문서 맨 위 `source` · `work`(원문 경로 · OCR 캐시), 엔진 `form.fingerprint`, record의 `pages` · `extract`, `forms.json`의 `id` 외 칸.
- 로그 · 콘솔 · 오류 메시지에 문서 이름 · 값 · 인용을 넣지 않습니다. 외부 AI API · 클라우드로 보내지 않습니다(LLM은 로컬 Ollama).

## 8. 서버 쪽에서 정해야 할 것

1. **청구 ↔ SOF · C/P 짝짓기 기준**(청구 번호 · 선박명 · 항차 · 선주 · C/P 번호). 애매하면 누가 고르는지.
2. **접수 경로:** 메일 수신인지 선주 포털인지.
3. **계약 거래 key:** 지금은 거래의 첫 문서라, 문서가 더 붙으면 바뀌어 검토 기록이 끊길 수 있음 → IMO + laydays 같은 바뀌지 않는 key 권장.
4. **파서 실행 실패 키:** 지금은 없음(`vessel` · `kind` · `empty` · `duplicate`만).
5. **양식 기본값 행의 「변경 조항 없음 확인」** 을 어느 문서에 남길지(출처 문서가 없음).
6. **계약 값이 바뀌면** 이미 만든 시나리오 · 의견서를 다시 대조할지, 알림만 할지.
7. **관리자 화면 역할 목록**(`src/lib/accounts.js` `ROLE_LABELS`)에 `payer` · `contract` 추가.

## 9. 추천 연결 순서

1. **읽기:** `GET /claims` · `GET /claims/{id}/run` · `GET /claims/{id}/items` · `GET /dashboard/claims`, 계약 `GET /contract/docs` · `GET /contract/deals` · `GET /contract/docs/{doc_id}` (+ 쪽 이미지)
2. **기록 쓰기(엔진 없이):** 처리 상태 · 기록 취소, 저장한 시나리오, 계약 검토 기록 · 양식 선택
3. **엔진 호출:** 고치기(`rerun`) · 시나리오 · 양식 바꾸기 · 검토 끝내기
4. **등록(업로드):** 청구 접수 · 서류 올리기 · 계약 문서 등록 (비동기 작업 큐)

1단계만 붙여도 화면이 실제 데이터로 열리고, 단계마다 목업 함수를 하나씩 `fetch`로 바꾸면 됩니다.

## 10. 목업이라 실제와 다른 점

- 새로고침하면 모든 기록이 처음으로 돌아갑니다.
- 지불 담당: 고친 뒤 다시 계산은 흉내입니다. 줄 · 점검 · 검토 항목만 바뀌고 **대조 금액 · 의견서 · 시나리오는 고정**입니다(시나리오는 모든 조합을 실제 엔진으로 미리 계산해 둠).
- 지불 담당: 지난 청구 45건은 요약만 있어 읽기 전용으로 열립니다. 접수일 · 합의 · 지급 날짜는 규칙으로 만든 합성 값입니다.
- 계약 담당: 등록은 파일 이름으로 결과를 고르고, 중복은 파일 이름으로 판정합니다(실제는 내용 해시나 `doc_id`).
- 날짜는 시연 기준 시각(2025-11-09)에 맞춰 옮겼습니다. 스캔 쪽 이미지는 원본 날짜(2028년) 그대로입니다.
- 아직 없는 기능: 시효(time bar), 분할 지급 · 선지급, 계약 확정값 → 스케줄러 계산 연결, 768px 이하 레이아웃.

## 11. 코드 위치

| 무엇 | 어디 |
|---|---|
| 지불 담당 가짜 API (JSDoc 타입 포함) | `src/lib/demurrageApi.js` |
| 지불 담당 표시 · 목업 계산 · 처리 상태 · 집계 | `src/lib/demurrage.js` (+ `demurrage.test.js`) |
| 계약 담당 저장소 · 흉내 | `src/state/useContract.js` |
| 계약 담당 파서 JSON → 화면 행 | `src/lib/contract.js` (+ `contract.test.js`) |
| 화면 | `src/screens/ClaimDashboard.jsx` · `ClaimList.jsx` · `ClaimReview.jsx` · `ContractDocs.jsx` · `ContractTerms.jsx` |
| 목업 데이터 | `src/mock/demurrage/` · `src/mock/contract/` |
| 목업 다시 만들기 | `tools/demurrage-mock/` · `tools/contract-mock/` (각 파일 머리에 순서) |
| 역할 · 메뉴 | `src/lib/workspace.js` |
