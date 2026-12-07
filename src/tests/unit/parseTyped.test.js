import assert from "node:assert/strict";
import { test } from "node:test";
import { maskTyped, parseTyped } from "../../utils/time.js";

test('손으로 친 날짜 · 시각을 읽고, 없는 날짜는 거른다', () => {
  assert.equal(parseTyped('2025.03.05 01:15'), '2025-03-05T01:15');
  assert.equal(parseTyped('2025.3.5. 1:15'), '2025-03-05T01:15');
  assert.equal(parseTyped('2025/03/05 0115'), '2025-03-05T01:15');
  assert.equal(parseTyped('2025-03-05 23:59'), '2025-03-05T23:59');
  assert.equal(parseTyped('2025.02.30 01:00'), null);
  assert.equal(parseTyped('2025.03.05 24:00'), null);
  assert.equal(parseTyped('2025.03.05'), null);
  assert.equal(parseTyped(''), null);
});

test('숫자만 쳐도 날짜 · 시각 꼴로 맞추고, 뒤에서 지우면 구분 기호도 같이 빠진다', () => {
  assert.equal(maskTyped('202503050115'), '2025.03.05 01:15');
  assert.equal(maskTyped('2025'), '2025');
  assert.equal(maskTyped('20250'), '2025.0');
  assert.equal(maskTyped('2025.'), '2025');
  assert.equal(maskTyped('2025030501'), '2025.03.05 01');
  assert.equal(maskTyped('2025.03.05 01:15'), '2025.03.05 01:15');
  assert.equal(maskTyped('2025030501159'), '2025.03.05 01:15');
  assert.equal(parseTyped(maskTyped('202503050115')), '2025-03-05T01:15');
});
