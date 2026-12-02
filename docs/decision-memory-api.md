# 판단 기록 저장소(Decision Memory) API

D-MIN-prototype-palantir / [프론트 가이드](frontend-guide.md)

확정 판단, 계획 대비 실적 편차, Feedback Agent 분석과 사람의 검토를 한 기록으로 묶는다. 검토를 마친 기록만 다음 최적화의 Strategy·Review Agent가 참고한다.

지금은 Vite 에이전트 서버의 프로토타입(`scripts/decision-memory.js`)이 기록 하나를 파일 하나(`.dmin/decision-memory/<id>.json`, Git 제외)로 저장한다. 위치는 `DMIN_MEMORY_DIR`로 바꿀 수 있다. **운영에서는 백엔드가 같은 경로와 형식으로 대체한다.** 화면(`src/lib/decisionMemory.js`)은 경로만 부르므로 바꿀 필요가 없다.

## 흐름

```mermaid
flowchart LR
    F[스케줄러 확정] -->|POST /decision-records| S[(판단 기록)]
    S -->|POST /{id}/feedback| D[계획 대비 실적 편차<br/>plan-actual.js]
    D --> FA[Feedback Agent<br/>사실 · 추정 · 미확인]
    FA --> S
    S -->|POST /{id}/review<br/>reviewed · rejected| S
    S -.->|검토 완료 · 시간 조건 통과| SA[Strategy Agent · Review Agent<br/>search_decision_history]
```

## 엔드포인트

| 메서드·경로 | 요청 | 응답 |
|---|---|---|
| `POST /decision-records` | 판단 기록(아래) | 새로 저장 201, 같은 ID·같은 `scope`는 200(저장하지 않음), `scope`가 다르면 409 |
| `GET /decision-records?scenarioId=` | | `{records: [요약]}` 최신 기준 시각 순 |
| `GET /decision-records/{id}` | | 판단 기록 전체(`feedback` 포함) |
| `POST /decision-records/{id}/feedback` | 본문 없음 | 실적과 비교하고 분석해 `feedback`을 만든 기록. 검토를 마친(`reviewed`) 피드백이면 409 |
| `POST /decision-records/{id}/review` | `{status: reviewed \| rejected, who, note}` | 검토를 남긴 기록. 피드백이 없으면 409 |

같은 사이트 요청만 받는다(`Sec-Fetch-Site: cross-site`는 403). 프로토타입에는 사용자 인증이 없다. 백엔드는 스케줄러 권한을 확인하고 `who`를 로그인 사용자로 채워야 한다.

## 판단 기록

화면의 `fixPlan`이 만든다(`src/lib/workspace.js`). 브라우저 `localStorage`에도 같은 기록이 남는다.

| 필드 | 내용 |
|---|---|
| `id` | 확정 요청 ID(16진수 32자). 재시도해도 같다 |
| `scope` | 계획 조건 버전과 세 후보의 식별자. 같은 ID인데 다르면 다른 확정이다 |
| `scenarioId` | 데이터셋 ID(`real-2025@2025-11-09 09:00` 형태 가능). 과거 재생에서 실적 파일을 찾는 키 |
| `asOf` | 기준 시각(UTC ISO) |
| `planNo`, `at`, `who` | 확정 버전, 확정 시각, 확정한 사람 |
| `selectedSlot`, `alternativeSlot` | 확정 후보, 경합 후보 |
| `reason`, `recheck` | 사람이 쓴 판단 근거, 재검토 조건 |
| `checkedRisks`, `uncheckedRisks`, `appliedChanges`, `skippedChanges` | 확인한 리스크, 반영한 조건 변경 |
| `candidates[]` | 세 후보 스냅숏: `slot`, 프리셋, 비용, `placements[]`(아래), 리스크 판정 |
| `reference` | 사람이 붙인 유사 사례 |
| `agentEvidence` | 산출 근거. `selection`에 B 전략의 규칙 기본안, Agent 판단, 돌아간 사유가 있다 |
| `situation` | 판단 당시 운영 상황(교통·재고·설비·고정·출하). 비용과 선택은 넣지 않는다 |

