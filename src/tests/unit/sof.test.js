import test from "node:test";
import assert from "node:assert/strict";
import { callOf, sofPath, changesOf, pastCallPlacement } from "../../utils/sof.js";
import { getPastSofCalls } from "../../api/sof.js";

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

test("getPastSofCalls path", async () => {
  const urls = [];
  globalThis.fetch = async u => (urls.push(String(u)), { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => [], text: async () => "[]" });
  await getPastSofCalls();
  assert.ok(urls[0].endsWith("/sof/past-calls"), urls[0]);
});

test("지난 입항 건을 SofDialog가 여는 배 모양으로 바꾼다", () => {
  const p = pastCallPlacement({ callSign: "TST2", entryYear: 2025, entryCount: "003", vesselName: "A호" });
  assert.equal(p.name, "A호");
  assert.deepEqual(callOf(p.vid), { callSign: "TST2", entryYear: "2025", entryCount: "003" });
});
