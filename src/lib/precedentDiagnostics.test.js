import assert from 'node:assert/strict'
import { test } from 'node:test'
import { candidateAvailability, rankSims } from './dataset.js'
import { checksForConstraint, searchPrecedents } from './precedent.js'
import { solverDiagnosticContext } from './precedentComparison.js'

const scen = {
  request: { start: '2025-12-07T00:00:00Z', vessels: [], params: { solver: { time_limit_s: 15 } } },
  window: { start: 0, end: 4320 },
  vessels: [], blocks: [], fixes: [], params: {},
}
const noPlan = { status: 'NO_PLAN', plan: null }
const planned = { status: 'FEASIBLE', plan: { vessels: [], total_cents: 200 },
  window: { end: '2025-12-10T00:00:00Z' } }

test('checks for a current tank constraint are available on an empty search result', () => {
  const constraint = { kind: 'tank', tank: '석유제품 반출', direction: 'upper', limitPct: 80, marginPct: 5.5, timing: 'extension' }
  const result = searchPrecedents({ formatVersion: 1, cases: [] }, {
    asOf: scen.request.start, mode: 'simulation', intent: 'selection', constraint,
  })
  assert.equal(result.status, 'no_match')
  assert.match(checksForConstraint(constraint).join(' '), /승인 운영 한계.*최신 입출고 및 재고/)
  assert.deepEqual(checksForConstraint({ kind: 'constructor' }), [])
})

test('an unavailable A and a skipped B still expose diagnostics and preserve the independent C plan', () => {
  const incomplete = [
    { slot: 'A', response: noPlan, request: scen.request },
    { slot: 'B', reason: 'depends_on_a' },
    { slot: 'C', response: planned, request: scen.request, preset: { id: 'vessel_buffer' } },
  ]
  const availability = candidateAvailability(incomplete)
  assert.deepEqual(availability.map(({ slot, available, status, timeLimit, reason }) => (
    [slot, available, status, timeLimit, reason]
  )), [['A', false, 'NO_PLAN', 15, undefined], ['B', false, null, null, 'depends_on_a'], ['C', true, 'FEASIBLE', 15, undefined]])
  assert.deepEqual(rankSims(incomplete.filter(candidate => candidate.response?.plan)).map(candidate => candidate.id), ['C'])

  const context = solverDiagnosticContext(scen, availability)
  const [option] = context.options
  assert.equal(option.intent, 'diagnosis')
  assert.deepEqual(option.constraint, { kind: 'solverFailure', baselineAvailable: false, missingCount: 2 })
  assert.equal(context.keepCandidate, false)
  assert.equal(context.canReassignBerth, false)
  assert.match(checksForConstraint(option.constraint)[0], /계산 한도와 호환 선석 제약/)
  const prior = { caseId: '2025-04-19-ulsan-72h', caseGroupId: 'april', asOf: '2025-04-19T00:00:00Z',
    observableBy: '2025-04-25T00:00:00Z', partition: 'development', operationalEligible: false,
    provenance: 'ai_simulated_scheduler_review', intent: 'diagnosis', constraint: option.constraint, requires: ['rerunSolver'] }
  const index = { formatVersion: 1, cases: [prior] }
  assert.equal(searchPrecedents(index, { ...context, ...option, mode: 'simulation',
    capabilities: { rerunSolver: true } }).matches[0].caseId, prior.caseId)
})

test('an API failure is not reported as a solver NO_PLAN result', () => {
  const [candidate] = candidateAvailability([{ slot: 'A', request: scen.request, reason: 'service unavailable' }])
  assert.equal(candidate.available, false)
  assert.equal(candidate.status, null)
  assert.equal(candidate.reason, 'service unavailable')
})
