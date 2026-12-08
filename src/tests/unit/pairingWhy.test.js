// 계약 · SOF 연결 창의 추천 근거: 선주 청구서 값과 후보 값을 나란히 놓고, 맞는 줄이 가장 많고 어긋남이 없는 하나만 추천한다
import test from 'node:test'
import assert from 'node:assert/strict'
import { dealChecks, bestDeal, dealLine, sofChecks, bestSof, sofLine } from '../../utils/views/ClaimReview.js'

const inv = { laytimeStart: '2025-03-05T04:48:00+09:00', laytimeEnd: '2025-03-08T19:10:00+09:00', rateCents: 7000000, allowanceH: 36, port: 'KRUSN' }
const a = { dealId: 1, startInLaycan: true, rateCents: 7000000, laytimeDischargeH: 36, termsState: 'ok', reviewLeft: 0, cpForm: 'ASBATANKVOY 2025', owner: 'SYN' }
const b = { dealId: 2, startInLaycan: true, rateCents: 6500000, laytimeDischargeH: 36, termsState: 'ok', reviewLeft: 0 }
const c = { dealId: 3, startInLaycan: false, rateCents: 7000000, laytimeDischargeH: 36, termsState: 'review', reviewLeft: 3 }

test('계약: 청구서와 나란히, 하나만 추천', () => {
  assert.equal(bestDeal([a, b, c], inv), 1)
  assert.equal(bestDeal([b, c], inv), null) // 둘 다 한 줄씩 어긋남
  assert.equal(bestDeal([a, { ...a, dealId: 9 }], inv), null) // 똑같으면 고르지 않음
  assert.equal(bestDeal([{ ...a, termsState: 'review' }, { ...a, dealId: 9 }], inv), 9) // 같으면 검토 끝난 쪽
  assert.equal(dealLine(dealChecks(a, inv), true), '추천 — 기간 · 체선료율 · 허용시간이 청구서와 맞음')
  assert.equal(dealLine(dealChecks(b, inv), false), '체선료율 다름 — 기간 · 허용시간은 맞음')
  assert.equal(dealLine(dealChecks(c, inv), false), '기간 밖 · 계약 담당이 아직 3개 항목 검토 중 — 체선료율 · 허용시간은 맞음')
  const rate = dealChecks(b, inv)[1]
  assert.deepEqual([rate.claim, rate.cand, rate.ok], ['USD 70,000.00 /일', 'USD 65,000.00 /일', false])
  assert.equal(dealLine(dealChecks({ dealId: 4 }, {}), false), '청구서와 맞춰 볼 값이 없음')
})

test('SOF: 항구 · NOR · 호스 분리를 청구서와, 같으면 최근에 받은 것', () => {
  const t = { nor_tendered: '2025-03-04T22:48:00+09:00', hose_off: '2025-03-08T19:10:00+09:00' }
  const s1 = { documentId: 5, port: 'KRUSN', times: t, receivedAt: '2026-12-07T10:00:00+09:00' }
  const s2 = { documentId: 6, port: 'KRUSN', times: { ...t, hose_off: '2025-03-08T20:10:00+09:00' }, receivedAt: '2026-12-08T09:00:00+09:00' }
  const s3 = { ...s1, documentId: 7, receivedAt: '2026-12-06T10:00:00+09:00' }
  assert.equal(bestSof([s1, s2], inv), 5) // s2는 호스 분리가 청구 끝과 다름
  assert.equal(bestSof([s1, s3], inv), 5) // 같으면 최근
  assert.equal(sofLine(sofChecks(s1, null, inv), true), '추천 — 항구 · NOR · 호스 분리가 청구서와 맞음')
  assert.equal(sofLine(sofChecks(s2, null, inv), false), '호스 분리 다름 — 항구 · NOR은 맞음')
  assert.equal(sofLine(sofChecks({ documentId: 8 }, null, inv), false), '청구서와 맞춰 볼 값이 없음')
})
