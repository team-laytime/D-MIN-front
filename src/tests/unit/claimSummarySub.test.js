import test from "node:test";
import assert from "node:assert/strict";
import { offerSubText } from "../../utils/demurrage.js";

test('「제시 금액」 카드 설명: 뜻은 그대로, 짧게', () => {
  const scen = { choices: { concede: [], claim_nego: ['#1'] }, exposure_cents: 0 };
  assert.equal(offerSubText(scen, null), '「제시 금액 정하기」 수용 0 · 감액 1');
  assert.equal(offerSubText({ choices: { concede: ['a'], claim_nego: [], our_sof: true }, exposure_cents: 150000 }, '보낸 제시 USD 1.00'),
    '보낸 제시 USD 1.00 · 「제시 금액 정하기」 수용 1 · 감액 0 · 우리 SOF로 계산 · 청구서보다 많은 USD 1,500 뺌');
  assert.equal(offerSubText(null, null), '「제시 금액 정하기」 수용 0 · 감액 0');
});
