import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyEdits, detectDoc, itemsOf, negoKey, parseTime, scenarioOf, timeText, usd } from './demurrage.js'

const load = (id) => JSON.parse(readFileSync(new URL(`../mock/demurrage/${id}.json`, import.meta.url), 'utf8'))
const cents = (h, rate) => Math.round(h / 24 * rate)

test('금액 · 시각 표시', () => {
  assert.equal(usd(1234567), 'USD 12,345.67')
  assert.equal(usd(-5), '-USD 0.05')
  assert.equal(usd(null), '—')
  assert.equal(timeText('2025-10-11T06:00:00+09:00', 'Asia/Singapore'), '2025-10-11 05:00')
  // 항구 현지 시각 입력 → KST ISO
  assert.equal(parseTime('2025-10-11 05:00', 'Asia/Singapore'), '2025-10-11T06:00:00+09:00')
  assert.equal(parseTime('2025-11-03 06:00', 'America/Chicago'), '2025-11-03T21:00:00+09:00')
  assert.equal(parseTime('2025-13-01 00:00', 'Asia/Seoul'), null)
})

test('목업 5건: 차이 = 청구 − 재계산, 상태별 한 건씩', () => {
  const runs = ['2501', '2502', '2503', '2504', '2505'].map((n) => load(`SYN-DC-${n}`))
  assert.deepEqual(runs.map((r) => r.reconcile.status), ['CLEAN', 'DISPUTED', 'NEEDS_REVIEW', 'DISPUTED', 'ERROR'])
  for (const r of runs.filter((x) => x.reconcile.status !== 'ERROR')) assert.equal(r.reconcile.total_diff_cents, r.reconcile.claimed.amount_cents - r.reconcile.recalculated.amount_cents)
  assert.ok(runs[3].extract.deduction_form)
  assert.ok(runs.every((r) => r.synthetic && r.vessel.includes('SYN')))
})

test('고치기: 원래 추출은 그대로, 적용 · 거절은 기록', () => {
  const r = load('SYN-DC-2503')
  const orig = structuredClone(r.extract)
  const { extract, log } = applyEdits(r.extract, r.seed_edits)
  assert.deepEqual(r.extract, orig)
  assert.deepEqual(log.map((l) => l.error), [null, 'stale', 'bad ratio'])
  assert.deepEqual(extract.claim_lines[0].review, [])
  // 3번 줄 시간을 시각 차(36h)로 고치면 산식 확인이 풀린다
  const fixed = applyEdits(r.extract, [{ op: 'set_line', id: 'e3', field: 'hours', from: 34, to: 36 }]).extract
  assert.equal(fixed.claim_lines[2].arith_mismatch, false)
  assert.deepEqual(fixed.claim_lines[2].review, [])
  assert.equal(fixed.checks.totals_ok, false)
  const bad = applyEdits(r.extract, [{ op: 'set_item', id: 'd1', field: 'hours', to: 1 }, { op: 'nope' }, { op: 'set_line', id: 'x', field: 'hours', to: 1 }, { op: 'add_line', to: { id: 'e1', start: '2025-10-20 00:00', end: '2025-10-20 01:00' } }]).log
  assert.deepEqual(bad.map((l) => l.error), ['not a deduction form', 'unknown op', 'unknown id', 'duplicate id'])
})

test('공제형: 기간 줄은 거절, 공제 줄을 고치면 순시간이 바뀐다', () => {
  const r = load('SYN-DC-2504')
  const { extract, log } = applyEdits(r.extract, [
    { op: 'set_line', id: 'g1', field: 'hours', to: 1 },
    { op: 'set_item', id: 'd2', field: 'percent', from: 50, to: 100 },
    { op: 'set_item', id: 'd1', field: 'percent', to: 30 },
    { op: 'confirm', id: 'd2' },
  ])
  assert.deepEqual(log.map((l) => l.error), ['derived lines — edit deductions', null, 'bad percent', null])
  assert.equal(extract.deduction_form.net_hours, 66 - 4 - 6 + 1)
  assert.equal(extract.claim_lines.find((l) => l.source_id === 'd2').hours_counted, -6)
  assert.equal(itemsOf({ ...r, extract }).filter((i) => i.kind === 'extract').length, 0)
})

test('볼 것은 대조 막힘 → 추출 → 설명 안 됨 → 쟁점(영향 큰 순)', () => {
  assert.deepEqual(itemsOf(load('SYN-DC-2505')).map((i) => [i.kind, i.reason]), [['blocker', 'sof_missing']])
  const kinds = itemsOf(load('SYN-DC-2503')).map((i) => i.kind)
  assert.deepEqual([...new Set(kinds)], ['extract', 'unexplained', 'finding'])
  assert.deepEqual(itemsOf(load('SYN-DC-2502')).map((i) => i.reason), ['START_BEFORE_NOR', 'SHIFT_COUNTED'])
})

test('시나리오: 기본은 모두 다툼 · 감액 주장 안 함, ERROR는 금액 없음', () => {
  const r = load('SYN-DC-2502')
  const base = scenarioOf(r)
  assert.equal(base.amount_cents, r.reconcile.recalculated.amount_cents)
  const rate = r.reconcile.recalculated.rate_per_day_cents
  assert.equal(base.exposure_cents, cents(3, rate))
  const n = r.reconcile.nego_points
  const s = scenarioOf(r, { concede: ['SHIFT_COUNTED'], claim_nego: [negoKey(n[1])] })
  assert.equal(s.amount_cents, base.amount_cents + cents(3, rate) - n[1].reduce_cents)
  const r3 = load('SYN-DC-2503')
  assert.equal(scenarioOf(r3).undisputed_cents, r3.reconcile.recalculated.amount_cents - cents(1, r3.reconcile.recalculated.rate_per_day_cents))
  const e = scenarioOf(load('SYN-DC-2505'))
  assert.equal(e.amount_cents, null)
  assert.equal(e.notes.length, 1)
})

test('받은 서류: 이름으로 종류 판정, SOF가 없는 2505는 받은 뒤 결과가 따로 있다', () => {
  assert.deepEqual(['SYN_RIGEL_SOF.pdf', 'SYN_RIGEL_NOR.pdf', 'Fwd_ laytime statement.eml', 'Demurrage claim - SYN BELLATRIX', 'north sea.pdf'].map(detectDoc), ['sof', 'nor', 'laytime', 'invoice', null])
  const before = load('SYN-DC-2505')
  assert.deepEqual(before.pipeline.blockers, ['sof_missing'])
  assert.ok(!before.documents.some((d) => d.kind === 'sof'))
  const after = load('pool/SYN-DC-2505-sof')
  assert.equal(after.claim_id, before.claim_id)
  assert.equal(after.pipeline.blockers.length, 0)
  assert.equal(after.reconcile.total_diff_cents, after.reconcile.findings.reduce((n, f) => n + f.amount_impact_cents, 0))
})

test('청구 목업은 계약 화면 목업의 C/P와 선박 · 체선료율 · 허용 시간이 같다', () => {
  for (const n of ['2501', '2502', '2503', '2504', '2505']) {
    const r = load(`SYN-DC-${n}`)
    const cp = JSON.parse(readFileSync(new URL(`../mock/contract/${r.cp_ref}.json`, import.meta.url), 'utf8')).cp
    assert.equal(cp.vessel_name.value, r.vessel)
    assert.equal(cp.laytime_total_h.value, r.extract.claim_totals.allowance_h)
    if (cp.demurrage_rate_per_day.value != null) assert.equal(cp.demurrage_rate_per_day.value * 100, r.extract.claim_totals.rate_per_day_cents)
  }
})