`placements[]`의 시각은 **기준 시각부터 분**이다(`etb`, `etu`, `ws`, `wf`). `vid`는 엔진의 선박 ID와 같다.

### 계획과 실적을 잇는 키

`vid` = `호출부호-입항연도-항차(-접안순번)`. 엔진(`berth_sim.data_files.ship_id`)과 같은 규칙이며, 접안 순번이 없으면 빼고 잇는다. 백엔드 실적 로그도 이 키로 접안 기록을 찾을 수 있어야 한다.

## 피드백(`feedback`)

| 필드 | 내용 |
|---|---|
| `generatedAt` | 만든 시각 |
| `deviations` | 코드가 계산한 편차. `rows[]`는 선박별 `status`(`matched`·`missing`), 계획·실제 선석과 시각, `etbDiffMin`·`etuDiffMin`·`stayDiffMin`(+는 늦음). `summary`는 맞춘 척수, 선석 변경, 접안 차이 평균·상위 10%, 2시간 이상 늦음·이름, 체류 차이 |
| `deviations.observableBy` | 맞춘 선박 중 가장 늦은 실제 이안 시각. 이 시각 전에는 실적을 알 수 없다 |
| `deviations.caveat` | 과거 재생의 실적은 당시 실제 운영 결과이며 이 확정안을 따른 결과가 아님 |
| `masked` | 판단 근거·재검토 조건에서 선박 ID·호출부호·선박명을 별칭(V1…)으로 바꾼 문장. 에이전트에는 이것만 보낸다 |
| `analysis` | Feedback Agent 결과. `findings[]`는 `kind`(`fact`·`estimate`·`unknown`), 문장, 근거 ID와 검증 결과. `lessons[]`는 다음 판단에서 확인할 점. 실패하면 `status: error`이고 편차는 그대로 남는다 |
| `review` | 사람의 검토 `{status, who, note, at}`. 없으면 초안 |

실적 출처는 지금 **과거 재생**뿐이다. 판단 기록의 데이터셋 파일에 든 실제 접안·이안 기록(`berthed`, `unberthed`, `actual_berth`)과 관측 기상을 쓴다. 운영에서는 백엔드가 접안·이안 이벤트 로그를 같은 키로 넘겨야 한다. 하역 시작·종료, 중단 사유, 정산 체선료가 생기면 편차 항목을 늘린다.

## 에이전트 검색 규칙

`searchMemory`(`scripts/decision-memory.js`)가 Strategy·Review Agent의 `search_decision_history` 도구에 결과를 준다.

- `review.status = reviewed`인 기록만 쓴다. 초안과 반려는 쓰지 않는다.
- 기록의 `asOf`가 현재 기준 시각보다 앞서고, `observableBy`도 현재 기준 시각 이전이어야 한다. 미래 실적을 미리 보는 일을 막는다.
- 유사도는 유사 사례 검색과 같은 상황 비교(`compareSituations`)이며, 비용과 당시 선택은 순위에 넣지 않는다. 최대 세 건.
- 에이전트에 넘기는 값: 기준 날짜, 유사도와 상황 공통점·차이, 선택 후보·프리셋·B 전략 선택 경위, 별칭으로 바꾼 판단 근거, 편차 요약, 검증된 교훈. 선박 식별자와 선박별 편차 행은 넘기지 않는다.

## 백엔드로 옮길 때

1. 같은 경로와 응답 형식을 제공하고, 프로토타입 미들웨어(`memoryRoute`)를 끈다.
2. 실적 로그를 위 키로 조회해 `comparePlanToActual`과 같은 편차를 만든다. 편차 계산을 백엔드로 옮기면 이 문서의 필드명을 유지한다.
3. `searchMemory`와 같은 조건(검토 완료, 시간 조건, 상황 비교)의 검색 API를 에이전트 서버에 제공한다.
4. 판단 근거는 사람이 쓴 문장이므로 외부 LLM에는 `masked`만 보낸다.
