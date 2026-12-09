import test from "node:test";
import assert from "node:assert/strict";
import { AI_SLOW, AI_WAIT, isFresh, nextArrival, typeDuration, typedLength } from "../../utils/aiWriting.js";
import { toolsText } from "../../utils/demurrage.js";

// 한 글자씩: 시간이 지나면 늘고, 다 지나면 전부. 0자 글은 0
test('typed length grows with time and ends with the whole text', () => {
  assert.equal(typedLength(100, 0, 1000), 0);
  assert.equal(typedLength(100, 500, 1000), 50);
  assert.equal(typedLength(100, 1000, 1000), 100);
  assert.equal(typedLength(100, 5000, 1000), 100);
  assert.equal(typedLength(0, 10, 1000), 0);
});

// 「만드는 중」을 이 화면에서 본 뒤 끝날 때마다 도착 횟수가 하나 는다(처음 열 때 이미 있던 글은 0 → 효과 없음)
test('arrival counts only after pending was seen', () => {
  let s = { pending: false, n: 0 };
  s = nextArrival(s, false);
  assert.equal(s.n, 0);
  s = nextArrival(s, true);
  s = nextArrival(s, true);
  assert.equal(s.n, 0);
  s = nextArrival(s, false);
  assert.equal(s.n, 1);
  s = nextArrival(s, false);
  assert.equal(s.n, 1);
  s = nextArrival(nextArrival(s, true), false);
  assert.equal(s.n, 2);
});

// 「AI가 확인한 것」: 도구 이름 대신 한국어, 같은 도구가 이어지면 ×n
test('tools used read as Korean steps', () => {
  assert.equal(toolsText(['read_reply', 'list_issues', 'scenario', 'scenario']), '회신 읽음 → 쟁점 목록 → 금액 계산 ×2');
  assert.equal(toolsText(['clause', 'new_tool']), '계약 조항 → 자료 확인');
  assert.equal(toolsText([]), null);
  assert.equal(toolsText(undefined), null);
});

// 채우는 시간: 눈에 보일 만큼(한 글자 30ms), 짧아도 0.8초 · 길어도 4초
test('type duration is visible but bounded', () => {
  assert.equal(typeDuration(10), 800);
  assert.equal(typeDuration(100), 3000);
  assert.equal(typeDuration(2000), 4000);
});

test('AI 기다림 안내: 기능마다 예상 시간, 「수십 초」는 쓰지 않음, 오래 걸리면 다시 확인 안내', () => {
  for (const k of ['briefing', 'negotiation', 'mailDraft', 'memo', 'read']) {
    assert.match(AI_WAIT[k], /보통 .*안에 끝납니다/, k);
    assert.ok(!AI_WAIT[k].includes('수십'), k);
  }
  assert.match(AI_SLOW, /다시 확인/);
});

test('「방금」 꼬리표는 도착 뒤 1분만', () => {
  assert.equal(isFresh(1000, 1000 + 59_000), true);
  assert.equal(isFresh(1000, 1000 + 61_000), false);
  assert.equal(isFresh(null, 5000), false);
});
