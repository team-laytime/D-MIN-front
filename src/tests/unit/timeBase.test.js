import assert from "node:assert/strict";
import { test } from "node:test";
const data = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }
});
const { pickBase, viewBase } = await import('../../stores/timeBase.js');

test('기준 시각은 이 브라우저에서 고른 시각이 먼저, 지우면 스케줄러 기준 시각으로 돌아간다', () => {
  const sc = { confirmed: true, planAt: '2025-03-04T00:00:00+09:00', vessels: [] };
  assert.equal(viewBase('user', sc), '2025-03-04T00:00:00+09:00');
  pickBase('user', '2025-03-05T09:00:00+09:00');
  assert.equal(viewBase('user', sc), '2025-03-05T09:00:00+09:00');
  // 역할마다 따로 둔다
  assert.equal(viewBase('payer', sc), '2025-03-04T00:00:00+09:00');
  pickBase('user', null);
  assert.equal(viewBase('user', sc), '2025-03-04T00:00:00+09:00');
});
