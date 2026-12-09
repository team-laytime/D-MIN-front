import test from "node:test";
import assert from "node:assert/strict";
import { defaultReplyMail } from "../../utils/demurrage.js";

test('회신 기록의 근거 메일 기본값: 서버가 이 청구의 회신으로 붙인 메일 중 아직 안 쓴 가장 최근 것', () => {
  const alerts = [
    { action: { tab: 'claims', ownerMailId: 57 } },                                   // 처음 받은 청구 메일(회신 아님)
    { action: { tab: 'claim', claimId: 'CLM-2026-0006', ownerMailId: 59 } },
    { action: { tab: 'claim', claimId: 'CLM-2026-0006', ownerMailId: 61 } },
    { action: { tab: 'claim', claimId: 'CLM-2026-0001', ownerMailId: 62 } }            // 다른 청구의 회신
  ];
  assert.equal(defaultReplyMail(alerts, 'CLM-2026-0006', []), '61');
  // 61은 이미 회신 기록에 붙였으면 다음 것
  assert.equal(defaultReplyMail(alerts, 'CLM-2026-0006', [{ action: 'counter', owner_mail: { id: 61 } }]), '59');
  assert.equal(defaultReplyMail(alerts, 'CLM-2026-0009', []), '');
});
