import test from "node:test";
import assert from "node:assert/strict";
import { isDraftStale, mailDraftLabel, shouldConfirmOverwrite } from "../../utils/demurrage.js";

// 「AI 초안」 출처 표시: AI가 문단을 쓴 초안 · 규칙 초안(까닭). 이유 코드는 서버 MailDraftResponse.reason과 같다.
test('mail draft label names the source and, for a rule draft, why', () => {
  assert.equal(mailDraftLabel('AGENT', null), 'AI 초안');
  assert.equal(mailDraftLabel('RULE', 'AGENT_TIMEOUT'), '규칙 초안(AI 응답 시간 초과)');
  for (const reason of ['MAIL_DRAFT_DISABLED', 'REAL_BLOCKED', 'NO_ISSUES', 'AGENT_UNAVAILABLE', 'AGENT_TIMEOUT', 'INVALID_ANSWER', 'ALL_DROPPED']) {
    const label = mailDraftLabel('RULE', reason);
    assert.match(label, /^규칙 초안\(.+\)$/, reason);
    assert.ok(!label.includes(reason), reason);
  }
  assert.equal(mailDraftLabel('RULE', null), '규칙 초안');
  assert.equal(mailDraftLabel('RULE', 'SOMETHING_NEW'), '규칙 초안');
});

// 본문을 사람이 고쳤으면(mail.body가 글) 덮어쓰기 전에 묻는다. 아직 기본 본문(null)이면 묻지 않는다.
test('overwriting asks only after the body was edited', () => {
  assert.equal(shouldConfirmOverwrite(null), false);
  assert.equal(shouldConfirmOverwrite(undefined), false);
  assert.equal(shouldConfirmOverwrite('x'), true);
});

// AI 초안을 받은 뒤 제시액만 바꾸면 본문의 「propose to settle at」이 옛 금액이다. 본문을 사람이 고쳤으면 그 사람 몫(리뷰 12-08).
test('a draft is stale when the offer changed and the drafted body is untouched', () => {
  const drafted = { cents: 100, body: 'propose to settle at USD 1.00.' };
  assert.equal(isDraftStale(null, 100, 'x'), false);
  assert.equal(isDraftStale(drafted, 100, drafted.body), false);
  assert.equal(isDraftStale(drafted, 200, drafted.body), true);
  assert.equal(isDraftStale(drafted, 200, 'propose to settle at USD 2.00.'), false);
});
