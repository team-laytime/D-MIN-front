import test from "node:test";
import assert from "node:assert/strict";
import { decisionChecks, decisionMemoCaption, memoMadeLabel, shortTimeline, decisionMemoReasonLabel, decisionTimeline, timelineAmountText } from "../../utils/demurrage.js";

// 경과 줄은 처리 기록의 산 제시 · 역제안만(취소한 기록과 그 취소 줄은 뺌), 맨 앞은 청구액.
test('decision timeline skips voided records', () => {
  const events = [
    { action: 'offer', amount_cents: 13_790_972, at: '2025-12-03T10:00:00+09:00' },
    { action: 'counter', amount_cents: 14_179_861, at: '2025-12-05T10:00:00+09:00' },
    { action: 'void', ref: 1, at: '2025-12-05T11:00:00+09:00' },
    { action: 'counter', amount_cents: 14_000_000, at: '2025-12-06T10:00:00+09:00' }
  ];
  assert.deepEqual(decisionTimeline(events, 14_690_278), [
    { label: '청구', cents: 14_690_278, at: null },
    { label: '제시', cents: 13_790_972, at: '2025-12-03T10:00:00+09:00' },
    { label: '역제안', cents: 14_000_000, at: '2025-12-06T10:00:00+09:00' }
  ]);
  assert.deepEqual(decisionTimeline([], null), []);
});

// 확인 줄은 창에 넣은 금액으로 다시 본다(금액을 고치면 바로 바뀜).
test('decision checks follow the typed amount', () => {
  const w = { offer_cents: 100, counter_cents: 120, agreed_cents: null };
  assert.deepEqual(decisionChecks('agree', 120, w, 150), [
    { ok: true, text: '합의액 = 마지막 역제안' },
    { ok: true, text: '청구액 이하' }
  ]);
  assert.deepEqual(decisionChecks('agree', 100, w, 150)[0], { ok: true, text: '합의액 = 마지막 제시' });
  assert.equal(decisionChecks('agree', 130, w, 150)[0].ok, false);
  assert.equal(decisionChecks('agree', 160, w, 150)[1].ok, false);
  const agreed = { ...w, agreed_cents: 120 };
  assert.ok(decisionChecks('pay', 120, agreed, 150).every(c => c.ok));
  assert.equal(decisionChecks('pay', 110, agreed, 150)[0].ok, false);
  assert.deepEqual(decisionChecks('agree', null, w, 150), []);
});

test('decision memo reason label is plain Korean', () => {
  for (const reason of ['DECISION_MEMO_DISABLED', 'REAL_BLOCKED', 'NO_REPLY', 'AGENT_UNAVAILABLE', 'AGENT_TIMEOUT', 'INVALID_ANSWER', 'ALL_DROPPED']) {
    const label = decisionMemoReasonLabel(reason);
    assert.ok(label && !/[A-Z_]{4,}/.test(label), reason);
  }
  assert.equal(decisionMemoReasonLabel('SOMETHING_NEW'), 'AI 문단을 만들지 못했습니다');
  assert.ok(!decisionMemoReasonLabel('ALL_DROPPED').includes('숫자'));
});

// 지급 창 경과에는 합의 줄도(합의액 · 날짜를 보고 지급).
test('decision timeline shows the agreement in the pay window', () => {
  const events = [
    { action: 'offer', amount_cents: 100, at: '2025-12-03T10:00:00+09:00' },
    { action: 'agree', amount_cents: 100, at: '2025-12-04T10:00:00+09:00' }
  ];
  assert.deepEqual(decisionTimeline(events, null).map(t => t.label), ['제시', '합의']);
});

// 메모 문단 밑 작은 글: AI면 없음, 규칙 문단이면 「규칙으로 만든 요약 · 까닭」, 문단도 없으면 「요약 없음 · 까닭」.
// 협상 준비가 아직 만드는 중이면 그 사실을 먼저 알린다(선주 새 주장 줄이 아직 없음).
test('decision memo caption explains a missing or rule paragraph', () => {
  assert.equal(decisionMemoCaption({ source: 'AGENT', paragraph: 'x' }, false), null);
  assert.equal(decisionMemoCaption({ source: 'RULE', reason: 'REAL_BLOCKED', paragraph: 'x' }, false), '규칙으로 만든 요약 · 실데이터는 AI에 보내지 않습니다');
  assert.equal(decisionMemoCaption({ source: 'RULE', reason: 'NO_REPLY', paragraph: null }, false), '요약 없음 · 붙인 선주 회신 메일이 없습니다');
  assert.match(decisionMemoCaption({ source: 'AGENT', paragraph: 'x' }, true), /협상 준비/);
  assert.equal(decisionMemoCaption(null, false), null);
});

// 협상이 길면 경과 줄이 수십 개가 된다: 청구 줄 + 마지막 4줄만, 가운데는 「앞 기록 N건」 한 줄로.
test('long decision timeline keeps the claim and the last four', () => {
  const lines = [{ label: '청구', cents: 1, at: null }, ...Array.from({ length: 10 }, (_, i) => ({ label: i % 2 ? '역제안' : '제시', cents: i, at: null }))];
  const short = shortTimeline(lines);
  assert.equal(short.length, 6);
  assert.deepEqual(short[0], lines[0]);
  assert.deepEqual(short[1], { skipped: 6 });
  assert.deepEqual(short.slice(2), lines.slice(-4));
  assert.deepEqual(shortTimeline(lines.slice(0, 5)), lines.slice(0, 5));
  const noClaim = lines.slice(1);
  assert.deepEqual(shortTimeline(noClaim)[0], { skipped: 6 });
});

// 메모는 단계마다 한 번 만들어 남긴다: 만든 시각(한국 시간)을 제목 옆에. 시각이 없으면(옛 답) 쓰지 않는다.
test('메모를 만든 시각', () => {
  assert.equal(memoMadeLabel({ createdAt: '2026-12-09T06:20:00Z' }), '12-09 15:20에 만듦');
  assert.equal(memoMadeLabel({ paragraph: 'x' }), null);
  assert.equal(memoMadeLabel(null), null);
});

test("금액 없는 선주 회신은 경과 줄에 「금액 없음」", () => {
  const events = [{ action: 'offer', amount_cents: 100, at: null }, { action: 'counter', amount_cents: null, at: null }];
  assert.deepEqual(decisionTimeline(events, null).map(timelineAmountText), ['USD 1.00', '금액 없음']);
});
