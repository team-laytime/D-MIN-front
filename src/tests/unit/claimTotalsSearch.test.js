// 청구서 합계 칸 「원문」: 엔진이 합계 위치를 아직 주지 않아 값을 원문 글자로 찾는다(자동으로 찾은 위치)
import test from 'node:test'
import assert from 'node:assert/strict'
import { lineWith, totalSearch } from '../../utils/views/ClaimReview.js'

test('합계 값 → 원문에서 찾을 글자들', () => {
  assert.deepEqual(totalSearch('amount_cents', 14690278), ['146,902.78', '146902.78'])
  assert.deepEqual(totalSearch('rate_per_day_cents', 7000000), ['70,000.00', '70000.00'])
  assert.deepEqual(totalSearch('laytime_start', '2025-03-05T04:48:00+09:00'),
    ['2025-03-05 0448', '2025-03-05 04:48', '05.03.2025 0448', '05.03.2025 04:48', '05/03/2025 0448', '05/03/2025 04:48'])
  // 항구 현지 시각으로: 싱가포르는 KST보다 1시간 늦다
  assert.equal(totalSearch('laytime_end', '2025-03-05T00:30:00+09:00', 'Asia/Singapore')[0], '2025-03-04 2330')
  assert.deepEqual(totalSearch('laytime_end', '2025-03-05 0448'), ['2025-03-05 0448']) // 사람이 넣은 글자는 그대로
  assert.deepEqual(totalSearch('over_h', 50.3667), ['2d 02h 22m', '50.3667', '50.37'])
  assert.deepEqual(totalSearch('allowance_h', 24), ['1d 00h 00m', '24', '24.00'])
  assert.deepEqual(totalSearch('used_h', null), [])
})

test('원문에서 값이 든 줄: 다른 숫자에 붙은 것은 빼고, 못 찾으면 null', () => {
  const text = 'Laytime commenced 05.03.2025 0448\nAllowed: 24 running hours\nDemurrage: 2d 02h 22m @ USD 70,000.00 = USD 146,902.78\n'
  assert.equal(lineWith(text, totalSearch('amount_cents', 14690278)), 'Demurrage: 2d 02h 22m @ USD 70,000.00 = USD 146,902.78')
  assert.equal(lineWith(text, totalSearch('laytime_start', '2025-03-05T04:48:00+09:00')), 'Laytime commenced 05.03.2025 0448')
  assert.equal(lineWith(text, totalSearch('allowance_h', 24)), 'Allowed: 24 running hours')
  assert.equal(lineWith('Year 2024 total 1,024.50', ['24', '24.00']), null)
  assert.equal(lineWith(text, totalSearch('used_h', 50.3667 + 1)), null)
  assert.equal(lineWith(text, [undefined, '70,000.00']), 'Demurrage: 2d 02h 22m @ USD 70,000.00 = USD 146,902.78')
})
