// 계약 · SOF 연결 창의 추천 근거: 청구서와 맞춰 본 칸으로 하나만 추천하고, 한 줄 · 펼친 근거를 만든다
import test from 'node:test'
import assert from 'node:assert/strict'
import { dealChecks, bestDeal, dealLine, bestSof, sofLine } from '../../utils/views/ClaimReview.js'

const inv = { laytimeStart: '2025-03-05T04:48:00+09:00', rateCents: 7000000 }
const a = { dealId: 1, startInLaycan: true, rateCents: 7000000, termsState: 'ok', reviewLeft: 0, cpForm: 'ASBATANKVOY 2025', owner: 'SYN' }
const b = { dealId: 2, startInLaycan: true, rateCents: 6500000, termsState: 'ok', reviewLeft: 0 }
const c = { dealId: 3, startInLaycan: false, rateCents: 7000000, termsState: 'review', reviewLeft: 3 }

test('계약: 맞는 칸이 가장 많고 어긋남이 없는 하나를 추천', () => {
  assert.equal(bestDeal([a, b, c], inv), 1)
  assert.equal(bestDeal([b, c], inv), null) // 둘 다 한 칸씩 어긋남
  assert.equal(bestDeal([a, { ...a, dealId: 9 }], inv), null) // 같은 점수 → 고르지 않음
  assert.equal(dealLine(dealChecks(a, inv), true), '추천 — 기간 · 체선료율이 청구서와 맞음')
  assert.equal(dealLine(dealChecks(b, inv), false), '기간이 청구서와 맞음, 체선료율 다름')
  assert.equal(dealLine(dealChecks(c, inv), false), '체선료율이 청구서와 맞음, 기간 밖, 계약 담당이 아직 3개 항목 검토 중')
  assert.deepEqual(dealChecks(b, inv)[1], ['체선료율', false, '청구서 USD 70,000.00 /일 · 계약 USD 65,000.00 /일'])
  assert.equal(dealLine(dealChecks({ dealId: 4 }, {}), false), '청구서와 맞춰 볼 값이 없음')
})

test('SOF: 가장 최근에 받은 것을 추천, 하나면 그렇다고', () => {
  const s = [{ documentId: 5, receivedAt: '2026-12-07T10:00:00+09:00' }, { documentId: 6, receivedAt: '2026-12-08T09:00:00+09:00' }]
  assert.equal(bestSof(s), 6)
  assert.equal(sofLine(s, true), '추천 — 가장 최근에 받은 SOF')
  assert.equal(sofLine([s[0]], true), '이 청구의 SOF는 이것 하나')
})
