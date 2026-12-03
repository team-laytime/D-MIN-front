import assert from 'node:assert/strict'
import { test } from 'node:test'
import { candidateCosts, candidateSummary, compareSituations, precedentRecommendation, situationFromScenario } from './precedentSituation.js'
import { searchPrecedents } from './precedent.js'
import { comparisonContext, situationQuery } from './precedentComparison.js'

const scen = () => ({ request: { start: '2025-10-03T00:00:00Z', params: { horizon: { days: 3 } } },
  window: { start: 0, end: 4320 }, vessels: Array.from({ length: 20 }, (_, i) => ({ eta: i * 100 - 300, compat: ['1', '2'] })),
  occupied: [{ bid: '3' }], tanks: [{ name: '원유', cap: 1000, start: 760 }], blocks: [], fixes: [] })
const situation = () => situationFromScenario(scen())
const card = (caseId, extra = {}) => ({
  caseId, caseGroupId: caseId, asOf: '2025-05-01T00:00:00Z', observableBy: '2025-05-04T00:00:00Z',
  partition: 'development', provenance: 'ai_simulated_scheduler_review', operationalEligible: false,
  situation: situation(), intent: 'selection', action: 'resequence_with_berth_changes', requires: ['reassignBerth'],
  constraint: { kind: 'tank' }, checks: [], ...extra,
})
const query = () => ({ mode: 'simulation', retrieval: 'situation', asOf: '2025-10-03T00:00:00Z',
  caseId: 'current', caseGroupId: 'current', situation: situation(), capabilities: {} })

test('whole-situation retrieval uses multiple operating dimensions and is invariant to costs and historical choice', () => {
  const exact = card('exact')
  const near = card('near', { situation: { ...situation(), traffic: { ...situation().traffic, arriving24h: 10 } } })
  const opposite = card('opposite', { situation: { ...situation(), tanks: [{ ...situation().tanks[0], startPct: 21 }] } })
  const index = { formatVersion: 2, cases: [near, opposite, exact] }
  const first = searchPrecedents(index, query())
  assert.deepEqual(first.matches.map((c) => c.caseId), ['exact', 'near'])
  assert.ok(first.matches[1].differences.some((d) => d.key === 'arriving24h'))
  assert.ok(first.matches[0].missing.some((s) => s.includes('당시 예보')))
  const changed = { ...index, cases: index.cases.map((c) => ({ ...c, selected: { slot: 'C', expected_demurrage_cents: 999999 },
    candidates: [{ slot: 'A', expectedDemurrageCents: 0 }, { slot: 'C', expectedDemurrageCents: 999999 }] })) }
  assert.deepEqual(searchPrecedents(changed, { ...query(), candidates: [{ total: 1e12 }] }).matches.map((c) => [c.caseId, c.score]),
    first.matches.map((c) => [c.caseId, c.score]))
})

test('retrieval still excludes future windows, held-out and current groups; reading a case does not authorize its action', () => {
  const source = card('valid')
  const index = { formatVersion: 2, cases: [source,
    card('future', { observableBy: '2025-10-05T00:00:00Z' }), card('evaluation', { partition: 'evaluation' }),
    card('current'), card('same-group', { caseGroupId: 'current' }), card('operational', { operationalEligible: true }),
  ] }
  const result = searchPrecedents(index, query())
  assert.deepEqual(result.matches.map((c) => c.caseId), ['valid'])
  assert.equal(result.matches[0].referenceAllowed, false)
  const permitted = searchPrecedents(index, { ...query(), capabilities: { reassignBerth: true } })
  assert.equal(permitted.matches[0].referenceAllowed, true)
  assert.equal(result.matches[0].score, permitted.matches[0].score)
  const spoofed = { ...query(), caseId: 'valid', caseGroupId: 'fake' }
  assert.equal(searchPrecedents(index, spoofed).matches.some((c) => c.caseGroupId === source.caseGroupId), false)
})

const recommendationCandidate = (slot, appliedPreset, overrides = {}) => ({
  slot, appliedPreset, available: true, eligible: true, riskState: 'done', risks: [],
  expectedDemurrageCents: 5000, ...overrides,
})
const recommendationCase = card('historical', {
  decision: 'select', candidateSetComplete: true, selected: { slot: 'A' },
  candidates: [recommendationCandidate('A', 'tank')],
})

test('recommendation follows the applied preset rather than the historical displayed letter', () => {
  const candidates = [recommendationCandidate('A', 'base'), recommendationCandidate('B', 'tank'), recommendationCandidate('C', 'vessel_buffer')]
  const index = { formatVersion: 2, cases: [recommendationCase] }
  const permitted = { reassignBerth: true }
  const matches = searchPrecedents(index, { ...query(), capabilities: permitted }).matches
  assert.equal(precedentRecommendation(matches, candidates, permitted)?.current.slot, 'B')
  assert.equal(precedentRecommendation(matches, candidates, {}), null)
})

test('recommendation abstains on incomplete, high-risk, or ambiguous current candidates', () => {
  const a = recommendationCandidate('A', 'base')
  const c = recommendationCandidate('C', 'vessel_buffer')
  const recommend = (b, aCandidate = a) => precedentRecommendation([recommendationCase], [aCandidate, b, c], { reassignBerth: true })
  assert.equal(recommend(recommendationCandidate('B', 'tank', { riskState: 'running' })), null)
  assert.equal(recommend(recommendationCandidate('B', 'tank', { risks: [{ severity: 'HIGH' }] })), null)
  assert.equal(recommend(recommendationCandidate('B', 'tank'), recommendationCandidate('A', 'tank')), null)
  assert.equal(recommend(recommendationCandidate('B', 'wind')), null)
})

