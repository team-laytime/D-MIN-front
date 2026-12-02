import assert from 'node:assert/strict'
import { test } from 'node:test'
// 12-02 브라우저에서 엔진을 부르던 후보 계산(initialResults · rankSims) 시험 2개는 그 코드와 함께 지웠다.
//   후보 미산출 · 서비스 실패는 서버 실행 상태(PARTIAL · FAILED)와 후보 availability로 화면에 온다(lib/serverPlan.js loadRunResult).
import { checksForConstraint, searchPrecedents } from './precedent.js'

const scen = {
  request: { start: '2025-12-07T00:00:00Z', vessels: [], params: { solver: { time_limit_s: 15 } } },
  window: { start: 0, end: 4320 },
  vessels: [], blocks: [], fixes: [], params: {},
}

test('checks for a current tank constraint are available on an empty search result', () => {
  const constraint = { kind: 'tank', tank: '석유제품 반출', direction: 'upper', limitPct: 80, marginPct: 5.5, timing: 'extension' }
  const result = searchPrecedents({ formatVersion: 1, cases: [] }, {
    asOf: scen.request.start, mode: 'simulation', intent: 'selection', constraint,
  })
  assert.equal(result.status, 'no_match')
  assert.match(checksForConstraint(constraint).join(' '), /승인 운영 한계.*최신 입출고 및 재고/)
  assert.deepEqual(checksForConstraint({ kind: 'constructor' }), [])
})
