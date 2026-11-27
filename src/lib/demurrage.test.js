import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { applyEdits, detectDoc, extractReview, itemsOf, lineId, parseTime, reasonText, scenarioKey, timeText, usd } from './demurrage.js'

const dir = new URL('../mock/demurrage/', import.meta.url)
const load = (id) => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'))
const ALL = [...readdirSync(dir).filter((f) => f.endsWith('.json')), ...readdirSync(new URL('pool/', dir)).map((f) => `pool/${f}`)].map((f) => f.replace('.json', ''))

test('금액 · 시각 표시', () => {
  assert.equal(usd(1234567), 'USD 12,345.67')
  assert.equal(usd(-5), '-USD 0.05')
  assert.equal(usd(null), '—')
  assert.equal(timeText('2025-10-11T06:00:00+09:00', 'Asia/Singapore'), '2025-10-11 05:00')
  assert.equal(parseTime('2025-10-11 05:00', 'Asia/Singapore'), '2025-10-11T06:00:00+09:00')
  assert.equal(parseTime('2025-11-03 06:00', 'America/Chicago'), '2025-11-03T21:00:00+09:00')
  assert.equal(parseTime('2025-13-01 00:00', 'Asia/Seoul'), null)
})

test('목업 = D-MIN-claim 실제 출력: 상태별 사례 · 합성 표시 · 로컬 경로 없음', () => {
  assert.deepEqual(['SYN-CLAIM-603', 'SYN-CLAIM-610', 'SYN-CLAIM-614', 'SYN-CLAIM-802', 'SYN-CLAIM-9605'].map((id) => load(id).reconcile.status),
    ['CLEAN', 'DISPUTED', 'NEEDS_REVIEW', 'ERROR', 'ERROR'])
  assert.ok(load('SYN-CLAIM-9605').extract.deduction_form)
  for (const id of ALL) {
    const r = load(id)
    assert.ok(r.synthetic && r.vessel.startsWith('SYN '), id)
    assert.ok(!JSON.stringify(r).includes('/Users/'), id)
    // 대조 불가 결과에는 금액 칸이 없다(실제 꼴)
    if (r.reconcile.status === 'ERROR') assert.equal(r.reconcile.claimed, undefined)
  }
})

test('볼 것: 화면이 다시 만든 목록이 서버 review.items() 실제 출력과 같다', () => {
  for (const id of ALL) {
    const r = load(id)
    const ex = applyEdits(r.extract, []).extract
    assert.deepEqual(itemsOf({ ...r, extract: ex }), r.items_real, id)
  }
})

test('고치기: 원래 추출은 그대로, 적용 · 거절은 기록, 확인하면 볼 것에서 빠진다', () => {
  const r = load('SYN-CLAIM-614')
  const orig = structuredClone(r.extract)
  const { extract, log } = applyEdits(r.extract, r.seed_edits)
  assert.deepEqual(r.extract, orig)
  assert.deepEqual(log.map((l) => l.error), [null, 'stale', 'bad ratio'])
  const run = { ...r, extract, pipeline: { ...r.pipeline, extract_review: extractReview(extract, false) } }
  assert.ok(!itemsOf(run).some((i) => i.kind === 'extract'))
  // 줄 이름은 서버와 같게 e<줄 번호>
  assert.equal(lineId(r.extract.claim_lines[0]), `e${r.extract.claim_lines[0].line_no}`)
  const bad = applyEdits(r.extract, [{ op: 'set_item', id: 'd1', field: 'hours', to: 1 }, { op: 'nope' }, { op: 'set_line', id: 'x', field: 'hours', to: 1 }, { op: 'add_line', to: { id: 'e1', start: '2025-10-20 00:00', end: '2025-10-20 01:00' } }]).log
  assert.deepEqual(bad.map((l) => l.error), ['not a deduction form', 'unknown op', 'unknown id', 'duplicate id'])
})

test('공제형: 기간 줄은 거절, 공제 줄을 고치면 순시간이 바뀐다', () => {
  const r = load('SYN-CLAIM-9605')
  const d = r.extract.deduction_form
  const it = d.items.find((x) => x.percent === 100)
  const { extract, log } = applyEdits(r.extract, [
    { op: 'set_line', id: 'e1', field: 'hours', to: 1 },
    { op: 'set_item', id: it.id, field: 'percent', from: 100, to: 50 },
    { op: 'set_item', id: it.id, field: 'percent', to: 30 },
  ])
  assert.deepEqual(log.map((l) => l.error), ['derived lines — edit deductions', null, 'bad percent'])
  assert.equal(extract.deduction_form.net_hours, Math.round((d.net_hours + it.hours / 2) * 100) / 100)
  // 공제 줄을 고쳐 다시 만든 기간 줄이 서버가 만든 기간 줄과 같은 규칙인지: 설명만 고치면 조각 · 비율 · 산입 시간이 그대로
  const same = applyEdits(r.extract, [{ op: 'set_item', id: it.id, field: 'description', to: it.description }]).extract
  const pick = (ls) => ls.map((l) => [l.source_id, l.start, l.end, l.hours, l.counted_ratio, l.hours_counted])
  assert.deepEqual(pick(same.claim_lines), pick(r.extract.claim_lines))
  assert.equal(same.deduction_form.net_hours, d.net_hours)
})

test('시나리오: 모든 조합을 실제 scenario()로 미리 계산해 두었다', () => {
  for (const id of ['SYN-CLAIM-610', 'SYN-CLAIM-614', 'pool/SYN-CLAIM-820']) {
    const r = load(id)
    const base = r.scenarios[scenarioKey({ concede: [], claim_nego: [] })]
    assert.equal(base.amount_cents, r.reconcile.recalculated.amount_cents, id)
    assert.equal(Object.keys(r.scenarios).length, 2 ** base.per_item.length, id)
    for (const s of Object.values(r.scenarios)) assert.ok(s.amount_cents <= s.claimed_cents, id)
  }
  assert.equal(load('SYN-CLAIM-802').scenarios['|'].amount_cents, null)
  assert.equal(scenarioKey({ concede: ['B', 'A'], claim_nego: ['#6', '#0'] }), 'A,B|#0,#6')
})

test('받은 서류 · 사유 문구', () => {
  assert.deepEqual(['SYN-SOF-802.pdf', 'SYN_HERON_NOR.pdf', 'Fwd_ laytime statement.eml', 'Demurrage claim - SYN TRITON', 'north sea.pdf'].map(detectDoc), ['sof', 'nor', 'invoice', 'invoice', null])
  const before = load('SYN-CLAIM-802')
  assert.deepEqual(before.pipeline.blockers, ['SOF not found'])
  assert.ok(!before.documents.some((d) => d.kind === 'sof'))
  const after = load('pool/SYN-CLAIM-802-sof')
  assert.equal(after.claim_id, before.claim_id)
  assert.equal(after.pipeline.blockers.length, 0)
  assert.equal(reasonText('SOF not found'), 'SOF가 없어 대조할 수 없음')
  assert.equal(reasonText('missing amount_cents'), '칸 없음: amount_cents')
  assert.equal(reasonText('처음 보는 사유'), '처음 보는 사유')
})
