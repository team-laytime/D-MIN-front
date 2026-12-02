import assert from 'node:assert/strict'
import { test } from 'node:test'
import { comparisonContext } from './precedentComparison.js'
import { candidateIdentity, decisionScope, decisionsFor } from './precedentDecision.js'
import { cancelPlan, fixPlan, planSnapshot, resetWorkspace, setRole, ws } from './workspace.js'

const data = new Map()
const storage = {
  get length() { return data.size }, key: (index) => [...data.keys()][index],
  getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })

const candidate = (id, berth, requestId) => ({
  id, label: `후보 ${id}`, total: 50, status: 'FEASIBLE', preset: { id: id === 'A' ? 'base' : requestId },
  req: { request_id: requestId }, resp: { plan: { waits: 0 }, params: { tank: { safe_max_pct: 75 } } },
  placements: [{ vid: 's1', bid: berth, etb: 30, etu: 60, dem: { cents: 50 } }], tankViolation: [], requirements: [], notes: [],
})
const scen = { id: 'sample', name: '날짜', request: { start: '2025-10-03T00:00:00Z' }, window: { start: 0, end: 4320 }, vessels: [], berths: [] }

test('confirmation saves the version, all candidates and risk evidence once, even when retried', () => {
  resetWorkspace()
  data.clear()
  setRole('scheduler')
  const a = candidate('A', '1', 'wind'), b = candidate('B', '2', 'wind'), c = candidate('C', '3', 'vessel_buffer')
  const candidates = [a, b, c]
  const evidence = { id: 'WORK_GAP-1', evidence: { ships: 4 } }
  const reference = { scope: decisionScope(scen, 1, a, candidates), caseId: '2025-05-23-ulsan-72h', asOf: '2025-05-23T00:00:00Z', title: '연속 접안 사례',
    sourceEvidence: { riskId: 'WORK_GAP-2' } }
  const agentEvidence = { runId: 'run-1', asOf: scen.request.start, slot: 'A', calculatedSlot: 'B', notes: ['B의 배치를 사용했습니다.'],
    selection: { source: 'agent', strategy: 'CONSERVATIVE_WIND', rule: { strategy: 'SAFE_INVENTORY', why: '탱크 1등급' }, agent: { reason: '풍속 여유가 작음' }, fallback: null } }
  const agentBriefing = { status: 'done', summary: 'A가 가장 쌉니다.', model: 'test', points: [], checks: [], unknowns: [] }
  const request = { requestId: 'request-1', cand: a, candidates, scen, version: 1, reference, agentEvidence, agentBriefing, reason: '교대 간격을 비교',
    appliedChanges: ['추가 선석 지정'], skippedChanges: ['우선 접안 요청'],
    checkedRisks: ['교대 간격'], uncheckedRisks: ['탱크 재고'], risks: { A: { state: 'done', data: { risks: [evidence] } }, B: { state: 'error' } }, alternativeSlot: 'C', recheck: '출하 마감이 확정될 때' }
  const preview = planSnapshot(request)
  assert.equal(preview.no, 0)
  assert.equal(ws.plans.length, 0)
  assert.equal(decisionsFor(storage, scen.id).length, 0)
  const saved = fixPlan(request)
  // 보고서 첨부는 확정 당시 값으로 고정되고, 판단 지원 기록(B 전략 선택, 참고 사례, 브리핑 요약)을 담는다
  assert.equal(saved.report.status, '확정 v1')
  assert.equal(saved.report.support.selection.strategy, 'CONSERVATIVE_WIND')
  assert.equal(saved.report.support.reference.title, '연속 접안 사례')
  assert.equal(saved.decision.agentBriefing.summary, 'A가 가장 쌉니다.')
  for (const key of ['appliedChanges', 'skippedChanges', 'checkedRisks', 'uncheckedRisks']) {
    assert.deepEqual(saved[key], request[key])
    assert.deepEqual(saved.decision[key], request[key])
  }
  assert.equal(fixPlan(request), saved)
  assert.equal(ws.plans.length, 1)
  assert.equal(ws.log.filter((item) => item.action === '계획 확정').length, 1)
  assert.equal(decisionsFor(storage, scen.id).length, 1)
  assert.equal(saved.decision.candidates.length, 3)
  assert.equal(saved.decision.candidates[0].displayPreset, 'base')
  assert.equal(saved.decision.candidates[0].appliedPreset, 'wind')
  assert.equal(saved.decision.candidates[2].placements[0].bid, '3')
  assert.equal(saved.decision.candidates[1].riskState, 'error')
  assert.equal(saved.decision.alternativeSlot, 'C')
  assert.equal(saved.decision.reference.sourceEvidence.riskId, 'WORK_GAP-2')
  assert.deepEqual(decisionsFor(storage, scen.id)[0].agentEvidence, agentEvidence)
  assert.equal(saved.decision.reason, '교대 간격을 비교')
  assert.throws(() => fixPlan({ ...request, requestId: 'wrong-evidence', agentEvidence: { ...agentEvidence, slot: 'B' } }), /에이전트 근거/)
  evidence.evidence.ships = 9
  assert.equal(saved.decision.candidates[0].risks[0].evidence.ships, 4)
  assert.throws(() => fixPlan({ ...request, requestId: 'wrong-version', version: 2 }), /참고 사례/)
  assert.throws(() => fixPlan({ ...request, cand: b }), /후보 버전/)
  cancelPlan('새 작업을 반영함')
  assert.equal(decisionsFor(storage, scen.id)[0].cancelled, true)
  assert.equal(fixPlan(request).cancelled, true)
  assert.equal(ws.plans.length, 1)
  assert.equal(fixPlan({ ...request, requestId: 'request-2' }).no, 2)
  resetWorkspace()
  assert.equal(decisionsFor(storage, scen.id).length, 2)
})

test('unavailable storage and wrong role do not create a half-confirmed plan', () => {
  resetWorkspace()
  setRole('user')
  const a = candidate('A', '1', 'base')
  const request = { requestId: 'test-failed-write', scen, cand: a, candidates: [a], version: 1, risks: {}, uncheckedRisks: [] }
  assert.throws(() => fixPlan(request), /스케줄러/)
  setRole('scheduler')
  const write = storage.setItem
  try {
    storage.setItem = () => { throw new Error('quota') }
    assert.throws(() => fixPlan(request), /quota/)
    assert.equal(ws.plans.length, 0)
  } finally { storage.setItem = write }
})

test('current search uses the applied tank limit and respects fixed berths', () => {
  const a = candidate('A', '1', 'tank'), b = candidate('B', '2', 'base')
  const risk = { id: 'TANK-1', kind: 'TANK', tank: '석유제품 반출', severity: 'HIGH', start: '2025-10-03T00:15:00Z',
    evidence: { side: 'OVER', worst_pct: 79, limit_pct: 80 } }
  const risks = { A: { state: 'done', data: { risks: [risk] } } }
  const result = comparisonContext(scen, a, [a, b], risks)
  assert.deepEqual(result.options[0].constraint, { kind: 'tank', timing: 'planning', direction: 'upper', tank: '석유제품 반출', limitPct: 75, marginPct: -4 })
  assert.equal(result.canReassignBerth, true)
  assert.equal(comparisonContext({ ...scen, fixes: [{ vid: 's1' }] }, a, [a, b], risks).canReassignBerth, false)
  assert.notEqual(candidateIdentity(a).placementKey, candidateIdentity(b).placementKey)
})
