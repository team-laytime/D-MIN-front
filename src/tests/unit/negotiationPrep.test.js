import test from "node:test";
import assert from "node:assert/strict";
import { canRetryPrep, issueStatusLabel, ownerMailDone, counterFromMail, nextCounterAmount, isReplyFromOffer, negotiationReasonLabel, shouldPollPrep, vsCounterLabel } from "../../utils/demurrage.js";
import { toRun } from "../../api/serverClaim.js";

// 협상 준비를 건너뛰거나 못 만든 까닭: 서버 이유 코드를 쉬운 한국어로(코드 글자는 안 보임). 모르는 코드는 일반 문구.
test('negotiation reason label is plain Korean for every server reason', () => {
  for (const reason of ['NEGOTIATION_DISABLED', 'REAL_BLOCKED', 'NO_REPLY_MAIL', 'NO_OFFER_CHOICES', 'REPLY_NOT_LINKED', 'NO_RUN', 'NO_ISSUES', 'AGENT_UNAVAILABLE', 'AGENT_TIMEOUT', 'INVALID_ANSWER', 'ALL_DROPPED']) {
    const label = negotiationReasonLabel(reason);
    assert.ok(label && label.length > 0, reason);
    assert.ok(!label.includes(reason), reason);
    assert.ok(!/[A-Z_]{4,}/.test(label), reason);
  }
  assert.equal(negotiationReasonLabel('SOMETHING_NEW'), '협상 준비를 만들지 못했습니다');
});

// 만드는 중(PENDING)이고 4분 안일 때만 다시 묻는다.
test('poll only while pending and within four minutes', () => {
  const start = 1_000_000;
  assert.equal(shouldPollPrep({ status: 'PENDING' }, start, start + 5_000), true);
  assert.equal(shouldPollPrep({ status: 'PENDING' }, start, start + 4 * 60_000 + 1), false);
  assert.equal(shouldPollPrep({ status: 'READY' }, start, start + 5_000), false);
  assert.equal(shouldPollPrep(null, start, start + 5_000), false);
});

test('vs counter label', () => {
  assert.equal(vsCounterLabel('ABOVE'), '역제안보다 높음');
  assert.equal(vsCounterLabel('AT'), '역제안과 같음');
  assert.equal(vsCounterLabel('BELOW'), null);
});

test('run carries the negotiation prep from the envelope', () => {
  const env = { claimId: 'C1', workflow: { stage: 'negotiating', events: [] }, negotiationPrep: { status: 'PENDING' },
    run: { pipeline: { blockers: [] }, reconcile: {}, edits_log: [] } };
  assert.deepEqual(toRun(env).negotiation_prep, { status: 'PENDING' });
  assert.equal(toRun({ ...env, negotiationPrep: undefined }).negotiation_prep, null);
});

// 선주 회신 · 합의의 근거 메일은 마지막으로 의견을 보낸 주소에서 온 것만(다른 메일이 이 청구 회신으로 AI에 가지 않게). 취소한 의견은 빼고 본다.
test('reply mails only from the address of the last live offer', () => {
  const events = [
    { action: 'offer', mail: { to: 'old@owner.example' } },
    { action: 'offer', mail: { to: 'OPS@owner.example ' } },
    { action: 'void', ref: 1 },
  ];
  assert.equal(isReplyFromOffer({ fromAddr: 'old@owner.example' }, events), true);
  assert.equal(isReplyFromOffer({ fromAddr: 'ops@owner.example' }, events), false);
  const live = events.slice(0, 2);
  assert.equal(isReplyFromOffer({ fromAddr: ' ops@OWNER.example' }, live), true);
  assert.equal(isReplyFromOffer({ fromAddr: 'someone@real.example' }, live), false);
  assert.equal(isReplyFromOffer({ fromAddr: undefined }, live), false);
  assert.equal(isReplyFromOffer({ fromAddr: 'ops@owner.example' }, [{ action: 'offer' }]), false);
});

test('역제안 칸: 회신 메일 금액이 하나면 채우고, 여럿이면 고르게, 없으면 비운다', () => {
  assert.deepEqual(counterFromMail({ usdCents: [290_000_000] }).fill, 290_000_000);
  const many = counterFromMail({ usdCents: [250_000_000, 290_000_000] });
  assert.equal(many.fill, null);
  assert.deepEqual(many.choices, [250_000_000, 290_000_000]);
  assert.equal(counterFromMail({ usdCents: [] }).fill, null);
  assert.match(counterFromMail({ usdCents: [] }).hint, /직접/);
  assert.equal(counterFromMail(undefined).fill, null);
});