test('no evidence is invented for an old index, unrecorded forecast, or missing inventory', () => {
  assert.equal(searchPrecedents({ formatVersion: 1, cases: [] }, query()).status, 'situation_index_required')
  const input = scen()
  input.request.weather = [{ time: '2025-10-04T00:00:00Z', wind_ms: 50 }]
  assert.equal(situationFromScenario(input).weather, null)
  assert.equal(situationFromScenario(input, { issuedAt: '2025-10-04T00:00:00Z', maxWindMs: 50 }).weather, null)
  assert.equal(situationFromScenario(input, { issuedAt: '2025-10-02T00:00:00Z', maxWindMs: 12 }).weather.maxWindMs, 12)
  input.tanks = [{ name: '원유', cap: null, start: null }]
  assert.deepEqual(situationFromScenario(input).tanks, [])
  const match = compareSituations(situation(), situationFromScenario(input))
  assert.ok(match.missing.includes('원유 시작 재고 미기록'))
  assert.equal(compareSituations({}, {}), null)
  assert.equal(compareSituations({ ...situation(), weather: { maxWindMs: 10 } }, { ...situation(), weather: { maxWindMs: 20 } }), null)
  assert.equal(compareSituations(situation(), { ...situation(), tanks: [{ ...situation().tanks[0], startPct: 50 }] }), null)
})

test('equipment phase and scope, fixed operations, tank limits and export terms must be compatible', () => {
  const input = scen()
  input.blocks = [{ kind: 'EQUIPMENT', start: 60, end: 180, berths: ['2'] }]
  const outage = situationFromScenario(input)
  for (const block of [
    { kind: 'EQUIPMENT', start: -60, end: 60, berths: ['2'] },
    { kind: 'EQUIPMENT', start: 60, end: 180, berths: ['3'] },
    { kind: 'EQUIPMENT', start: 60, end: 900, berths: ['2'] },
  ]) assert.equal(compareSituations(outage, situationFromScenario({ ...input, blocks: [block] })), null)
  assert.equal(compareSituations(outage, situation()), null)
  assert.equal(compareSituations(situation(), situationFromScenario({ ...scen(), params: { tank: { safe_max_pct: 75 } } })), null)
  input.blocks = []; input.fixes = [{ bid: '2', etb: 60 }]
  assert.equal(compareSituations(situationFromScenario(input), situation()), null)
  input.fixes = []
  input.request.requirements = [{ kind: 'LOAD_BY', material_codes: ['JET'], min_qty: 100, at: '2025-10-03T04:00:00Z' }]
  const dispatch = situationFromScenario(input)
  const changed = structuredClone(input); changed.request.requirements[0].material_codes = ['FO']
  assert.equal(compareSituations(dispatch, situationFromScenario(changed)), null)
  changed.request.requirements[0] = { ...input.request.requirements[0], unit: 'M3' }
  assert.equal(compareSituations(dispatch, situationFromScenario(changed)), null)
})

test('premiums use the cheapest eligible candidate, preserve ties and do not divide by zero or treat missing plans as free', () => {
  const make = (slot, amount, eligible = true) => ({ slot, expectedDemurrageCents: amount, eligible })
  const [a, b, c, d] = candidateCosts([make('A', 12000), make('B', 10000), make('C', 10000), make('D', 1, false)])
  assert.deepEqual([a.extraCents, a.extraPct, b.extraCents, c.extraCents, d.extraCents], [2000, 20, 0, 0, null])
  const zero = candidateCosts([make('A', 0), make('B', 100), make('C', null, false)])
  assert.deepEqual(zero.map((r) => [r.extraCents, r.extraPct]), [[0, null], [100, null], [null, null]])
  const summary = candidateSummary({ id: 'C', total: null }, { state: 'error' })
  assert.equal(summary.available, false); assert.equal(summary.eligible, false)
  assert.equal(summary.expectedDemurrageCents, null); assert.equal(summary.riskState, 'error')
})

test('switching the focused candidate does not change the situation; incomplete cases remain diagnosis-only', () => {
  const candidate = (id, total, berth) => ({ id, total, req: { request_id: 'base' }, resp: { plan: { waits: 0 } },
    placements: [{ vid: 'v', bid: berth, etb: 0, etu: 60 }] })
  const a = candidate('A', 100, '1'), b = candidate('B', 200, '2')
  const first = comparisonContext(scen(), a, [a, b], {})
  const second = comparisonContext(scen(), b, [a, b], {})
  assert.deepEqual(first.situation, second.situation)
  assert.deepEqual(situationQuery(first).situation, situationQuery(second).situation)
  const incomplete = card('missing', { intent: 'diagnosis', candidateSetComplete: false, decision: 'recalculate', requires: ['rerunSolver'] })
  const index = { formatVersion: 2, cases: [incomplete, card('chosen')] }
  const found = searchPrecedents(index, { ...query(), diagnosisOnly: true, capabilities: { rerunSolver: true } })
  assert.deepEqual(found.matches.map((c) => c.caseId), ['missing'])
  assert.equal(found.matches[0].referenceAllowed, false)
})
