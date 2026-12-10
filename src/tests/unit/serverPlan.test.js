import test from "node:test";
import assert from "node:assert/strict";
import { setTimeBase } from "../../utils/time.js";
import { editChanges, kstIso, kstText, toServerPlan } from "../../api/planning.js";
setTimeBase('2025-11-09T09:00:00+09:00');
const scen = (over = {}) => ({
  vessels: [{
    id: 'V1-2025-001-1',
    eta: 60
  }, {
    id: 'V2-2025-002-1',
    eta: 120
  }],
  blocks: [{
    id: 'srv-block-4',
    serverId: 4,
    berths: ['3'],
    kind: 'EQUIPMENT',
    start: 600,
    end: 900
  }, {
    id: 'srv-block-5',
    serverId: 5,
    berths: ['5-3'],
    kind: 'EQUIPMENT',
    start: 1440,
    end: 1920,
    incId: '1'
  }],
  fixes: [{
    vid: 'V2-2025-002-1',
    bid: '6',
    etb: 300
  }],
  params: {},
  ...over
});
test('기준 시각 글자와 서버 시각을 오간다', () => {
  assert.equal(kstText('2025-11-09T09:00:00+09:00'), '2025-11-09 09:00');
  assert.equal(kstText('2025-11-09T00:00:00Z'), '2025-11-09 09:00');
  assert.equal(kstText(undefined), '');
  assert.equal(kstIso('2025-03-03 09:00'), '2025-03-03T09:00:00+09:00');
});
test('ETA · 고정 · 조절값을 서버 변경으로 바꾼다', () => {
  const next = scen({
    params: {
      tank: {
        safe_max_pct: 78
      },
      shifting: {
        hours: {
          '#6': [3, 1.5]
        }
      },
      weather: {
        thresholds_ms: {
          '#3~7': [12, 21]
        }
      }
    }
  });
  next.vessels[0].eta = 70;
  next.fixes = [{
    vid: 'V1-2025-001-1',
    bid: '3',
    etb: 200
  }];
  assert.deepEqual(editChanges(scen(), next), [{
    op: 'SET_ETA',
    vesselId: 'V1-2025-001-1',
    eta: '2025-11-09T01:10:00Z'
  }, {
    op: 'REMOVE_FIX',
    vesselId: 'V2-2025-002-1'
  }, {
    op: 'SET_FIX',
    vesselId: 'V1-2025-001-1',
    berth: '3',
    etb: '2025-11-09T03:20:00Z'
  }, {
    op: 'SET_PARAM',
    path: 'tank.safe_max_pct',
    value: 78
  }, {
    op: 'SET_PARAM',
    path: 'shifting.hours.#6',
    hours: [3, 1.5]
  }, {
    op: 'SET_PARAM',
    path: 'weather.thresholds_ms.#3~7',
    value: 12
  }]);
  assert.deepEqual(editChanges(next, scen()).filter(c => c.op === 'RESET_PARAM').map(c => c.path), ['tank.safe_max_pct', 'shifting.hours.#6', 'weather.thresholds_ms.#3~7']);
});
test('사용 불가 구간은 서버 id로 고치고 지우며, 요청 메일로 생긴 구간은 건드리지 않는다', () => {
  const next = scen();
  next.blocks = [{
    ...next.blocks[0],
    end: 960
  }, {
    id: 'new-1',
    berths: null,
    kind: 'WEATHER',
    start: 0,
    end: 60
  }];
  assert.deepEqual(editChanges(scen(), next), [{
    op: 'UPDATE_BLOCK',
    blockId: 4,
    block: {
      kind: 'EQUIPMENT',
      berths: ['3'],
      start: '2025-11-09T10:00:00Z',
      end: '2025-11-09T16:00:00Z'
    }
  }, {
    op: 'ADD_BLOCK',
    block: {
      kind: 'WEATHER',
      berths: [],
      start: '2025-11-09T00:00:00Z',
      end: '2025-11-09T01:00:00Z'
    }
  }]);
  const removed = scen({
    blocks: [scen().blocks[1]]
  });
  assert.deepEqual(editChanges(scen(), removed), [{
    op: 'REMOVE_BLOCK',
    blockId: 4
  }]);
  assert.deepEqual(editChanges(scen(), scen()), []);
});
test('서버 확정 일정을 화면 확정 기록으로 바꾼다(이용자에게는 금액이 없다)', () => {
  const sc = {
    confirmed: true,
    decisionId: 7,
    planNo: 3,
    decidedAt: '2026-12-02T12:31:10+09:00',
    decidedBy: {
      name: '시험 스케줄러'
    },
    candidateKey: 'B',
    presetLabel: '보수적 풍속 기준',
    myPierCodes: ['5'],
    piers: [{
      code: '5',
      name: '5부두'
    }],
    vessels: [{
      vesselId: 'V1-2025-001-1',
      name: '경성',
      callSign: 'V1',
      productName: '등유',
      bizName: '국내 입고',
      qtyTons: 2064,
      berth: 'BUOY2',
      berthLabel: '부이 2번',
      pier: 'BUOY',
      pierName: '부이',
      eta: '2025-11-09T08:00:00+09:00',
      etb: '2025-11-09T10:00:00+09:00',
      etu: '2025-11-09T15:00:00+09:00',
      fixed: false,
      nightBerthing: true
    }]
  };
  const plan = toServerPlan(sc);
  assert.equal(plan.no, 3);
  assert.equal(plan.label, '후보 B');
  assert.equal(plan.preset.label, '보수적 풍속 기준');
  assert.equal(plan.serverDecisionId, 7);
  assert.equal(plan.total, null);
  const [p] = plan.placements;
  assert.deepEqual([p.vid, p.bid, p.berthCode, p.pier, p.eta, p.etb, p.etu, p.waitMin, p.night, p.in, p.ws], ['V1-2025-001-1', 'BUOY2', 'B2', 'BUOY', -60, 60, 360, 120, true, true, null]);
  assert.equal(toServerPlan({
    confirmed: false
  }), null);
});
test('마지막으로 저장한 계획 조건과 비교하므로 같은 칸을 여러 번 고쳐도 변경 하나다', () => {
  const saved = scen();
  const now = structuredClone(saved);
  for (const eta of [70, 80, 95]) now.vessels[0].eta = eta; // 날짜칸이 한 번 고치는 동안 여러 번 바뀌는 경우
  now.params = {
    tank: {
      safe_max_pct: 79
    }
  };
  now.params = {
    tank: {
      safe_max_pct: 78
    }
  };
  assert.deepEqual(editChanges(saved, now), [{
    op: 'SET_ETA',
    vesselId: 'V1-2025-001-1',
    eta: '2025-11-09T01:35:00Z'
  }, {
    op: 'SET_PARAM',
    path: 'tank.safe_max_pct',
    value: 78
  }]);
  // 고쳤다가 원래대로 돌리면 보낼 것이 없다(버전도 안 생김)
  now.vessels[0].eta = 60;
  now.params = {};
  assert.deepEqual(editChanges(saved, now), []);
});
test('받은메일함은 서버 메일을 넣되 변경 이력 · 조건 변경 요청 · 화면 확정과 겹치는 것은 뺀다', async () => {
  const {
    deriveAlerts
  } = await import("../../stores/inbox.js");
  const base = {
    tone: 'info',
    detail: '',
    at: '2026-12-02 10:00',
    by: '-',
    from: '-',
    fromAddr: '-',
    body: '',
    attachments: [],
    decisionId: null,
    incidentId: null,
    serverStatus: 'NEW',
    action: {
      tab: 'ops'
    }
  };
  const serverAlerts = [{
    ...base,
    id: 'srv:1',
    channel: 'eta',
    title: 'ETA 변경'
  }, {
    ...base,
    id: 'srv:2',
    channel: 'incident',
    title: '[설비 고장] 요청',
    incidentId: 7
  }, {
    ...base,
    id: 'srv:3',
    channel: 'plan',
    title: '접안 계획 v1 확정, 후보 A'
  }, {
    ...base,
    id: 'srv:4',
    channel: 'plan',
    title: '[통보] 접안 계획 v1 확정, 5부두 일정',
    attachments: [{
      name: '전체확정일정_v1.xlsx',
      kind: 'xlsx'
    }],
    decisionId: 9
  }, {
    ...base,
    id: 'srv:5',
    channel: 'plan',
    title: '메모에서 언급됨'
  }];
  const ws = {
    plans: [{
      no: 1,
      serverDecisionId: 9,
      label: '후보 A',
      reason: '',
      placements: [],
      at: '-',
      who: '-',
      cancelled: false
    }],
    sent: [],
    log: [],
    history: {}
  };
  const out = deriveAlerts({
    ws,
    roleId: 'user',
    userAddr: null,
    scenarioId: null,
    scen: {
      incidents: [{
        serverId: 7
      }]
    },
    serverAlerts
  });
  const ids = out.map(a => a.id);
  assert.deepEqual(['srv:1', 'srv:2', 'srv:3'].filter(id => ids.includes(id)), []);
  assert.equal(out.find(a => a.id === 'srv:4').planNo, 1);
  assert.ok(ids.includes('srv:5'));
  assert.ok(ids.includes('plan:1')); // 화면 확정 기록의 메일은 그대로
});
test('후보 탱크를 병렬로 읽고 응답 순서와 무관하게 A/B/C를 유지한다', async () => {
  const {
    loadRunResult
  } = await import("../../api/planning.js");
  const originalFetch = globalThis.fetch;
  const waiting = [];
  let allStarted;
  const started = new Promise(resolve => {
    allStarted = resolve;
  });
  const signal = new AbortController().signal;
  const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status
  });
  globalThis.fetch = async (url, opts) => {
    assert.equal(opts.signal, signal);
    if (url.endsWith('/candidates')) return json({
      candidates: ['A', 'B', 'C'].map(key => ({
        key,
        totalDemurrageCents: 0,
        vessels: []
      }))
    });
    if (url.endsWith('/risks')) return json({
      candidates: []
    });
    return new Promise(resolve => {
      waiting.push({
        url,
        resolve
      });
      if (waiting.length === 3) allStarted();
    });
  };
  let timer;
  try {
    const result = loadRunResult(1, {
      tanks: [],
      params: {},
      days: 3,
      request: {
        start: '2025-11-09T09:00:00+09:00',
        requirements: []
      }
    }, signal);
    await Promise.race([started, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('탱크 3건이 함께 시작되지 않음')), 2000);
    })]);
    for (const w of [...waiting].reverse()) w.resolve(w.url.includes('/B/') ? json({
      detail: '실패'
    }, 500) : json({
      items: [{
        tank: w.url.split('/').at(-2),
        levelsTons: []
      }]
    }));
    const {
      sims
    } = await result;
    assert.deepEqual(sims.map(s => s.id), ['A', 'B', 'C']);
    assert.equal(sims[0].tanks[0].tank, 'A');
    assert.deepEqual(sims[1].tanks, []); // 일부 탱크 조회 실패의 기존 대체 동작
    assert.equal(sims[2].tanks[0].tank, 'C');
  } finally {
    clearTimeout(timer);
    waiting.forEach(w => w.resolve(json({
      items: []
    })));
    globalThis.fetch = originalFetch;
  }
});