test('역제안 칸: 서버가 고른 선주 제안액(proposedCents)이 있으면 금액이 여럿이어도 그 값을 채운다', () => {
  const r = counterFromMail({ usdCents: [300_000_000, 250_000_000, 280_000_000], proposedCents: 280_000_000 }, [300_000_000]);
  assert.equal(r.fill, 280_000_000);
  assert.deepEqual(r.choices, []);
});

test('역제안 칸: 제안액이 없으면(옛 서버) 원 청구액 · 우리 제시액을 빼고 센다', () => {
  const known = [300_000_000, 250_000_000]; // 원 청구액, 우리가 앞서 제시한 금액
  const one = counterFromMail({ usdCents: [300_000_000, 250_000_000, 280_000_000], proposedCents: null }, known);
  assert.equal(one.fill, 280_000_000);
  const still = counterFromMail({ usdCents: [300_000_000, 270_000_000, 280_000_000] }, known);
  assert.equal(still.fill, null);
  assert.deepEqual(still.choices, [270_000_000, 280_000_000]);
  assert.match(still.hint, /여럿/);
  // 다 빠지면(청구액만 다시 적은 회신) 메일 금액을 그대로 둔다
  assert.equal(counterFromMail({ usdCents: [300_000_000] }, known).fill, 300_000_000);
});

test('협상 준비 다시 시도: AI 실패(FAILED)만, 이미 다시 제시한 회신은 빼고', () => {
  assert.equal(canRetryPrep({ status: 'FAILED', reason: 'AGENT_TIMEOUT' }), true);
  assert.equal(canRetryPrep({ status: 'FAILED', superseded: true }), false);
  assert.equal(canRetryPrep({ status: 'SKIPPED', reason: 'REAL_BLOCKED' }), false);
  assert.equal(canRetryPrep({ status: 'READY' }), false);
  assert.equal(canRetryPrep(null), false);
});

test('쟁점 상태: 다투는 중은 표시 없음, 양보함 · 주장 안 함은 따로', () => {
  assert.equal(issueStatusLabel('CLAIMED'), null);
  assert.equal(issueStatusLabel(undefined), null);
  assert.equal(issueStatusLabel('CONCEDED'), '양보한 항목');
  assert.equal(issueStatusLabel('NOT_CLAIMED'), '주장 안 한 항목');
});

test('처리한 선주 메일: 접수 · 회신 기록이면 할 일 버튼 대신 처리 표시', () => {
  assert.equal(ownerMailDone(null), null);
  assert.equal(ownerMailDone({ taken: false, repliedClaimNo: null }), null);
  assert.equal(ownerMailDone({ taken: true, repliedClaimNo: null }), '청구로 접수함');
  assert.equal(ownerMailDone({ taken: false, repliedClaimNo: 'CLM-2026-0001' }), 'CLM-2026-0001의 선주 회신으로 기록함');
});

// 근거 메일을 바꾸면 앞 메일에서 채운 금액은 새 메일 금액으로, 새 메일에서 하나로 못 읽으면 비운다. 직접 고친 값은 그대로
test('switching the reply mail never keeps the previous mail amount', () => {
  // 빈 칸 → 메일 A(2,900,000.00)
  assert.equal(nextCounterAmount('', '', 290_000_000), '2900000.00');
  // A에서 채운 값 → 금액이 여러 개 · 없는 메일 B(또는 읽기 실패 null)면 비운다
  assert.equal(nextCounterAmount('2900000.00', '2900000.00', null), '');
  // A에서 채운 값 → 금액 하나인 메일 B면 B 금액
  assert.equal(nextCounterAmount('2900000.00', '2900000.00', 280_000_000), '2800000.00');
  // 사람이 고친 값은 어느 메일로 바꿔도 그대로
  assert.equal(nextCounterAmount('2850000', '2900000.00', null), '2850000');
  assert.equal(nextCounterAmount('2850000', '2900000.00', 280_000_000), '2850000');
});
