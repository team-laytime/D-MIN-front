import test from 'node:test'
import assert from 'node:assert/strict'
import { cutOf } from '../../utils/views/ClaimDashboard.js'

test('과다 청구 중 줄인 몫: 합의액이 우리 계산보다 낮으면 막대는 100%, 넘친 금액은 따로', () => {
  // 청구 160,000 · 우리 계산 141,798.61 · 합의 140,000 → 과다 18,201.39 중 다 줄이고 1,798.61 더
  assert.deepEqual(cutOf({ claimed_cents: 16000000, recalculated_cents: 14179861, saved_cents: 2000000 }),
    { found: 1820139, kept: 1820139, beyond: 179861 })
  assert.deepEqual(cutOf({ claimed_cents: 16000000, recalculated_cents: 14179861, saved_cents: 1000000 }),
    { found: 1820139, kept: 1000000, beyond: 0 })
  assert.deepEqual(cutOf({ claimed_cents: 16000000, recalculated_cents: null, saved_cents: 1000000 }),
    { found: 0, kept: 0, beyond: 0 })
})
