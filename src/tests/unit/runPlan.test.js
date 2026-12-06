// 12-04 계산은 후보 비교에 들어갈 때만: 기준 시각을 열 때 최근 실행 → 할 일(보이기 · 따라가기 · 계산 전). 접수는 하지 않는다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { isQueued, openPlan } from '../../utils/runPlan.js'

test('최근 실행이 끝났으면 보이고, 기다리거나 돌면 따라가고, 없거나 실패 · 취소면 계산 전', () => {
  assert.equal(openPlan(null), 'idle')
  assert.equal(openPlan(undefined), 'idle')
  assert.equal(openPlan({ status: 'SUCCEEDED' }), 'show')
  assert.equal(openPlan({ status: 'PARTIAL' }), 'show')
  assert.equal(openPlan({ status: 'QUEUED' }), 'follow')
  assert.equal(openPlan({ status: 'RUNNING' }), 'follow')
  assert.equal(openPlan({ status: 'FAILED' }), 'idle')
  assert.equal(openPlan({ status: 'CANCELLED' }), 'idle')
})

test('대기 중은 QUEUED만', () => {
  assert.equal(isQueued({ status: 'QUEUED' }), true)
  assert.equal(isQueued({ status: 'RUNNING' }), false)
  assert.equal(isQueued({ status: 'SUCCEEDED' }), false)
  assert.equal(isQueued(null), false)
})
