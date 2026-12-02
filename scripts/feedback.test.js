import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildFeedback, maskText } from './feedback-agent.js'
import { comparePlanToActual, percentile, vesselKey as keyOf } from './plan-actual.js'
import { readRecord, saveRecord, searchMemory } from './decision-memory.js'

const fixture = JSON.parse(readFileSync(new URL('../docs/fixtures/precedent-agent-synthetic.json', import.meta.url))).cases[0]
const [a] = fixture.candidates
const request = structuredClone(a.request)
const asOf = request.start
const minutes = (iso) => Math.round((Date.parse(iso) - Date.parse(asOf)) / 6e4)
const situation = { horizonHours: 72, traffic: { vessels: 4, arriving24h: 4, waiting: 0, occupied: 0, maxBerthDemand: 4 }, tanks: [], weather: null,
  operations: { equipmentCount: 0, equipmentMinutes: 0, equipment: [], fixedCount: 0, fixed: [], dispatch: [] } }
const decision = (overrides = {}) => ({
  id: 'a'.repeat(32), scope: 'scope-1', scenarioId: 'smoke', asOf, planNo: 1, at: '2026-11-23 08:00', who: '스케줄러 A',
  selectedSlot: 'A', planningDays: 3, situation, recheck: '',
  reason: `${request.vessels[0].call_sign}와 ${keyOf(request.vessels[1])}의 접안 순서를 비교했습니다.`,
  candidates: [{ slot: 'A', displayPreset: 'base', appliedPreset: 'base', riskState: 'done', risks: a.risks.risks,
    placements: a.response.plan.vessels.map(v => ({ vid: v.vessel_id, bid: v.berth, eta: minutes(v.eta), etb: minutes(v.etb), etu: minutes(v.etu), dem: { excessMin: v.demurrage_minutes } })) }],
  ...overrides,
})

test('plan-actual deviations match voyages, measure shifts and keep unmatched voyages as missing', () => {
  const vessels = structuredClone(request.vessels)
  vessels[0].actual_berth = 'BUOY2'
  vessels[0].berthed = new Date(Date.parse(vessels[0].berthed) + 3 * 36e5).toISOString()
  delete vessels[1].berthed
  const plan = decision().candidates[0].placements
  const result = comparePlanToActual(decision(), vessels)
  const row = result.rows.find(r => r.vid === keyOf(vessels[0]))
  const planned = plan.find(p => p.vid === row.vid)
  assert.equal(row.status, 'matched')
  assert.equal(row.berthChanged, row.plan.berth !== 'BUOY2')
  assert.equal(row.etbDiffMin, minutes(vessels[0].berthed) - planned.etb)
  assert.equal(result.rows.find(r => r.vid === keyOf(vessels[1])).status, 'missing')
  assert.equal(result.summary.matched, plan.length - 1)
  assert.equal(result.observableBy, result.rows.filter(r => r.actual).map(r => r.actual.etu).sort().at(-1))
})

test('a late berthing splits exactly into arrival delay (NOR vs planned ETA) and extra waiting after arrival', () => {
  const vessels = structuredClone(request.vessels)
  const plan = Object.fromEntries(decision().candidates[0].placements.map(p => [p.vid, p]))
  const at = (v, field, min) => { v[field] = new Date(Date.parse(asOf) + min * 6e4).toISOString() }
  const [late, waited, ...onTime] = vessels
  // late: NOR 3시간 늦고 도착 뒤 대기는 계획과 같음 / waited: 제때 왔지만 선석이 3시간 늦게 남 / 나머지는 계획대로
  for (const [v, arrival, wait] of [[late, 180, 0], [waited, 0, 180], ...onTime.map(v => [v, 0, 0])]) {
    const p = plan[keyOf(v)]
    at(v, 'nor_tender', p.eta + arrival)
    at(v, 'berthed', p.etb + arrival + wait)
    at(v, 'unberthed', p.etu + arrival + wait)
  }
  const result = comparePlanToActual(decision(), vessels)
  const row = (v) => result.rows.find(r => r.vid === keyOf(v))
  assert.deepEqual([row(late).arrivalDiffMin, row(late).waitDiffMin, row(late).etbDiffMin], [180, 0, 180])
  assert.deepEqual([row(waited).arrivalDiffMin, row(waited).waitDiffMin, row(waited).etbDiffMin], [0, 180, 180])
  assert.equal(result.summary.lateByArrival, 1)
  assert.equal(result.summary.lateByWaiting, 1)
})

