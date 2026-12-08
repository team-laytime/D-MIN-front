import test from "node:test";
import assert from "node:assert/strict";
import { negotiationReasonLabel, shouldPollPrep, vsCounterLabel } from "../../utils/demurrage.js";
import { toRun } from "../../api/serverClaim.js";

// 협상 준비를 건너뛰거나 못 만든 까닭: 서버 이유 코드를 쉬운 한국어로(코드 글자는 안 보임). 모르는 코드는 일반 문구.
test('negotiation reason label is plain Korean for every server reason', () => {
  for (const reason of ['NEGOTIATION_DISABLED', 'REAL_BLOCKED', 'NO_REPLY_MAIL', 'NO_OFFER_CHOICES', 'NO_RUN', 'NO_ISSUES', 'AGENT_UNAVAILABLE', 'AGENT_TIMEOUT', 'INVALID_ANSWER', 'ALL_DROPPED']) {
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
  assert.equal(vsCounterLabel('ABOVE'), '역제안 이상');
  assert.equal(vsCounterLabel('AT'), '역제안과 같음');
  assert.equal(vsCounterLabel('BELOW'), null);
});

test('run carries the negotiation prep from the envelope', () => {
  const env = { claimId: 'C1', workflow: { stage: 'negotiating', events: [] }, negotiationPrep: { status: 'PENDING' },
    run: { pipeline: { blockers: [] }, reconcile: {}, edits_log: [] } };
  assert.deepEqual(toRun(env).negotiation_prep, { status: 'PENDING' });
  assert.equal(toRun({ ...env, negotiationPrep: undefined }).negotiation_prep, null);
});
