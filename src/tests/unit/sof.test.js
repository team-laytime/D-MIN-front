import test from "node:test";
import assert from "node:assert/strict";
import { callOf, sofPath, changesOf } from "../../utils/sof.js";

test("확정 일정 배 id에서 입항 건 키를 뽑는다", () => {
  assert.deepEqual(callOf("TST2-2025-003-1"), { callSign: "TST2", entryYear: "2025", entryCount: "003" });
  assert.equal(callOf("V1"), null);
  assert.equal(sofPath({ callSign: "A B", entryYear: "2025", entryCount: "003" }), "/sof/A%20B/2025/003");
});

test("수정 · 삭제 줄을 그 줄이 밀어낸 옛 줄과 짝짓는다", () => {
  const history = [
    { id: 1, supersedesId: null, removed: false },
    { id: 2, supersedesId: 1, removed: false },
    { id: 3, supersedesId: null, removed: false },
    { id: 4, supersedesId: 3, removed: true }
  ];
  assert.deepEqual(changesOf({ history }).map(x => [x.change.id, x.old.id]), [[2, 1], [4, 3]]);
});
