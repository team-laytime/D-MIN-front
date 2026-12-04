import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { briefCandidates } from './briefing-agent.js'
import { reviewCandidates } from './optimization-precedents.js'
import { recommendCandidate } from './recommendation-agent.js'
import { selectBStrategy } from './strategy-agent.js'
import { bOptions, presetsFor } from '../src/lib/presets.js'

const fixture = JSON.parse(readFileSync(new URL('../docs/fixtures/precedent-agent-synthetic.json', import.meta.url))).cases[0]
const [a, b, c] = fixture.candidates
const snapshot = a.request
const vesselIds = snapshot.vessels.map(v => `${v.call_sign}`)
const leaks = (value) => vesselIds.filter(id => JSON.stringify(value).includes(id))
const callAll = async (tools) => {
  const outputs = []
  for (const [name, tool] of Object.entries(tools)) {
    const slot = tool.parameters?.properties?.slot?.enum?.[0]
    const pair = tool.parameters?.properties?.a?.enum
    outputs.push(await tool.run(name === 'compare_candidates' ? { a: pair[0], b: pair[1] } : slot ? { slot } : {}))
  }
  return outputs
}
const strategyWith = (output, extra = {}) => selectBStrategy({ snapshot, responseA: a.response, riskA: { state: 'done', data: a.risks },
  available: true, ...extra,
  agent: async ({ tools }) => ({ output, calls: Object.keys(tools), model: 'test', ms: 1, outputs: await callAll(tools) }) })

test('Strategy Agent picks only an allowed strategy backed by tool evidence, and otherwise falls back to the rule', async () => {
  const rule = (await selectBStrategy({ snapshot, responseA: a.response, riskA: null, available: false })).selection
  assert.equal(rule.source, 'rule')
  const other = ['SAFE_INVENTORY', 'CONSERVATIVE_WIND'].find(s => s !== rule.strategy)
  const chosen = await strategyWith({ strategy: other, reason: '탱크 근거', evidence_ids: ['tank:양방향', 'invented:1'], uncertainties: [] })
  assert.equal(chosen.selection.source, 'agent')
  assert.equal(chosen.selection.strategy, other)
  assert.deepEqual(chosen.selection.agent.evidenceIds, ['tank:양방향'])
  assert.equal(chosen.why, '탱크 근거')
  assert.deepEqual(chosen.params, bOptions({ window: { start: 0, end: 4320 }, params: snapshot.params, wind: [] }, a.response).options[other].params)

  const unsupported = await strategyWith({ strategy: other, reason: '근거 없음', evidence_ids: ['invented:1'], uncertainties: [] })
  assert.equal(unsupported.selection.source, 'rule')
  assert.equal(unsupported.selection.strategy, rule.strategy)
  const noBuffers = { ...snapshot, vessels: snapshot.vessels.map(({ arrival_buffer_h, work_buffer_h, ...v }) => v) }
  const half = await strategyWith({ strategy: 'HALF_BUFFER', reason: '버퍼', evidence_ids: ['summary:A'], uncertainties: [] }, { snapshot: noBuffers })
  assert.equal(half.selection.source, 'rule')
  assert.match(half.selection.fallback, /버퍼/)
  const failed = await selectBStrategy({ snapshot, responseA: a.response, riskA: null, available: true, agent: async () => { throw Error('timeout') } })
  assert.equal(failed.selection.strategy, rule.strategy)
  assert.match(failed.selection.fallback, /timeout/)
})

test('agent tools send summary metrics without vessel identifiers or risk wording', async () => {
  let strategyOutputs, briefingOutputs
  await selectBStrategy({ snapshot, responseA: a.response, riskA: { state: 'done', data: a.risks }, available: true,
    agent: async ({ tools }) => { strategyOutputs = await callAll(tools); throw Error('stop') } })
  const results = [a, b, c].map(x => ({ slot: x.slot, preset: x.preset, request: x.request, response: x.response, risk: { state: 'done', data: x.risks } }))
  const review = reviewCandidates(null, { request: snapshot, days: 3 }, results)
  await briefCandidates({ results, review, asOf: snapshot.start, available: true,
    agent: async ({ tools }) => { briefingOutputs = await callAll(tools); throw Error('stop') } })
  assert.ok(strategyOutputs.length && briefingOutputs.length)
  assert.deepEqual(leaks([strategyOutputs, briefingOutputs]), [])
  assert.equal(JSON.stringify([strategyOutputs, briefingOutputs]).includes(a.risks.risks[0].title), false)
})

test('briefing marks claims whose sources or amounts did not come from the tools', async () => {
  const results = [a, b, c].map(x => ({ slot: x.slot, preset: x.preset, request: x.request, response: x.response, risk: { state: 'done', data: x.risks } }))
  const review = reviewCandidates(null, { request: snapshot, days: 3 }, results)
  const briefing = await briefCandidates({ results, review, asOf: snapshot.start, available: true, agent: async ({ tools }) => {
    const [list] = await callAll(tools)
    return { model: 'test', ms: 1, calls: ['list_candidates'], output: {
      summary: `A는 ${list[0].expected_demurrage}입니다.`,
      points: [{ text: `B는 A보다 ${list[1].extra_vs_lowest}입니다.`, sources: ['candidate:B'] },
        { text: 'C는 $1.00 더 듭니다.', sources: ['candidate:C'] }, { text: '근거 없는 주장', sources: ['case:none'] }],
      checks: [], unknowns: [] } }
  } })
  assert.equal(briefing.status, 'done')
  assert.deepEqual(briefing.summaryIssues, [])
  assert.deepEqual(briefing.points.map(p => p.verified), [true, false, false])
  assert.match(briefing.points[1].issues[0], /\$1\.00/)
  assert.deepEqual(briefing.points[2].sources, [])
})

