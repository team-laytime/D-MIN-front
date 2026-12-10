import test from "node:test";
import assert from "node:assert/strict";
import { getCheckpoint, saveCheckpoint, restoreCheckpoint, checkpointCount, checkpointMenu } from "../../api/demoCheckpoint.js";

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
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
test('세 함수가 맞는 경로 · 메서드 · confirm을 보낸다', async () => {
  const st = { savedAt: 'a', savedBy: 'x', usable: true, reason: null };
  await withFetch(() => json(st), async calls => {
    assert.deepEqual(await getCheckpoint(), st);
    assert.equal(calls[0].url, '/api/demo/checkpoint');
    assert.equal(calls[0].method ?? 'GET', 'GET');
  });
  await withFetch(() => json({ savedAt: 'a', tables: 3 }), async calls => {
    assert.equal((await saveCheckpoint()).tables, 3);
    assert.equal(calls[0].url, '/api/demo/checkpoint');
    assert.equal(calls[0].method, 'POST');
    assert.deepEqual(calls[0].body, { confirm: 'SAVE' });
  });
  await withFetch(() => json({ restoredTo: 'a', deleted: {}, restored: {} }), async calls => {
    await restoreCheckpoint();
    assert.equal(calls[0].url, '/api/demo/checkpoint/restore');
    assert.equal(calls[0].method, 'POST');
    assert.deepEqual(calls[0].body, { confirm: 'RESET' });
  });
});
test('getCheckpoint는 404와 JSON null이면 null, 409는 던진다', async () => {
  await withFetch(() => json({ detail: 'off' }, 404), async () => assert.equal(await getCheckpoint(), null));
  await withFetch(() => json(null), async () => assert.equal(await getCheckpoint(), null));
  await withFetch(() => json({ detail: '이미 도는 중' }, 409), async () => {
    await assert.rejects(restoreCheckpoint(), e => e.status === 409 && e.message === '이미 도는 중');
  });
});
test('checkpointCount는 두 맵의 합을 내고 숫자 아닌 값은 무시한다', () => {
  assert.deepEqual(checkpointCount({ deleted: { a: 2, b: 'x', c: 1 }, restored: { a: 4, b: null } }), { deleted: 3, restored: 4 });
  assert.deepEqual(checkpointCount(null), { deleted: 0, restored: 0 });
});
test('checkpointMenu: 되돌리기는 모두, 저장은 admin만, 못 쓰는 이유를 보인다', () => {
  const ok = { usable: true, reason: null };
  for (const r of ['user', 'scheduler', 'payer', 'contract', 'admin']) {
    assert.equal(checkpointMenu(r, ok).showRestore, true);
    assert.equal(checkpointMenu(r, ok).showSave, r === 'admin');
  }
  assert.equal(checkpointMenu('admin', ok).restoreDisabledReason, null);
  assert.equal(checkpointMenu('user', null).restoreDisabledReason, '저장된 기준점이 없습니다');
  assert.equal(checkpointMenu('user', { usable: false, reason: '재배포됨' }).restoreDisabledReason, '재배포됨');
});
