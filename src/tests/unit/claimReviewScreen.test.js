import test from "node:test";
import assert from "node:assert/strict";
import { sentOfferNote, logRows } from "../../utils/demurrage.js";

// 「제시 금액」 카드(지금 고른 조합으로 계산)와 실제로 보낸 마지막 제시가 다르면 카드에 함께 적는다.
test('sent offer note only when it differs from the computed offer', () => {
  assert.equal(sentOfferNote(14_179_861, null), null);
  assert.equal(sentOfferNote(14_179_861, 14_179_861), null);
  assert.equal(sentOfferNote(14_179_861, 13_790_972), '보낸 제시 USD 137,909.72');
});

// 처리 기록 표는 최근 줄만 먼저 보이고, 나머지는 「모두 보기」로.
test('log rows keep the newest rows until opened', () => {
  const rows = Array.from({ length: 12 }, (_, i) => i);
  assert.deepEqual(logRows(rows, false, 8), { shown: rows.slice(0, 8), hidden: 4 });
  assert.deepEqual(logRows(rows, true, 8), { shown: rows, hidden: 0 });
  assert.deepEqual(logRows(rows.slice(0, 9), false, 8), { shown: rows.slice(0, 9), hidden: 0 });
});

// 협상 준비의 제시안 · 「이 안으로 의견 메일 쓰기」는 의견을 보낼 수 있는 단계에서만(합의 · 지급 뒤에는 지난 기록).
test('prep options only where an offer can be sent', async () => {
  const { canPickOption } = await import("../../utils/demurrage.js");
  assert.equal(canPickOption('negotiating'), true);
  assert.equal(canPickOption('reviewing'), true);
  assert.equal(canPickOption('agreed'), false);
  assert.equal(canPickOption('paid'), false);
});
