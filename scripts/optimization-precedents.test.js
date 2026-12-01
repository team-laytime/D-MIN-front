import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { reviewCandidates } from './optimization-precedents.js'
import { buildScen } from '../src/lib/dataset.js'
import { situationFromScenario } from '../src/lib/precedentSituation.js'
import { withTimeBase } from '../src/lib/time.js'

const fixture = JSON.parse(readFileSync(new URL('../docs/fixtures/precedent-agent-synthetic.json', import.meta.url))).cases[0]
const dataset = { request: fixture.candidates[0].request, days: 3 }
const situation = withTimeBase(fixture.as_of, () => situationFromScenario(buildScen(dataset)))
const index = { formatVersion: 2, cases: [
  { caseId: 'older-selection', caseGroupId: 'group-1', asOf: '2026-08-01T00:00:00Z', observableBy: '2026-08-04T00:00:00Z',
    partition: 'development', operationalEligible: false, provenance: 'ai_simulated_scheduler_review',
    situation, requires: ['reassignBerth'], intent: 'selection', constraint: { kind: 'tank' } },
  { caseId: 'older-hold', caseGroupId: 'group-2', asOf: '2026-07-01T00:00:00Z', observableBy: '2026-07-04T00:00:00Z',
    partition: 'development', operationalEligible: false, provenance: 'ai_simulated_scheduler_review',
    situation, requires: ['rerunSolver'], intent: 'diagnosis', constraint: { kind: 'solverFailure' } },
] }
const candidates = () => fixture.candidates.map((candidate) => ({ ...structuredClone(candidate),
  risk: { state: 'done', data: candidate.risks },
}))

test('review binds a matched case and displayed A evidence to the engine result that actually produced its plan', () => {
  const results = candidates()
  const [a, b] = results
  b.response.plan.total_cents = a.response.plan.total_cents
  a.response.tanks = a.response.tanks.map(t => ({ ...t, levels_t: [0.21 * t.capacity_t] }))
  b.response.tanks = b.response.tanks.map(t => ({ ...t, levels_t: [0.50 * t.capacity_t] }))
  b.risk = { state: 'error' }
  const { evidence, search } = reviewCandidates(index, dataset, results).bySlot.A
  assert.equal(evidence.calculatedSlot, 'B')
  assert.equal(evidence.preset, b.preset.label)
  assert.equal(evidence.riskState, 'error')
  assert.equal(evidence.riskCounts, null)
  assert.equal(search.matches[0].caseId, 'older-selection')
  assert.equal(search.matches[0].referenceAllowed, false)
})

test('missing candidates limit the review to diagnosis and keep current checks without a case index', () => {
  const results = candidates()
  results[1] = { slot: 'B', reason: 'NO_PLAN' }
  const { bySlot, diagnostic } = reviewCandidates(index, dataset, results)
  assert.equal(bySlot, undefined)
  assert.deepEqual(diagnostic.search.matches.map(card => card.caseId), ['older-hold'])
  const unavailable = reviewCandidates(null, dataset, results).diagnostic
  assert.equal(unavailable.search.status, 'unavailable')
  assert.match(unavailable.checks.join(' '), /계산 한도와 호환 선석/)
})
