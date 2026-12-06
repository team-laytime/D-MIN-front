import test from "node:test";
import assert from "node:assert/strict";
import { callOf, sofPath, isoToInput, inputToIso, replacedRows } from "../../utils/sof.js";

test("확정 일정 배 id에서 입항 건 키를 뽑는다", () => {
  assert.deepEqual(callOf("TST2-2025-003-1"), { callSign: "TST2", entryYear: "2025", entryCount: "003" });
  assert.equal(callOf("V1"), null);
  assert.equal(sofPath({ callSign: "A B", entryYear: "2025", entryCount: "003" }), "/sof/A%20B/2025/003");
});

test("서버 시각과 입력칸(KST)을 오간다", () => {
  assert.equal(isoToInput("2025-03-05T01:00:00Z"), "2025-03-05T10:00");
  assert.equal(Date.parse(inputToIso("2025-03-05T10:00")), Date.parse("2025-03-05T01:00:00Z"));
  assert.equal(inputToIso(""), null);
});

test("고치거나 지운 줄만 옛 기록으로 모은다", () => {
  const history = [
    { id: 1, supersedesId: null, removed: false },
    { id: 2, supersedesId: 1, removed: false },
    { id: 3, supersedesId: null, removed: false },
    { id: 4, supersedesId: 3, removed: true }
  ];
  assert.deepEqual(replacedRows({ history }).map(r => r.id), [1, 3, 4]);
});
