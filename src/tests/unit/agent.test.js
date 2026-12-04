// 12-04 에이전트 화면 규칙: 근거 칩 이름, 후보 추천(GET /runs/{id}/recommendation) → 화면 모델.
import test from 'node:test'
import assert from 'node:assert/strict'
import { baselineText, confidenceText, evidenceLabel, fallbackText, precedentText, toRecommendation } from '../../utils/agent.js'

test('근거 id → 짧은 이름: B 전략 · 후보 추천 공통, 리스크 · 사례는 받은 글로', () => {
  assert.deepEqual(['rule', 'a_summary', 'baseline', 'tank:윤활유 반출', 'wind:#3~7', 'tried:SAFE_INVENTORY', 'tried:HALF_BUFFER', 'tried:NEW', 'cand:B', 'other'].map((id) => evidenceLabel(id)),
    ['규칙 기본안', '후보 A 요약', '규칙 기준', '탱크 윤활유 반출', '풍속 #3~7', '앞선 시도 안전재고 강화', '앞선 시도 도착 · 작업 지연 대비 절반', '앞선 시도 NEW', '후보 B', 'other'])
  const riskText = (slot, id) => (slot === 'A' && id === 'tank-1' ? '원유 탱크 하한 벗어남' : null)
  assert.equal(evidenceLabel('risk:A/tank-1', { riskText }), '후보 A 리스크 · 원유 탱크 하한 벗어남')
  assert.equal(evidenceLabel('risk:C/gone', { riskText }), '후보 C 리스크')
  assert.equal(evidenceLabel('risk:B/x'), '후보 B 리스크')
  const precedents = [{ id: 'case:k1', title: '태풍 전 B 선택', simulated: true }, { id: 'k2', title: '11월 확정', simulated: false }]
  assert.equal(evidenceLabel('case:k1', { precedents }), 'AI 모의 사례 · 태풍 전 B 선택')
  assert.equal(evidenceLabel('case:k2', { precedents }), '과거 사례 · 11월 확정')
  assert.equal(evidenceLabel('case:zz', { precedents }), '과거 사례')
})

test('폴백 · 확신 · 규칙 기준 글', () => {
  assert.equal(fallbackText('TOO_FEW_CANDIDATES'), '계획이 있는 후보가 둘보다 적음')
  assert.equal(fallbackText('INVALID_ANSWER'), 'Agent 답이 서버 점검을 통과하지 못함')
  assert.equal(fallbackText('NEW_CODE'), 'NEW_CODE')
  assert.equal(fallbackText(null), null)
  assert.deepEqual(['HIGH', 'MEDIUM', 'LOW', 'ODD', null].map(confidenceText), ['높음', '보통', '낮음', 'ODD', null])
  assert.equal(baselineText({ slot: 'A', rule: '높음 리스크 없는 후보 중 체선료가 가장 낮음' }), '규칙 기준: 후보 A — 높음 리스크 없는 후보 중 체선료가 가장 낮음')
  assert.equal(baselineText({ slot: 'B', rule: '' }), '규칙 기준: 후보 B')
  assert.equal(baselineText(null), null)
})

test('후보 추천 DONE → 화면 모델: 제목 · 다른 후보 조건 · 규칙 기준과 다름 · 모의 사례', () => {
  const m = toRecommendation({
    status: 'DONE', source: 'AGENT', recommendedSlot: 'B', reason: '비용이 조금 늘지만 탱크 리스크가 줄어듭니다.',
    whenToChooseOther: [{ slot: 'A', condition: '탱크 반출 일정이 확실하면' }, { slot: 'C', condition: '' }],
    evidenceIds: ['cand:B', 'risk:A/tank-1', 'case:k1', 'baseline'], confidence: 'MEDIUM',
    baseline: { slot: 'A', rule: '높음 리스크 없는 후보 중 체선료가 가장 낮음' },
    precedents: [{ id: 'case:k1', title: '태풍 전 B 선택', asOf: '2026-11-20T09:00:00+09:00', selectedSlot: 'B', simulated: true }],
    fallback: null, model: 'gpt-6.2-sol',
  })
  assert.equal(m.status, 'DONE')
  assert.equal(m.slot, 'B')
  assert.equal(m.title, 'AI 추천: 후보 B')
  assert.equal(m.confidenceText, '보통')
  // 조건이 빈 항목은 뺀다
  assert.deepEqual(m.others, [{ slot: 'A', condition: '탱크 반출 일정이 확실하면' }])
  assert.equal(m.baselineText, '규칙 기준: 후보 A — 높음 리스크 없는 후보 중 체선료가 가장 낮음')
  assert.equal(m.differs, true)
  assert.equal(m.hidden, false)
  assert.equal(m.cached, false)
  assert.equal(precedentText(m.precedents[0]), 'AI 모의 사례 · 2026-11-20 · 후보 B 선택 · 태풍 전 B 선택')
  assert.equal(precedentText({ id: 'case:k2', title: '', asOf: null, selectedSlot: null, simulated: false }), '과거 사례')
  const same = toRecommendation({ status: 'DONE', recommendedSlot: 'A', baseline: { slot: 'A', rule: 'x' } })
  assert.equal(same.differs, false)
  assert.deepEqual(same.others, [])
  assert.deepEqual(same.precedents, [])
})

test('후보 추천 NONE · PENDING: 사유 글, 기능을 꺼 두었으면 숨김', () => {
  assert.equal(toRecommendation(null), null)
  const none = toRecommendation({ status: 'NONE', source: 'NONE', recommendedSlot: null, fallback: 'AGENT_TIMEOUT', baseline: { slot: 'A', rule: 'x' } })
  assert.equal(none.status, 'NONE')
  assert.equal(none.slot, null)
  assert.equal(none.title, null)
  assert.equal(none.fallbackText, 'Agent 응답이 제한 시간을 넘김')
  assert.equal(none.differs, false)
  assert.equal(none.hidden, false)
  assert.equal(none.cached, false)
  assert.equal(toRecommendation({ status: 'NONE', fallback: 'RECOMMEND_DISABLED' }).hidden, true)
  const pending = toRecommendation({ status: 'PENDING' })
  assert.equal(pending.status, 'PENDING')
  assert.equal(pending.hidden, false)
  // DONE인데 자리가 없으면 추천 없음으로 본다
  assert.equal(toRecommendation({ status: 'DONE', recommendedSlot: null }).status, 'NONE')
})

test('이전 판단 재사용: 추천 응답 cached', () => {
  assert.equal(toRecommendation({ status: 'DONE', recommendedSlot: 'C', cached: true }).cached, true)
  // true만 재사용으로 본다(없거나 다른 값이면 아님)
  assert.equal(toRecommendation({ status: 'DONE', recommendedSlot: 'C', cached: 'yes' }).cached, false)
})