function recommendationInput() {
  const results = ['A', 'B', 'C'].map((slot, i) => ({ slot, preset: { id: ['base', 'tank', 'buffer'][i] },
    response: { status: 'OPTIMAL', plan: { total_cents: 5000 + i * 500 } },
    risk: { state: 'done', data: { risks: i === 0 ? [{ kind: 'TANK', severity: 'MEDIUM' }]
      : i === 2 ? [{ kind: 'LAYTIME', severity: 'HIGH', title: 'sensitive' }] : [] } } }))
  const card = { caseId: 'past', referenceAllowed: true, provenance: 'ai_simulated_scheduler_review',
    decision: 'select', candidateSetComplete: true, selected: { slot: 'A' },
    candidates: ['A', 'B', 'C'].map((slot) => ({ slot, eligible: true, expectedDemurrageCents: 6000, risks: [] })) }
  const bySlot = Object.fromEntries(results.map(({ slot }) => [slot, { evidence: { calculatedSlot: slot },
    search: { matches: [slot === 'A' ? { ...card, caseId: 'other' } : card] } }]))
  return { results, review: { bySlot }, available: true }
}

test('LLM compares both triplets and can recommend a different slot from the one chosen in the historical case', async () => {
  const result = await recommendCandidate({ ...recommendationInput(), agent: async ({ task, schema }) => {
    const { current, cases } = JSON.parse(task)
    assert.deepEqual(current.map((c) => c.slot), ['A', 'B', 'C'])
    assert.deepEqual(cases[0].candidates.map((c) => c.slot), ['A', 'B', 'C'])
    assert.equal(cases[0].selectedSlot, 'A')
    assert.deepEqual(schema.properties.slot.enum, ['A', 'B', null])
    assert.doesNotMatch(task, /sensitive/)
    return { output: { slot: 'B', caseId: 'past', riskReduction: 'TANK:MEDIUM', reason: '추가 비용이 들지만 탱크 리스크를 줄입니다.' } }
  } })
  assert.equal(result.status, 'done')
  assert.equal(result.slot, 'B')
  assert.equal(result.caseId, 'past')
  assert.deepEqual(result.tradeoff, { cheapestSlot: 'A', extraCents: 500, kind: 'TANK', severity: 'MEDIUM', before: 1, after: 0 })
})

test('LLM does not turn unsupported outputs, unavailable evaluation, or service failure into a recommendation', async () => {
  const input = recommendationInput()
  for (const [slot, caseId, reason] of [['A', 'past', '다른 후보의 근거'], ['C', 'past', '높은 위험'], ['B', 'unknown', '없는 근거'],
    ['B', 'past', '비용은 $10입니다.'], [null, null, '근거 부족']]) {
    const result = await recommendCandidate({ ...input, agent: async () => ({ output: { slot, caseId, reason, riskReduction: 'TANK:MEDIUM' } }) })
    assert.equal(result.status, 'abstained')
  }
  for (const riskReduction of [null, 'LAYTIME:MEDIUM']) {
    const result = await recommendCandidate({ ...input, agent: async () => ({
      output: { slot: 'B', caseId: 'past', reason: '비용을 더 지불하는 편이 좋습니다.', riskReduction },
    }) })
    assert.equal(result.status, 'abstained')
  }
  const noImprovement = recommendationInput()
  noImprovement.results[0].risk.data.risks = []
  const cheapest = await recommendCandidate({ ...noImprovement, agent: async ({ schema }) => {
    assert.deepEqual(schema.properties.slot.enum, ['A', null])
    return { output: { slot: 'A', caseId: 'other', reason: '비용을 낮추면서 유사 사례의 운영 조건을 유지합니다.', riskReduction: null } }
  } })
  assert.equal(cheapest.slot, 'A')
  assert.equal(cheapest.tradeoff, null)
  const failed = await recommendCandidate({ ...input, agent: async () => { throw Error('timeout') } })
  assert.equal(failed.status, 'abstained')
  input.results[0].risk.data = { counts: { HIGH: 1 } }
  let called = false
  const incomplete = await recommendCandidate({ ...input, agent: async () => { called = true } })
  assert.equal(incomplete.status, 'abstained')
  assert.equal(called, false)
})

test('what-if presets reuse the B strategy chosen in the run', () => {
  const scen = { window: { start: 0, end: 4320 }, params: {}, wind: [], presets: [{ id: 'base', params: {} }, {}, { id: 'vessel_buffer', params: {} }] }
  const simA = { id: 'A', preset: { id: 'base' }, tanks: [] }
  assert.equal(presetsFor(scen, [simA, { id: 'B', preset: { id: 'wind' } }])[1].id, 'wind')
  assert.equal(presetsFor(scen, [simA])[1].id, bOptions(scen, simA).options[bOptions(scen, simA).rule].id)
})
