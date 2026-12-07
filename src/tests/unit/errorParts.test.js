import test from "node:test";
import assert from "node:assert/strict";
import { errorParts } from "../../utils/plan.js";

test("오류 배너 제목은 무엇을 못 했는지, 본문은 사유다", () => {
  assert.deepEqual(errorParts('결정을 되돌리지 못했습니다: 뒤에 한 결정이 있습니다.'), { title: '결정을 되돌리지 못했습니다', body: '뒤에 한 결정이 있습니다.' });
  assert.deepEqual(errorParts('엔진 응답 없음'), { title: '다시 계산하지 못했습니다', body: '엔진 응답 없음' });
});
