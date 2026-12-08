import assert from "node:assert/strict";
import { test } from "node:test";
import { adoptServerPlan, setRole, ws } from "../../stores/workspace.js";

test('로그아웃하면 앞 계정이 만든 확정 기록 사본을 비운다', () => {
  setRole('scheduler');
  adoptServerPlan({ no: 1, serverDecisionId: 3, placements: [{ etb: 0 }] });
  setRole(null);
  assert.deepEqual(ws.plans, []);
  setRole('user');
  const fresh = adoptServerPlan({ no: 1, serverDecisionId: 3, placements: [{ etb: 780 }] });
  assert.equal(ws.plans[0], fresh);
});