test('계산 도중 오류로 후보 행이 없는 자리는 「계산 오류」와 단계 사유로, 아직 계산 중인 자리는 빼고 알린다', async () => {
  const { loadRunResult } = await import("../../api/planning.js");
  const originalFetch = globalThis.fetch;
  const json = data => new Response(JSON.stringify(data));
  globalThis.fetch = async url => url.endsWith('/candidates') ? json({ candidates: ['A', 'C'].map(key => ({ key, totalDemurrageCents: 0, vessels: [] })) })
    : url.endsWith('/risks') ? json({ candidates: [] }) : json({ items: [] });
  const scen = { tanks: [], params: {}, days: 3, request: { start: '2025-11-09T09:00:00+09:00', requirements: [] } };
  const detail = '예상하지 못한 오류로 실패했습니다. 서버 로그를 확인해 주세요.';
  try {
    const failed = await loadRunResult(70, scen, undefined, {
      status: 'PARTIAL',
      candidates: [{ key: 'A', status: 'DONE' }, { key: 'B', status: 'FAILED' }, { key: 'C', status: 'DONE' }],
      steps: [{ name: 'SOLVE_A', status: 'SUCCEEDED' }, { name: 'SOLVE_B', status: 'FAILED', detail }, { name: 'SOLVE_C', status: 'SUCCEEDED' }]
    });
    assert.deepEqual(failed.sims.map(s => s.id), ['A', 'C']);
    assert.deepEqual(failed.availability.map(x => [x.slot, x.available, x.reason ?? null]), [['A', true, null], ['B', false, 'error'], ['C', true, null]]);
    assert.equal(failed.availability[1].error, detail);
    const running = await loadRunResult(70, scen, undefined, { status: 'RUNNING', candidates: [{ key: 'A', status: 'DONE' }, { key: 'B', status: 'SOLVING' }, { key: 'C', status: 'PENDING' }], steps: [] });
    assert.deepEqual(running.availability.map(x => x.slot), ['A', 'C']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('확정 일정 기준 시각은 스케줄러 기준 시각(planAt), 확정이 없으면 null', async () => {
  const { scheduleBase } = await import('../../api/planning.js')
  assert.equal(scheduleBase({ confirmed: false, vessels: [] }), null)
  assert.equal(scheduleBase({ confirmed: true, vessels: [] }), null)
  assert.equal(scheduleBase(null), null)
  // 서버가 확정의 스케줄러 기준 시각을 주면 그 시각이 먼저다
  assert.equal(scheduleBase({ confirmed: true, planAt: '2025-03-04T00:00:00+09:00', vessels: [{ etb: '2025-03-04T13:00:00+09:00' }] }), '2025-03-04T00:00:00+09:00')
})

test('지불 담당 받은메일함은 서버 알림(계약 값이 바뀜)만 보이고, 청구 링크를 잇는다', async () => {
  const {
    deriveAlerts
  } = await import("../../stores/inbox.js");
  const alert = {
    id: 'srv:9', channel: 'contract', tone: 'warn', title: '[계약 값이 바뀜] 청구 CLM-0002', detail: '', at: '2026-12-05 10:00',
    by: 'D-MIN', from: 'D-MIN', fromAddr: 'noreply@d-min.example.com', body: '', attachments: [], decisionId: null, incidentId: null,
    serverStatus: 'NEW', action: { tab: 'claim', claimId: 'CLM-0002' }
  };
  const ws = { plans: [{ no: 1, serverDecisionId: 3, label: 'A', reason: '', placements: [], at: '-', who: '-', cancelled: false }], sent: [], log: [], history: {} };
  const out = deriveAlerts({ ws, roleId: 'payer', userAddr: null, scenarioId: null, scen: null, serverAlerts: [alert] });
  assert.equal(out.length, 1);
  assert.equal(out[0].subject, '[계약 값이 바뀜] 청구 CLM-0002');
  assert.deepEqual(out[0].action, { tab: 'claim', claimId: 'CLM-0002' });
});

test('선주 청구 메일(OWNER_MAIL)은 지불 담당 받은메일함에 선주가 보낸 그대로 들어오고, 첨부 원본 주소 · 메일 번호를 잇는다', async () => {
  const { loadAlerts } = await import('../../api/planning.js')
  const { deriveAlerts } = await import('../../stores/inbox.js')
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    items: [{
      id: 21, channel: 'CLAIM', tone: 'INFO', subject: '[선주 청구] SYN PLANNER', detail: '첨부 1개', body: '첨부와 같이 청구합니다.',
      sender: { name: 'SYN Shipping', address: 'claims@syn.example.com' },
      attachments: [{ kind: 'claim-mail', name: 'SYN-CLAIM-699.txt', url: '/api/claims/mails/7/files/0' }],
      link: { type: 'OWNER_MAIL', id: 7 }, status: 'NEW', createdAt: '2026-12-07T10:00:00+09:00'
    }],
    nextCursor: null
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  try {
    const alerts = await loadAlerts()
    assert.equal(alerts[0].channel, 'claim')
    assert.deepEqual(alerts[0].action, { tab: 'claims', ownerMailId: 7 })
    assert.equal(alerts[0].attachments[0].url, '/api/claims/mails/7/files/0')
    const ws = { plans: [], sent: [], log: [], history: {} }
    const out = deriveAlerts({ ws, roleId: 'payer', userAddr: null, scenarioId: null, scen: null, serverAlerts: alerts })
    assert.equal(out[0].from, 'SYN Shipping')
    assert.equal(out[0].fromAddr, 'claims@syn.example.com')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('선주 회신(OWNER_MAIL + claimNo)은 그 청구로 가고, 같은 메일을 새 청구로도 접수할 수 있다', async () => {
  const { loadAlerts } = await import('../../api/planning.js')
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    items: [{
      id: 22, channel: 'CLAIM', tone: 'INFO', subject: '[선주 회신] Re: Demurrage', detail: '청구 CLM-2026-0005에 …', body: 'We revise.',
      sender: { name: 'SYN Shipping', address: 'claims@syn.example.com' }, attachments: [],
      link: { type: 'OWNER_MAIL', id: 8, claimNo: 'CLM-2026-0005' }, status: 'NEW', createdAt: '2026-12-08T10:00:00+09:00'
    }],
    nextCursor: null
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  try {
    const alerts = await loadAlerts()
    assert.deepEqual(alerts[0].action, { tab: 'claim', claimId: 'CLM-2026-0005', ownerMailId: 8 })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('받은메일함의 서버 메일은 최신이 맨 위(서버가 최신순으로 줌, 뒤집지 않음)', async () => {
  const { deriveAlerts } = await import('../../stores/inbox.js')
  const mail = (id, at) => ({
    id, channel: 'claim', tone: 'info', title: `메일 ${id}`, detail: '', at, by: '-', from: '-', fromAddr: '-', body: '',
    attachments: [], decisionId: null, incidentId: null, serverStatus: 'NEW', action: { tab: 'claims', ownerMailId: 1 }
  })
  const serverAlerts = [mail('srv:3', '2026-12-09 11:00'), mail('srv:2', '2026-12-09 10:00'), mail('srv:1', '2026-12-09 09:00')]
  const ws = { plans: [], sent: [], log: [], history: {} }
  const payer = deriveAlerts({ ws, roleId: 'payer', userAddr: null, scenarioId: null, scen: null, serverAlerts })
  assert.deepEqual(payer.map(a => a.id), ['srv:3', 'srv:2', 'srv:1'])
  const user = deriveAlerts({ ws, roleId: 'user', userAddr: null, scenarioId: null, scen: null, serverAlerts })
  assert.deepEqual(user.filter(a => a.id.startsWith('srv:')).map(a => a.id), ['srv:3', 'srv:2', 'srv:1'])
})

test('받은메일함 메일 지우기는 서버 DELETE /alerts/{id}', async () => {
  const { deleteAlert } = await import('../../api/planning.js')
  const originalFetch = globalThis.fetch
  const hadDocument = 'document' in globalThis
  const originalDocument = globalThis.document
  globalThis.document = { cookie: 'XSRF-TOKEN=t' }
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push([String(url), init?.method])
    return new Response(null, { status: 204 })
  }
  try {
    await deleteAlert(9)
    assert.equal(calls.length, 1)
    assert.match(calls[0][0], /\/alerts\/9$/)
    assert.equal(calls[0][1], 'DELETE')
  } finally {
    globalThis.fetch = originalFetch
    if (hadDocument) globalThis.document = originalDocument
    else delete globalThis.document
  }
})
