import assert from "node:assert/strict";
import { test } from "node:test";
import { checksForConstraint, searchPrecedents } from "../../utils/precedent.js";
const scen = {
  request: {
    start: '2025-12-07T00:00:00Z',
    vessels: [],
    params: {
      solver: {
        time_limit_s: 15
      }
    }
  },
  window: {
    start: 0,
    end: 4320
  },
  vessels: [],
  blocks: [],
  fixes: [],
  params: {}
};
test('checks for a current tank constraint are available on an empty search result', () => {
  const constraint = {
    kind: 'tank',
    tank: '석유제품 반출',
    direction: 'upper',
    limitPct: 80,
    marginPct: 5.5,
    timing: 'extension'
  };
  const result = searchPrecedents({
    formatVersion: 1,
    cases: []
  }, {
    asOf: scen.request.start,
    mode: 'simulation',
    intent: 'selection',
    constraint
  });
  assert.equal(result.status, 'no_match');
  assert.match(checksForConstraint(constraint).join(' '), /승인 운영 한계.*최신 입출고 및 재고/);
  assert.deepEqual(checksForConstraint({
    kind: 'constructor'
  }), []);
});
