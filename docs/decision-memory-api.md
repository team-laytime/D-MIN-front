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
| `agentBriefing` | 확정 당시 화면에 보인 AI 후보 브리핑(요약, 근거, 검증 결과, 모델). 계산과 확정에는 쓰지 않는 참고 기록이다 |
| `changeFromPrevious` | 이미 통보한 이전 확정안 대비 변경과 재통보 대상(아래 「재통보 영향」). 첫 확정이면 `null` |
| `situation` | 판단 당시 운영 상황(교통·재고·설비·고정·출하). 비용과 선택은 넣지 않는다 |

`placements[]`의 시각은 **기준 시각부터 분**이다(`etb`, `etu`, `ws`, `wf`). `vid`는 엔진의 선박 ID와 같다.

### 계획과 실적을 잇는 키

`vid` = `호출부호-입항연도-항차(-접안순번)`. 엔진(`berth_sim.data_files.ship_id`)과 같은 규칙이며, 접안 순번이 없으면 빼고 잇는다. 백엔드 실적 로그도 이 키로 접안 기록을 찾을 수 있어야 한다.

## 피드백(`feedback`)

| 필드 | 내용 |
|---|---|
| `generatedAt` | 만든 시각 |
| `deviations` | 코드가 계산한 편차(아래 「편차 계산 방법」). `rows[]`는 선박별 `status`(`matched`·`missing`), 계획·실제 선석과 시각, `etbDiffMin`·`etuDiffMin`·`stayDiffMin`·`arrivalDiffMin`·`waitDiffMin`(+는 늦음). `summary`는 맞춘 척수, 선석 변경, 접안 차이 평균·90백분위, 2시간 이상 늦음·이름, 체류 차이, 늦게 도착·더 대기한 척수 |
| `deviations.observableBy` | 맞춘 선박 중 가장 늦은 실제 이안 시각. 이 시각 전에는 실적을 알 수 없다 |
| `deviations.caveat` | 과거 재생의 실적은 당시 실제 운영 결과이며 이 확정안을 따른 결과가 아님 |
| `masked` | 판단 근거·재검토 조건에서 선박 ID·호출부호·선박명을 별칭(V1…)으로 바꾼 문장. 에이전트에는 이것만 보낸다 |
| `analysis` | Feedback Agent 결과. `findings[]`는 `kind`(`fact`·`estimate`·`unknown`), 문장, 근거 ID와 검증 결과. `lessons[]`는 다음 판단에서 확인할 점. 실패하면 `status: error`이고 편차는 그대로 남는다 |
| `review` | 사람의 검토 `{status, who, note, at}`. 없으면 초안 |

실적 출처는 지금 **과거 재생**뿐이다. 판단 기록의 데이터셋 파일에 든 실제 접안·이안 기록(`berthed`, `unberthed`, `actual_berth`), NOR 제출 시각(`nor_tender`)과 관측 기상을 쓴다. 운영에서는 백엔드가 이 이벤트 로그를 같은 키로 넘겨야 한다. 하역 시작·종료, 중단 사유, 정산 체선료가 생기면 편차 항목을 늘린다.

## 편차 계산 방법 (`scripts/plan-actual.js`)

판단 기록에서 **확정한 후보의 스냅숏**(`candidates[selectedSlot].placements`)을 계획으로 쓴다. 분 단위 시각은 `asOf`를 더해 UTC 시각으로 바꾼다.

1. **매칭**: 계획 선박마다 `vid`(항차 키)로 실적을 찾는다. 접안·이안·선석 기록이 없으면 `missing`(실적 없음), 실제 접안이 기준 시각보다 앞서면 `missing`(기준 시각 이전 접안)으로 두고 평균에서 뺀다. 0으로 채우지 않는다.
2. **선박별 차이**(분, +는 늦음): `etbDiffMin` = 실제 접안 − 계획 접안, `etuDiffMin` = 실제 이안 − 계획 이안, `stayDiffMin` = 실제 체류 − 계획 체류, `berthChanged` = 선석이 다른지.
3. **접안 차이 분해**(NOR 제출 시각이 있을 때): 계획 접안 = 계획 ETA + 계획 대기, 실제 접안 = NOR 제출 + 실제 대기이므로
   `etbDiffMin` = `arrivalDiffMin`(NOR 제출 − 계획 ETA) + `waitDiffMin`(실제 대기 − 계획 대기)이 정확히 성립한다. 도착 차이가 크면 배가 늦게 왔고, 대기 차이가 크면 와서 선석을 더 기다린 것이다. NOR은 도착 자체가 아니라 하역 준비 완료 통지이므로 도착의 근사값이다.
4. **요약**: 맞춘 척수, 선석 변경 척수, 접안 차이의 절댓값 평균과 90백분위(최근접 순위), 2시간 이상 늦음·이름 척수, 체류 차이 평균, 2시간 이상 늦은 배 중 늦게 도착한 배(`lateByArrival`)와 더 기다린 배(`lateByWaiting`). 2시간은 확정 화면 모니터링의 「ETA ±2시간이면 다시 계산 권고」와 같은 기준이다.
5. **실적 확인 시각**(`observableBy`): 맞춘 선박의 실제 이안 중 가장 늦은 시각. 에이전트 검색의 미래 정보 차단에 쓴다.

원인은 코드가 단정하지 않는다. 위 수치와 판단 당시 리스크, 사후 관측 풍속을 Feedback Agent가 조회해 확인된 사실·추정·미확인으로 나눈다.

## 재통보 영향 (`src/lib/planChange.js`)

같은 데이터·기준 시각에 이미 확정해 통보한 계획이 있으면, 새 후보와 배별로 비교해 **메일을 다시 보내야 하는 정도**를 잰다. 후보 비교 표의 「확정 vN 대비」 줄, 확정 패널, 판단 기록(`changeFromPrevious`), 확정 통보 메일의 「재통보」 표시, Review Agent의 `get_change_impact` 도구가 같은 계산을 쓴다.

| 변경(한 척) | 가중치 |
|---|---:|
| 새로 들어옴 · 빠짐 | 5 |
| 다른 부두로 이동 | 4 |
| 같은 부두 다른 선석 · 같은 선석에서 접안 순서(앞 배) 바뀜 | 3 |
| 접안·이안 시각 2시간 이상 이동 | 2 |
| 1~2시간 이동 | 1 |
| 같은 선석 1시간 미만 이동 | 0 (변경으로 세지 않음) |

- 한 척에서 가장 큰 가중치 하나를 쓰고, 옛·새 접안 중 하나라도 현재부터 24시간 안이면 두 배로 한다(이미 받은 하역·입출항 작업 지시가 바뀜).
- 점수는 배별 가중치 합. 수준은 변경 없음(`none`), 가중치 3 이상 배가 있으면 `high`, 나머지는 `low`.
- 다시 보낼 곳: 바뀐 배의 옛·새 부두 하역팀, 24시간 안 변경이면 입출항 작업지시, 탱크 배가 2시간 이상 움직이거나 빠지고 들어오면 그 생산계획팀, 체선료 합계가 바뀌면 지불 부서. 확정 통보 메일의 받는 곳 규칙과 같다.
- 가중치는 프로토타입 기준이다. 운영 정책에 맞춰 `CHANGE_WEIGHT`를 조정한다.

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
