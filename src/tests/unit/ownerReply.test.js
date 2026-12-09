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

// 합의 기록: 방금 기록한 회신 메일(마지막 산 역제안에 붙인 것)도 근거가 된다 — 「붙이지 않음」이 아니라 가장 최근 메일
test('합의 기록의 근거 메일 기본값은 마지막 역제안의 메일까지 본다', () => {
  const alerts = [{ action: { tab: 'claim', claimId: 'CLM-2026-0001', ownerMailId: 78 } }];
  const events = [{ action: 'offer' }, { action: 'counter', owner_mail: { id: 78 } }];
  assert.equal(defaultReplyMail(alerts, 'CLM-2026-0001', events), '');
  assert.equal(defaultReplyMail(alerts, 'CLM-2026-0001', events, 'agree'), '78');
  // 취소한 역제안의 메일은 보지 않는다
  assert.equal(defaultReplyMail([], 'CLM-2026-0001', [...events, { action: 'void', ref: 1 }], 'agree'), '');
});

// 메일함 「청구 … 열기 — 선주 회신으로 기록」: 그 청구 화면에서 선주 회신 기록 칸을 그 메일로 바로 연다(회신을 기록할 수 있는 단계일 때만)
test('reply from inbox opens the counter form for that claim only', async () => {
  const { replyToOpen } = await import('../../utils/demurrage.js')
  assert.equal(replyToOpen({ claimId: 'CLM-8', mailId: 66 }, 'CLM-8', 'negotiating'), '66')
  assert.equal(replyToOpen({ claimId: 'CLM-8', mailId: 66 }, 'CLM-7', 'negotiating'), null)
  assert.equal(replyToOpen({ claimId: 'CLM-8', mailId: 66 }, 'CLM-8', 'paid'), null)
  assert.equal(replyToOpen(null, 'CLM-8', 'negotiating'), null)
})