test('the 90th percentile uses the nearest rank instead of always taking the maximum', () => {
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9), 9)
  assert.equal(percentile([5], 0.9), 5)
  assert.equal(percentile([], 0.9), null)
})

test('feedback masks vessel identifiers, keeps deviations when the model fails and only trusts cited tool ids', async () => {
  const rows = comparePlanToActual(decision(), request.vessels).rows
  const byId = new Map(request.vessels.map(v => [keyOf(v), v]))
  assert.equal(maskText(decision().reason, rows, byId, {}).includes(request.vessels[0].call_sign), false)
  let sent
  const feedback = await buildFeedback({ record: decision(), request, available: true, agent: async ({ tools }) => {
    sent = []
    for (const tool of Object.values(tools)) sent.push(await tool.run({}))
    return { model: 'test', ms: 1, calls: Object.keys(tools), output: { summary: '요약', lessons: [],
      findings: [{ text: 'V1 접안이 늦었습니다.', kind: 'fact', sources: ['vessel:V1'] }, { text: '근거 없음', kind: 'estimate', sources: ['invented'] }] } }
  } })
  assert.deepEqual(request.vessels.filter(v => JSON.stringify(sent).includes(v.call_sign)), [])
  assert.deepEqual(feedback.analysis.findings.map(f => f.verified), [true, false])
  const failed = await buildFeedback({ record: decision(), request, available: true, agent: async () => { throw Error('timeout') } })
  assert.equal(failed.analysis.status, 'error')
  assert.equal(failed.deviations.summary.matched, rows.length)
})

test('agents only see reviewed feedback whose decision and actuals were known before the current time', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dmin-memory-'))
  try {
    const feedback = (status, observableBy) => ({ deviations: { observableBy, summary: { matched: 4, planned: 4, berthChanged: 1, etbMeanAbsMin: 90, etbLate: 1, stayLonger: 0 } },
      masked: { reason: 'V1 우선', recheck: '' }, review: status && { status },
      analysis: { lessons: [{ text: '검증된 교훈', verified: true }, { text: '근거 없는 교훈', verified: false }] } })
    const save = async (id, asOfDate, fb) => {
      await saveRecord(dir, decision({ id: id.repeat(32), asOf: asOfDate }))
      const record = await readRecord(dir, id.repeat(32))
      record.feedback = fb
      await saveRecord(dir, record).catch(() => {})
      const { writeFile } = await import('node:fs/promises')
      await writeFile(join(dir, `${id.repeat(32)}.json`), JSON.stringify(record))
    }
    await save('b', '2026-10-01T00:00:00Z', feedback('reviewed', '2026-10-04T00:00:00Z'))
    await save('c', '2026-10-02T00:00:00Z', feedback(null, '2026-10-05T00:00:00Z'))
    await save('d', '2026-11-20T00:00:00Z', feedback('reviewed', '2026-11-24T00:00:00Z'))
    await save('e', '2026-12-01T00:00:00Z', feedback('reviewed', '2026-12-02T00:00:00Z'))
    const found = await searchMemory(dir, { situation, asOf })
    assert.deepEqual(found.records.map(r => r.id), [`memory:${'b'.repeat(32)}`])
    assert.deepEqual(found.records[0].lessons, ['검증된 교훈'])
    await assert.rejects(saveRecord(dir, decision({ id: 'b'.repeat(32), scope: 'other' })), /후보 버전/)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
