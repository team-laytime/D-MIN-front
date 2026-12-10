import test from "node:test";
import assert from "node:assert/strict";
import { diffText, orderEvents, pairStops, ourSofChoice, ourSofLabel, ourSofTurnOn } from "../../utils/sofDiff.js";

test("우리 기록이 선주 SOF보다 늦거나 빠른 정도를 읽는다", () => {
  assert.equal(diffText(null), '—');
  assert.equal(diffText(0), '같음');
  assert.equal(diffText(30), '30분 늦음');
  assert.equal(diffText(-60), '1시간 빠름');
  assert.equal(diffText(-65), '1시간 5분 빠름');
  assert.equal(diffText(1440 + 125), '1일 2시간 5분 늦음');
});

test("양쪽 다 기록한 사건을 위로 올린다", () => {
  const ev = (code, owner, ours) => ({ code, owner, ours });
  const rows = [ev('arrived', ['t'], []), ev('berthed', ['t'], ['t']), ev('sailed', [], ['t']), ev('hose_off', ['t'], ['t'])];
  assert.deepEqual(orderEvents(rows).map(e => e.code), ['berthed', 'hose_off', 'arrived', 'sailed']);
});

test("대기 · 중단을 시간이 겹치는 것끼리 짝짓고 짝 없는 쪽을 남긴다", () => {
  const s = (kind, start, end) => ({ kind, start: `2029-03-06T${start}:00Z`, end: end && `2029-03-06T${end}:00Z` });
  const owner = [s('STOP_SHORE', '13:00', '14:00'), s('STOP_SHIP', '20:00', '21:00')];
  const ours = [s('STOP_SHORE', '13:10', '14:30'), s('STOP_WEATHER', '16:00', '17:00')];
  const pairs = pairStops(owner, ours);
  assert.deepEqual(pairs.map(p => [p.owner?.kind ?? null, p.ours.map(u => u.kind)]), [
    ['STOP_SHORE', ['STOP_SHORE']],
    ['STOP_SHIP', []],
    [null, ['STOP_WEATHER']]
  ]);
});

test("고른 차이로 시나리오 our_sof 값을 만든다: 전부 true, 일부 코드 배열, 없음 false", () => {
  const all = ['berthed', 'hose_off'];
  assert.equal(ourSofChoice(['hose_off', 'berthed'], all), true);
  assert.deepEqual(ourSofChoice(['hose_off'], all), ['hose_off']);
  assert.equal(ourSofChoice([], all), false);
  assert.equal(ourSofChoice(['x'], all), false); // 차이 없는 코드는 무시
  assert.equal(ourSofChoice([], []), false);
});

test("우리 SOF 라벨: true는 그대로, 배열은 고른 사건 이름", () => {
  assert.equal(ourSofLabel(false), null);
  assert.equal(ourSofLabel([]), null);
  assert.equal(ourSofLabel(true), '우리 SOF로 계산');
  assert.equal(ourSofLabel(['hose_off']), '우리 SOF(호스 분리)');
  assert.equal(ourSofLabel(['hose_off', 'berthed']), '우리 SOF(호스 분리, ATB)');
});

test("「주장함」을 켤 때: 선택 없음이면 false, 차이 목록을 못 읽었을 때만 true", () => {
  const all = ['berthed', 'hose_off'];
  assert.equal(ourSofTurnOn(null, all), true);
  assert.deepEqual(ourSofTurnOn(['hose_off'], all), ['hose_off']);
  assert.equal(ourSofTurnOn([], all), false);
  assert.equal(ourSofTurnOn(null, []), true);
});
