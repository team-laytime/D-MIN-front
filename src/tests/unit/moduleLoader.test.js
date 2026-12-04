import test from "node:test";
import assert from "node:assert/strict";
import { createModuleLoader } from "../../utils/moduleLoader.js";
test('중복 화면 미리 읽기를 합치고 일시 실패 후 정상 모듈을 다시 받는다', async () => {
  let calls = 0,
    release;
  const module = {
    default: () => null
  };
  const load = createModuleLoader(() => {
    calls++;
    if (calls === 1) return Promise.reject(new Error('temporary network failure'));
    return new Promise(resolve => {
      release = () => resolve(module);
    });
  });
  const first = load();
  assert.equal(load(), first);
  await assert.rejects(first, /temporary/);
  const retry = load();
  assert.equal(load(), retry);
  await Promise.resolve();
  release();
  assert.equal(await retry, module);
  assert.equal(await load(), module);
  assert.equal(calls, 2);
});
