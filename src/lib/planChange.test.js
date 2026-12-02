import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planChange } from './planChange.js'

const p = (vid, bid, etb, dem = 0) => ({ vid, bid, etb, etu: etb + 300, dem })
const prev = [p('a', '6', 60), p('b', '6', 400), p('c', '1-1', 3000, 500), p('d', '7', 2000)]

test('a small same-berth delay needs no resend while pier moves, order swaps and big shifts weigh more', () => {
  assert.equal(planChange(prev, prev).level, 'none')
  assert.deepEqual(planChange(prev, prev).resend, [])

  const small = planChange(prev, [p('a', '6', 90), ...prev.slice(1)])
  assert.equal(small.changedVessels, 0)

  const late = planChange(prev, [...prev.slice(0, 3), p('d', '7', 2090)])
  assert.deepEqual(late.changes.map((c) => [c.vid, c.kinds, c.weight]), [['d', ['shift1h'], 1]])
  assert.equal(late.level, 'low')

  const moved = planChange(prev, [p('a', '6', 60), p('b', '6', 400), p('c', '2-1', 3000, 500), p('d', '7', 2000)])
  assert.deepEqual(moved.changes.map((c) => [c.vid, c.kinds, c.weight]), [['c', ['pier'], 4]])
  assert.deepEqual(moved.resend.map((r) => r.key).sort(), ['P1', 'P2'])
  assert.equal(moved.level, 'high')

  // 6번 선석에서 a와 b의 순서가 바뀌고 둘 다 24시간 안이라 가중치가 두 배
  const swapped = planChange(prev, [p('a', '6', 700), p('b', '6', 60), ...prev.slice(2)], { tankOf: (vid) => (vid === 'a' ? '원유' : null) })
  const a = swapped.changes.find((c) => c.vid === 'a')
  assert.deepEqual([a.kinds, a.weight, a.inWindow], [['order', 'shift2h'], 6, true])
  assert.ok(swapped.resend.some((r) => r.key === 'PORT'))
  assert.ok(swapped.resend.some((r) => r.key === 'T:원유'))
})

test('added or removed vessels and demurrage changes are reported for re-notification', () => {
  const result = planChange(prev, [...prev.slice(0, 2), p('c', '1-1', 3000, 900), p('e', '8', 5000)])
  assert.deepEqual(result.changes.map((c) => [c.vid, c.kinds[0]]).sort(), [['d', 'removed'], ['e', 'added']])
  assert.equal(result.demurrageDiffCents, 400)
  assert.ok(result.resend.some((r) => r.key === 'PAY'))
})
