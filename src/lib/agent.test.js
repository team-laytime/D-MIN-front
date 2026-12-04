// 12-03 에이전트 통합 화면 규칙: 보고서(AGENT-01) → 화면 모델, B 전략 판단 글.
// 서버 · 에이전트와 붙인 흐름은 로컬 통합 환경에서 확인한다(docs/server-integration.md 6단계).
import test from 'node:test'
import assert from 'node:assert/strict'
import { attemptsText, evidenceLabel, fallbackText, reportFinished, selectionText, toAgentReport } from './agent.js'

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
  assert.deepEqual(['rule', 'a_summary', 'tank:윤활유 반출', 'wind:#3~7', 'tried:SAFE_INVENTORY', 'tried:HALF_BUFFER', 'tried:NEW', 'other'].map(evidenceLabel),
    ['규칙 기본안', '후보 A 요약', '탱크 윤활유 반출', '풍속 #3~7', '앞선 시도 안전재고 강화', '앞선 시도 도착 · 작업 지연 대비 절반', '앞선 시도 NEW', 'other'])
})

test('B 다시 고르기 글: 시도 하나면 없음, 통과한 시도 채택, 모두 걸리면 가장 적은 것 채택', () => {
  const tank = { strategy: 'SAFE_INVENTORY', variant: 'TANK', source: 'AGENT', issues: ['TANK_NOT_IMPROVED'], status: 'FEASIBLE' }
  const wind = { strategy: 'CONSERVATIVE_WIND', variant: 'WIND', source: 'AGENT', issues: [], status: 'FEASIBLE' }
  assert.equal(attemptsText(null), null)
  assert.equal(attemptsText({ source: 'RULE' }), null)
  assert.equal(attemptsText({ attempts: [wind], finalAttempt: 0 }), null)
  assert.equal(attemptsText({ attempts: [tank, wind], finalAttempt: 1 }),
    '다시 계산 1회: 안전재고 강화 → 탱크 여유 개선 없음 → 보수적 풍속 기준 채택')
  const same = { strategy: 'CONSERVATIVE_WIND', variant: 'WIND', source: 'RULE', issues: ['SAME_AS_A', 'TANK_NOT_IMPROVED'] }
  const none = { strategy: 'HALF_BUFFER', variant: 'BUFFER_HALF', source: 'RULE', issues: ['NO_PLAN', 'NEW_CODE'] }
  assert.equal(attemptsText({ attempts: [tank, same, none], finalAttempt: 0 }),
    '다시 계산 2회: 안전재고 강화 → 탱크 여유 개선 없음 → 보수적 풍속 기준 → A와 같은 계획 · 탱크 여유 개선 없음 → 도착 · 작업 지연 대비 절반 → 계획 못 찾음 · NEW_CODE · 모두 점검에 걸려 걸린 항목이 가장 적은 안전재고 강화 채택')
})
