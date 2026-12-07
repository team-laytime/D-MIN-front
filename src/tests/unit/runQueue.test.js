import test from "node:test";
import assert from "node:assert/strict";
import { queueButtonText, queueCanCancel, queueConditionText, queueElapsedText, queueSince, queueStatusText, queueStatusTone } from "../../utils/runQueue.js";
import { loadRunQueue, submitRun } from "../../api/planning.js";

// 서버 호출 흉내: 바꾸는 요청은 XSRF 쿠키를 읽는다(node에는 document가 없어 자리만 둔다)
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
      body: opts.body ? JSON.parse(opts.body) : undefined,
      headers: opts.headers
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
const server = {
  planInputId: 7,
  version: 3
};
test('submitRun은 fresh일 때만 본문에 fresh: true를 넣는다', async () => {
  await withFetch(() => json({
    id: 11,
    status: 'QUEUED',
    fresh: false
  }, 202), async calls => {
    await submitRun(server);
    await submitRun(server, undefined, {
      fresh: true
    });
    await submitRun(server, undefined, {
      fresh: false
    });
    assert.deepEqual(calls.map(c => c.url), ['/api/runs', '/api/runs', '/api/runs']);
    assert.deepEqual(calls[0].body, {
      planInputId: 7,
      planInputVersion: 3
    });
    assert.deepEqual(calls[1].body, {
      planInputId: 7,
      planInputVersion: 3,
      fresh: true
    });
    assert.equal('fresh' in calls[2].body, false);
    assert.ok(calls.every(c => c.method === 'POST' && c.headers['Idempotency-Key']));
  });
});
test('loadRunQueue는 items를 돌려주고, 예전 서버(404)면 null', async () => {
  const items = [{
    runId: 5,
    status: 'RUNNING'
  }];
  await withFetch(() => json({
    items
  }), async calls => {
    assert.deepEqual(await loadRunQueue(), items);
    assert.equal(calls[0].url, '/api/runs/queue');
  });
  await withFetch(() => json({}), async () => {
    assert.deepEqual(await loadRunQueue(), []);
  });
  await withFetch(() => json({
    detail: 'no'
  }, 404), async () => {
    assert.equal(await loadRunQueue(), null);
  });
  await withFetch(() => json({
    detail: 'boom'
  }, 500), async () => {
    await assert.rejects(loadRunQueue(), e => e.status === 500);
  });
});
test('대기열 상태 글자와 색', () => {
  assert.equal(queueStatusText({
    status: 'RUNNING'
  }), '계산 중');
  assert.equal(queueStatusText({
    status: 'QUEUED'
  }), '대기');
  assert.equal(queueStatusText({
    status: 'RUNNING',
    cancelRequested: true
  }), '취소 요청됨');
  assert.equal(queueStatusTone({
    status: 'QUEUED'
  }), 'amber');
  assert.equal(queueStatusTone({
    status: 'QUEUED',
    cancelRequested: true
  }), 'faint');
  assert.equal(queueCanCancel({
    status: 'QUEUED'
  }), true);
  assert.equal(queueCanCancel({
    status: 'QUEUED',
    cancelRequested: true
  }), false);
});
test('경과 시간은 계산 중이면 startedAt, 대기면 createdAt부터', () => {
  const now = Date.parse('2026-12-07T01:10:00Z');
  const running = {
    status: 'RUNNING',
    createdAt: '2026-12-07T01:00:00Z',
    startedAt: '2026-12-07T01:09:30Z'
  };
  const queued = {
    status: 'QUEUED',
    createdAt: '2026-12-07T00:05:00Z',
    startedAt: null
  };
  assert.equal(queueSince(running), running.startedAt);
  assert.equal(queueSince(queued), queued.createdAt);
  assert.equal(queueElapsedText(running, now), '30초');
  assert.equal(queueElapsedText(queued, now), '1시간 5분');
  assert.equal(queueElapsedText({
    status: 'QUEUED',
    createdAt: '2026-12-07T01:07:00Z'
  }, now), '3분');
  assert.equal(queueElapsedText({
    status: 'RUNNING',
    startedAt: null,
    createdAt: '2026-12-07T01:09:00Z'
  }, now), '1분');
  assert.equal(queueElapsedText({
    status: 'QUEUED'
  }, now), '-');
});
test('조건 칸과 버튼 글자', () => {
  assert.equal(queueConditionText({
    planInputVersion: 4
  }), 'v4');
  assert.equal(queueConditionText({
    planInputVersion: 4,
    fresh: true
  }), 'v4, 새로 계산');
  assert.equal(queueButtonText(0), '계산 대기열');
  assert.equal(queueButtonText(2), '계산 대기열 2');
});
