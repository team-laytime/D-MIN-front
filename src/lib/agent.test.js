// 12-03 에이전트 통합 화면 규칙: 보고서(AGENT-01) → 화면 모델, B 전략 판단 글, 피드백 검토 요청 · 편차 표 순서.
// 서버 · 에이전트와 붙인 흐름은 로컬 통합 환경에서 확인한다(docs/server-integration.md 6단계).
import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from './api.js'
import { actualsMissing, causesByKind, evidenceLabel, fallbackText, reportFinished, reviewBody, reviewerName, selectionText, signedHours, toAgentReport, topDeviations } from './agent.js'

const fact = (id, label, unit, value, display, toolCallId = 'input') => ({ id, label, unit, value, display, source: { toolCallId, pointer: `/candidates/0/${id}` } })

test('보고서 상태: 끝남은 DONE · FALLBACK · FAILED, 칸이 없으면 끝난 것으로 본다', () => {
  assert.equal(reportFinished(null), true)
  assert.equal(reportFinished({ status: 'PENDING' }), false)
  assert.equal(reportFinished({ status: 'RUNNING', finished: false }), false)
  assert.equal(reportFinished({ status: 'FALLBACK', source: 'RULE' }), true)
  assert.equal(reportFinished({ status: 'DONE' }), true)
})

test('AI 보고서: 글마다 근거 fact를 서버 서식 값과 출처로 붙인다', () => {
  const m = toAgentReport({
    runId: 31, status: 'DONE', source: 'AGENT', fallbackReason: null, finishedAt: '2025-11-09T09:03:00+09:00',
    model: { agentVersion: '0.3.0', model: 'gpt-6.2-sol', reportSchemaVersion: 1 }, toolCallCount: 4,
    labels: ['가상 데이터', '의사결정 보조용', 'AI 작성'],
    report: {
      summary: { text: '후보 A가 $1,234.56로 가장 낮습니다.', factIds: ['f1'] },
      candidates: [{ key: 'B', headline: { text: 'B는 탱크 여유를 둡니다.', factIds: ['f2'] }, points: [{ text: '체선 3척', factIds: [] }] }],
      risks: [{ riskId: 'r1', candidateKey: 'A', text: '3부두 강풍', factIds: ['f2'] }],
      precedents: [{ caseId: 'c1', simulated: true, text: '비슷한 날 B를 골랐습니다.', factIds: [] }],
      checks: [{ text: '윤활유 탱크 하한을 확인하십시오.', factIds: ['f9'] }],
      facts: [fact('f1', '후보 A 체선료', 'USD_CENTS', 123456, '$1,234.56'), fact('f2', '최저 재고', 'PERCENT', 23.3, '23.3%', 'call_2')],
    },
  })
  assert.equal(m.finished, true)
  assert.deepEqual(m.model, { name: 'gpt-6.2-sol', version: '0.3.0' })
  assert.deepEqual(m.report.summary.facts, [{ id: 'f1', label: '후보 A 체선료', display: '$1,234.56', unit: 'USD_CENTS', source: '서버 입력 /candidates/0/f1' }])
  assert.equal(m.report.candidates[0].headline.facts[0].source, '도구 call_2 /candidates/0/f2')
  assert.equal(m.report.candidates[0].points[0].text, '체선 3척')
  assert.deepEqual(m.report.risks[0], { id: 'r1', key: 'A', text: '3부두 강풍', facts: m.report.candidates[0].headline.facts })
  assert.equal(m.report.precedents[0].simulated, true)
  // 보고서에 없는 fact id는 「근거 없음」으로 드러낸다
  assert.equal(m.report.checks[0].facts[0].source, '근거 없음')
})

test('규칙 보고서 · 쓰는 중: 폴백 사유 글, 본문 없음', () => {
  const rule = toAgentReport({ runId: 31, status: 'FALLBACK', source: 'RULE', fallbackReason: 'VALIDATION_FAILED', model: null, toolCallCount: 2, labels: ['가상 데이터', '의사결정 보조용'],
    report: { summary: { text: '규칙 요약', factIds: [] }, candidates: [], risks: [], precedents: [], checks: [], facts: [] } })
  assert.equal(rule.source, 'RULE')
  assert.equal(rule.fallbackText, 'Agent 글의 숫자가 계산 결과와 맞지 않음')
  assert.equal(rule.model, null)
  const pending = toAgentReport({ runId: 32, status: 'PENDING', source: null, report: null, labels: [] })
  assert.equal(pending.finished, false)
  assert.equal(pending.report, null)
  assert.equal(fallbackText('NEW_CODE'), 'NEW_CODE')
  assert.equal(fallbackText(null), null)
})

