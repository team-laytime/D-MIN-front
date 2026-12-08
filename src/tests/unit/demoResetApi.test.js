import test from "node:test";
import assert from "node:assert/strict";
import { resetDeletedCount, resetDemoData } from "../../api/planning.js";

// 바꾸는 요청은 XSRF 쿠키를 읽는다(node에는 document가 없어 자리만 둔다)
async function withFetch(handler, work) {
  const originalFetch = globalThis.fetch;
  const hadDocument = 'document' in globalThis;
  const originalDocument = globalThis.document;
  const calls = [];
  globalThis.document = {
    cookie: 'XSRF-TOKEN=t'
  };
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({
      url,
      method: opts.method,
      body: opts.body ? JSON.parse(opts.body) : undefined
    });
    return handler(url, opts);
  };
  try {
    await work(calls);
  } finally {
    globalThis.fetch = originalFetch;
    if (hadDocument) globalThis.document = originalDocument;else delete globalThis.document;
  }
}
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status
});
test('resetDemoData는 계획 입력 id와 confirm RESET을 보내고 응답을 돌려준다', async () => {
  const res = {
    at: '2025-11-09T09:00:00+09:00',
    planInputIds: [7, 8],
    deleted: {
      runs: 3,
      decisions: 2,
      mails: 1
    }
  };
  await withFetch(() => json(res), async calls => {
    assert.deepEqual(await resetDemoData(7), res);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/demo/reset');
    assert.equal(calls[0].method, 'POST');
    assert.deepEqual(calls[0].body, {
      planInputId: 7,
      confirm: 'RESET'
    });
  });
  assert.equal(resetDeletedCount(res), 6);
  assert.equal(resetDeletedCount(null), 0);
  assert.equal(resetDeletedCount({
    deleted: {}
  }), 0);
});
test('resetDemoData는 404(꺼짐, 예전 서버)면 null, 409와 403은 던진다', async () => {
  await withFetch(() => json({
    detail: 'not found'
  }, 404), async () => {
    assert.equal(await resetDemoData(7), null);
  });
  for (const status of [409, 403, 400]) {
    await withFetch(() => json({
      detail: `거절 ${status}`
    }, status), async () => {
      await assert.rejects(resetDemoData(7), e => e.status === status && e.message === `거절 ${status}`);
    });
  }
});
