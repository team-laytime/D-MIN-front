import test from "node:test";
import assert from "node:assert/strict";
import { diffText } from "../../utils/sofDiff.js";

test("SOF 시각 차이를 분 · 시간으로 읽는다", () => {
  assert.equal(diffText(null), '—');
  assert.equal(diffText(0), '같음');
  assert.equal(diffText(30), '+30분');
  assert.equal(diffText(-60), '-1시간');
  assert.equal(diffText(-65), '-1시간 5분');
});