test('B 전략 판단 글: 에이전트 선택(규칙 기본안과 다름 · 같음), 규칙 폴백', () => {
  const rule = { variant: 'WIND', reason: '풍속 중간' }
  assert.equal(selectionText({ source: 'AGENT', rule, agent: { variant: 'TANK', strategy: 'SAFE_INVENTORY', reason: '탱크 여유 작음' }, fallback: null, elapsedMs: 6400 }),
    'Agent가 안전재고 강화 선택 (규칙 기본안: 보수적 풍속 기준)')
  assert.equal(selectionText({ source: 'AGENT', rule, agent: { variant: 'WIND', strategy: 'CONSERVATIVE_WIND' }, fallback: null }),
    'Agent가 보수적 풍속 기준 선택 (규칙 기본안과 같음)')
  assert.equal(selectionText({ source: 'RULE', rule: { variant: 'BUFFER_HALF', reason: '' }, agent: null, fallback: 'AGENT_TIMEOUT', elapsedMs: 30000 }),
    '규칙 기본안 도착 · 작업 지연 대비 절반 · Agent 응답이 제한 시간을 넘김')
  assert.equal(selectionText({ source: 'RULE', rule, agent: null, fallback: null, elapsedMs: 0 }), '규칙 기본안 보수적 풍속 기준')
  assert.equal(selectionText(null), null)
})

test('에이전트 근거 id → 짧은 이름', () => {
  assert.deepEqual(['rule', 'a_summary', 'tank:윤활유 반출', 'wind:#3~7', 'memory:7', 'other'].map(evidenceLabel),
    ['규칙 기본안', '후보 A 요약', '탱크 윤활유 반출', '풍속 #3~7', '과거 판단 #7', 'other'])
})

test('피드백 검토 요청: 검토 완료만 확인한 교훈 순번(중복 없이 정렬), 빈 의견은 null', () => {
  assert.deepEqual(reviewBody({ status: 'REVIEWED', note: '  맞음 ', verifiedLessons: [2, 0, 2] }), { status: 'REVIEWED', note: '맞음', verifiedLessons: [0, 2] })
  assert.deepEqual(reviewBody({ status: 'REJECTED', note: ' ', verifiedLessons: [1] }), { status: 'REJECTED', note: null, verifiedLessons: [] })
})

test('편차 표 · 원인 묶음 · 시간 글', () => {
  const vessels = [{ vesselId: 'B', etbDiffMin: -30 }, { vesselId: 'A', etbDiffMin: 30 }, { vesselId: 'C', etbDiffMin: 240 }, { vesselId: 'D', etbDiffMin: null }]
  assert.deepEqual(topDeviations(vessels, 3).map((v) => v.vesselId), ['C', 'A', 'B'])
  assert.deepEqual(causesByKind([{ kind: 'INFERRED', text: 'b' }, { kind: 'CONFIRMED', text: 'a' }, { kind: 'WHAT', text: 'c' }]).map((g) => [g.kind, g.items.map((x) => x.text)]),
    [['CONFIRMED', ['a']], ['INFERRED', ['b']], ['UNKNOWN', ['c']]])
  assert.equal(signedHours(90), '+1.5시간')
  assert.equal(signedHours(-18), '−0.3시간')
  assert.equal(signedHours(null), '-')
  assert.equal(reviewerName({ id: 3, name: '김스케줄' }), '김스케줄')
  assert.equal(reviewerName('이검토'), '이검토')
})

test('실적 없음(409 ERR_ACTUALS_NOT_AVAILABLE)만 따로 알린다', () => {
  assert.equal(actualsMissing(new ApiError(409, { code: 'ERR_ACTUALS_NOT_AVAILABLE', detail: '실적 없음' })), true)
  assert.equal(actualsMissing(new ApiError(409, { code: 'ERR_CONFLICT' })), false)
  assert.equal(actualsMissing(new Error('x')), false)
})
