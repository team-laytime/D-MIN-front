// 체선료 청구 검토 API 층. 화면은 이 파일의 함수만 부른다. 빌드 때 VITE_CLAIM_CONTRACT_API=server면 각 함수가 서버(serverClaim.js)를 부르고,
// 아니면(기본) 아래 가짜 서버(목업)를 쓴다(D-MIN-server docs/onboarding/domains-claim-contract.md · docs/integration/claim-wrapper-api.md).
import { CLAIM_CONTRACT_SERVER as SERVER } from "./client.js";
import * as server from "./serverClaim.js";
import { ACTIONS, REQUIRED_DOCS, byPriority, lastLive, applyEdits as rerun, detectDoc, itemsOf, pipelineOf, scenarioKey, workflowOf } from "../utils/demurrage.js";
import FORM_STATS from "../mock/demurrage/forms/stats.json";
import WORKFLOW from "../mock/demurrage/workflow.json";
import HISTORY from "../mock/demurrage/history.json";
const MOCK = Object.values(import.meta.glob('../mock/demurrage/SYN-*.json', {
  eager: true,
  import: 'default'
}));
// 올리면 붙는 미리 만든 결과: 새 청구(SYN-CLAIM-820) · SOF를 받은 뒤의 청구(SYN-CLAIM-802-sof)
const POOL = Object.fromEntries(Object.entries(import.meta.glob('../mock/demurrage/pool/*.json', {
  eager: true,
  import: 'default'
})).map(([p, v]) => [p.split('/').pop().replace('.json', ''), v]));
const EXTRACT_MS = 1800;
const LATENCY = 250;
const wait = v => new Promise(ok => setTimeout(() => ok(structuredClone(v)), LATENCY));
const fail = msg => new Promise((_, no) => setTimeout(() => no(new Error(msg)), LATENCY));

// 시연 시계: 계약 화면과 같이 상단 기준 시각(2025-11-09 09:00 KST)에서 화면을 연 뒤 흐른 만큼
// 목업은 합성 청구에 맞춘 기준 시각(2025-11-09)에서 흐르고, 서버 모드는 실제 지금이다(오늘 접수한 청구가 현황 기본 기간에 들게)
const OPENED = Date.now();
const T0 = SERVER ? OPENED : Date.parse('2025-11-09T09:00:00+09:00');
export const nowIso = () => `${new Date(T0 + Date.now() - OPENED + 9 * 3600e3).toISOString().slice(0, 19)}+09:00`;
let db;
let gen = 0; // 시연 초기화 횟수: 초기화 전에 시작한 「추출 중」이 끝나도 새 저장소에 붙지 않게
/** 가짜 서버 저장소를 처음으로(시연 초기화) */
export function resetMock() {
  gen++;
  // form: 사람이 고른 양식(undefined = 엔진이 맞춘 그대로, 'new' = 새 양식, 'F0002' 등), finished: 검토를 끝낸 기록(record_review를 부른 것)
  db = {
    claims: Object.fromEntries(MOCK.map(({
      seed_edits,
      items_real,
      ...run
    }) => [run.claim_id, {
      original: run,
      edits: seed_edits ?? [],
      scenarios: [],
      documents: run.documents,
      form: undefined,
      finished: null,
      events: structuredClone(WORKFLOW[run.claim_id] ?? [])
    }])),
    receipts: [],
    seq: 0,
    forms: structuredClone(FORM_STATS)
  };
  emit();
}
// 바뀜 알림(목업 전용): 「추출 중」이 끝나면 화면이 다시 불러온다. 서버가 붙으면 GET /receipts 폴링이나 SSE로 바꾼다.
const listeners = new Set();
const emit = () => listeners.forEach(l => l());
export const onChange = fn => {
  if (SERVER) return server.onChange(fn);
  listeners.add(fn);
  return () => listeners.delete(fn);
};
resetMock();

// 사람이 고른 양식으로 다시 추출한 결과(목업은 미리 만든 form_alts). 추출이 같은 양식이면 form 칸만 바꾼다(엔진 꼴: 고르면 score null, 후보는 그대로)
function withForm(o, form) {
  if (form === undefined || !o.extract) return o;
  const alt = o.form_alts?.[form];
  if (alt) return {
    ...o,
    ...alt
  };
  // 처음 맞춘 양식을 다시 고르면 같은 기억으로 같은 추출(memory_used 그대로), 다른 양식이면 기억이 없어 추출이 같은 경우만 여기로 온다
  const same = form === o.extract.form?.id;
  return {
    ...o,
    extract: {
      ...o.extract,
      form: {
        id: form === 'new' ? null : form,
        score: null,
        candidates: o.extract.form?.candidates ?? [],
        memory_used: same ? o.extract.form.memory_used : []
      }
    }
  };
}
function current(id) {
  const c = db.claims[id];
  if (!c) return null;
  const o = withForm(c.original, c.form);
  // form_docs: 양식별로 검토를 끝낸 문서 수(form_stats의 docs)
  const extra = {
    documents: c.documents,
    finished: c.finished,
    workflow: {
      ...workflowOf(c.events),
      events: c.events
    },
    form_docs: Object.fromEntries(Object.entries(db.forms).map(([k, v]) => [k, v.docs]))
  };
  if (!o.extract) return {
    ...o,
    ...extra,
    edits_log: []
  }; // 추출 전에 막힌 청구(서버 run_claim은 extract null)
  // 늘 원래 추출 + 고치기 목록 전체로(고친 추출을 다음 rerun에 다시 넣지 않는다 — 확인 기록이 줄 번호로 엉뚱한 줄을 가릴 수 있다)
  const {
    extract,
    log
  } = rerun(o.extract, c.edits);
  // 고친 것이 있으면 추출 사유 · 근거 없는 값 막기를 고친 추출로 다시(서버 rerun처럼). 대조 결과는 그대로
  const pipeline = log.some(l => l.applied) ? pipelineOf(o.pipeline, extract) : o.pipeline;
  return {
    ...o,
    ...extra,
    extract,
    pipeline,
    edits_log: log
  };
}
const has = id => Boolean(db.claims[id]);

/** GET /claims */
export function listClaims() {
  if (SERVER) return server.listClaims();
  return wait(Object.keys(db.claims).map(id => {
    const r = current(id);
    const rc = r.reconcile;
    return {
      claim_id: id,
      synthetic: r.synthetic,
      vessel: r.vessel,
      owner: r.owner,
      port: r.extract.port,
      port_tz: r.extract.port_tz,
      received_at: r.received_at,
      cp_ref: r.cp_ref,
      // 대조 불가면 reconcile에 금액이 없다 → 청구액은 추출한 합계 칸에서
      stage: r.workflow.stage,
      status: rc.status,
      claimed_cents: rc.claimed?.amount_cents ?? r.extract?.claim_totals?.amount_cents ?? null,
      recalculated_cents: rc.recalculated?.amount_cents ?? null,
      diff_cents: rc.total_diff_cents ?? null,
      items: itemsOf(r).length,
      docs_missing: REQUIRED_DOCS.filter(k => !r.documents.some(d => d.kind === k))
    };
  }).concat(HISTORY.map(archivedRow)).sort(byPriority));
}
// 지난 청구(완료 · 보류 · 오래된 협상): 목업에는 요약만 있다(청구 내역 · 시나리오 · 의견서 원본 없음) → 검토 화면은 읽기 전용 요약
// shortcut: 지난 청구 45건의 전체 run을 넣으면 화면 데이터가 수 MB라 요약만 둔다. 서버가 붙으면 GET /claims/{id}/run이 보관된 run을 준다
const ARCHIVE = Object.fromEntries(HISTORY.map(h => [h.claim_id, h]));
function archivedRow(h) {
  return {
    claim_id: h.claim_id,
    synthetic: h.synthetic,
    vessel: h.vessel,
    owner: h.owner,
    port: h.port,
    port_tz: null,
    received_at: h.received_at,
    stage: h.stage,
    status: h.status,
    claimed_cents: h.claimed_cents,
    recalculated_cents: h.recalculated_cents,
    diff_cents: h.claimed_cents - h.recalculated_cents,
    items: null,
    docs_missing: [],
    archived: true
  };
}
// 지난 청구의 처리 기록: 날짜가 있는 것만(접수 · 보류 · 합의 · 지급)
const archivedEvents = h => [{
  action: 'receive',
  at: h.received_at
}, ...(h.hold_at ? [{
  action: 'hold',
  at: h.hold_at,
  note: h.hold_note
}] : []), ...(h.agreed_at ? [{
  action: 'agree',
  at: h.agreed_at,
  amount_cents: h.agreed_cents
}] : []), ...(h.paid_at ? [{
  action: 'pay',
  at: h.paid_at,
  amount_cents: h.paid_cents
}] : [])];
/** GET /claims/{id}/run → Run(+edits_log) */
export const getRun = id => SERVER ? server.getRun(id) : has(id) ? wait(current(id)) : ARCHIVE[id] ? wait({
  archived: true,
  ...ARCHIVE[id],
  events: archivedEvents(ARCHIVE[id])
}) : fail('청구를 찾지 못함');
/** GET /claims/{id}/items → Item[] (중요한 순서) */
export const getItems = id => SERVER ? server.getItems(id) : has(id) ? wait(itemsOf(current(id))) : ARCHIVE[id] ? wait([]) : fail('청구를 찾지 못함');
/** GET /claims/{id}/edits */
export const getEdits = id => SERVER ? server.getEdits(id) : has(id) ? wait(current(id).edits_log) : fail('청구를 찾지 못함');
/**
 * POST /claims/{id}/edits: 고치기를 목록 끝에 붙이고(by · at은 서버가 채움) 원래 추출 + 전체 목록으로 다시 부른다.
 * @returns {Promise<{ run: Run, results: EditLogEntry[] }>} results = 이번에 보낸 고치기의 결과
 */
export function applyEdits(id, edits, by) {
  if (SERVER) return server.applyEdits(id, edits);
  if (!has(id)) return fail('청구를 찾지 못함');
  const at = nowIso();
  const n = db.claims[id].edits.length;
  db.claims[id].edits.push(...edits.map(e => ({
    ...e,
    by,
    at
  })));
  const run = current(id);
  return wait({
    run,
    results: run.edits_log.slice(n)
  });
}
/**
 * POST /claims/{id}/form { form_id }: 양식을 바꿔 다시 추출한다(서버는 extract(..., form_store, form_id)).
 * form_id = 'F0002' 등(그 양식으로) · 'new'(맞추지 않고 기억 없이 — 엔진 NEW_FORM) · null(엔진이 다시 맞춤).

 * 줄 id가 달라지므로 그때까지의 고치기는 버린다(화면이 먼저 경고). 끝낸 검토 기록은 다시 끝내야 한다.
 * @returns {Promise<{ run: Run, dropped: number }>}
 */
export function chooseForm(id, formId) {
  if (SERVER) return server.chooseForm(id, formId);
  if (!has(id)) return fail('청구를 찾지 못함');
  const c = db.claims[id];
  const dropped = c.edits.length;
  c.form = formId ?? undefined;
  c.edits = [];
  if (c.finished) c.finished = {
    ...c.finished,
    stale: true
  }; // 끝낸 기록은 다시 끝내야 새 양식으로 옮겨 간다(엔진이 앞 양식에서 이 문서를 뺌)
  return new Promise(ok => setTimeout(() => ok({
    run: structuredClone(current(id)),
    dropped
  }), EXTRACT_MS));
}
/**
 * POST /claims/{id}/finish: 검토를 끝낸다 → 서버가 form_memory.record_review(data/forms, {claim_id, form_id, finished_at, pages, extract: 처음 추출, edits: 고치기 전체, fingerprint})를 부른다.
 * 같은 청구로 다시 부르면 앞 기록을 바꿔 넣는다(두 번 세지 않음). 반환은 숫자 · form_id만. 막는 이유가 남아 있으면 끝내지 않는다(화면 규칙).
 */
export function finishReview(id, by) {
  if (SERVER) return server.finishReview(id);
  if (!has(id)) return fail('청구를 찾지 못함');
  const run = current(id);
  if (!run.extract) return fail('추출 결과가 없어 검토를 끝낼 수 없음');
  if (run.pipeline.blockers.length) return fail('막는 이유가 남아 있어 검토를 끝낼 수 없음');
  const c = db.claims[id];
  const prev = c.finished?.form_id;
  // 새 양식이면 다음 일련번호(엔진 add_fingerprint와 같은 F + 네 자리). shortcut: 목업은 기억 항목 수를 셀 수 없어 문서 수만 바꾼다
  const fid = run.extract.form?.id ?? c.newForm ?? `F${String(Math.max(0, ...Object.keys(db.forms).map(k => Number(k.slice(1)))) + 1).padStart(4, '0')}`;
  if (!run.extract.form?.id) c.newForm = fid;
  if (prev && prev !== fid) db.forms[prev].docs--;
  if (prev !== fid) db.forms[fid] = {
    ...(db.forms[fid] ?? {
      docs: 0
    }),
    docs: (db.forms[fid]?.docs ?? 0) + 1
  };
  c.finished = {
    at: nowIso(),
    by,
    form_id: fid,
    edits: c.edits.length
  };
  emit();
  return wait({
    form_id: fid,
    docs: db.forms[fid].docs
  });
}
/**
 * POST /claims/{id}/workflow { action, amount_cents?, note? }: 처리 단계 기록(덧붙이기만). 서버가 by · at을 채운다.
 * 단계에 맞지 않는 동작 · 금액 없는 금액 동작은 거절. 「선주에게 의견 보냄」은 검토를 끝낸 뒤에만(검토 끝내기 = 양식 기억 기록).
 */
export function workflowAction(id, action, {
  amount_cents,
  note,
  mail,
  owner_mail_id,
  choices
} = {}, by) {
  if (SERVER) return server.workflowAction(id, action, {
    amount_cents,
    note,
    mail,
    owner_mail_id,
    choices
  });
  if (!has(id)) return fail('청구를 찾지 못함');
  const c = db.claims[id];
  const a = ACTIONS[action];
  const w = workflowOf(c.events);
  if (!a || !a.from.includes(w.stage)) return fail('지금 단계에서 할 수 없는 동작');
  if (a.amount && !(action === 'counter' && amount_cents == null) && !(Number.isInteger(amount_cents) && amount_cents >= 0)) return fail('금액을 넣어 주세요');
  if (action === 'offer' && w.stage === 'reviewing' && (!c.finished || c.finished.stale)) return fail('검토를 끝낸 뒤에 의견을 보낼 수 있음');
  c.events = [...c.events, {
    action,
    at: nowIso(),
    by,
    ...(a.amount ? {
      amount_cents
    } : {}),
    ...(note ? {
      note
    } : {}),
    // 목업에는 받은 선주 메일이 없어 보낸 메일만 남는다
    ...(mail ? {
      mail
    } : {})
  }];
  emit();
  return wait(current(id));
}
/**
 * POST /claims/{id}/workflow/void { note }: 마지막 기록 정정 — 지우지 않고 {action: 'void', ref: 순번, note}를 덧붙인다(사유 필수).
 */
export function voidLast(id, note, by) {
  if (SERVER) return server.voidLast(id, note);
  if (!has(id)) return fail('청구를 찾지 못함');
  const c = db.claims[id];
  const ref = lastLive(c.events);
  if (ref < 0) return fail('취소할 기록이 없음');
  if (!note?.trim()) return fail('취소 사유를 넣어 주세요');
  c.events = [...c.events, {
    action: 'void',
    ref,
    at: nowIso(),
    by,
    note: note.trim()
  }];
  emit();
  return wait(current(id));
}
/**
 * GET /dashboard/claims: 체선료 현황용 청구 요약(지난 청구 + 지금 청구). 금액 · 날짜만 — 원문 · 인용 없음.
 * row = { claim_id, synthetic, vessel, owner, port, received_at, claimed_cents, recalculated_cents, issues, stage, agreed_cents, agreed_at, paid_cents, paid_at }
 */
export function dashboardRows() {
  if (SERVER) return server.dashboardRows();
  const live = Object.keys(db.claims).map(id => {
    const r = current(id);
    const rc = r.reconcile;
    const w = r.workflow;
    return {
      claim_id: id,
      synthetic: r.synthetic,
      vessel: r.vessel,
      owner: r.owner,
      port: r.extract?.port ?? null,
      received_at: r.received_at,
      claimed_cents: rc.claimed?.amount_cents ?? r.extract?.claim_totals?.amount_cents ?? null,
      recalculated_cents: rc.recalculated?.amount_cents ?? null,
      issues: (rc.findings ?? []).map(f => f.type),
      stage: w.stage,
      agreed_cents: w.agreed_cents,
      agreed_at: w.agreed_at,
      paid_cents: w.paid_cents,
      paid_at: w.paid_at
    };
  });
  return wait([...HISTORY, ...live]);
}
/** GET /forms/stats → { [form_id]: { docs, edits_first, edits_later, items, trusted, dropped, not_learned } } (엔진 form_stats, 숫자만) */
export const formStats = () => SERVER ? server.formStats() : wait(db.forms);
// 청구 ↔ SOF · 계약 짝(CLAIM-19 · 20)은 서버 모드에만 있다. 목업 화면은 버튼을 보이지 않는다
const SERVER_ONLY = '서버 모드에서만 됩니다';
export const getPairing = id => SERVER ? server.getPairing(id) : fail(SERVER_ONLY);
// 의견 메일 AI 초안(서버 모드에서만). 목업에는 없어 null → 화면은 「AI 초안」 버튼을 그리지 않는다
export const requestMailDraft = SERVER ? server.requestMailDraft : null;
// 지급 결정 메모의 문단 · 남은 위험(서버 모드에서만). 목업은 null → 경과 · 확인 줄만 보인다
export const requestDecisionMemo = SERVER ? server.requestDecisionMemo : null;
export const getDecisionMemo = SERVER ? server.getDecisionMemo : null;
// 회신 메일의 달러 금액(서버 모드에서만). 목업은 null → 역제안 칸은 비어 있고 직접 넣는다
export const ownerMailAmounts = SERVER ? server.ownerMailAmounts : null;
export const choosePairing = (id, pick) => SERVER ? server.choosePairing(id, pick) : fail(SERVER_ONLY);
export const refreshTerms = (id, note) => SERVER ? server.refreshTerms(id, note) : fail(SERVER_ONLY);
// 협상 준비 다시 시도(서버 모드에서만). 목업은 null → 버튼을 그리지 않는다
export const restartNegotiationPrep = SERVER ? server.restartNegotiationPrep : null;
export const restartBriefing = id => SERVER ? server.restartBriefing(id) : fail(SERVER_ONLY);
/** POST /claims/{id}/scenarios */
export function runScenario(id, choices) {
  if (SERVER) return server.runScenario(id, choices);
  if (!has(id)) return fail('청구를 찾지 못함');
  const sc = withForm(db.claims[id].original, db.claims[id].form).scenarios;
  const hit = sc[scenarioKey(choices)] ?? {
    ...sc['|'],
    notes: [`목업에 없는 조합: ${scenarioKey(choices)}`]
  };
  return wait({
    ...hit,
    choices
  }); // 서버처럼 받은 조합을 그대로 돌려준다(대조 불가 건은 미리 계산할 때 빈 조합이었다)
}
/** GET /claims/{id}/scenarios/saved → [{name, choices, by, at}] */
export const listScenarios = id => SERVER ? server.listScenarios(id) : has(id) ? wait(db.claims[id].scenarios) : fail('청구를 찾지 못함');
/** PUT /claims/{id}/scenarios/saved: 같은 이름이면 바꾼다. choices = null이면 그 이름을 지운다 */
export function saveScenario(id, name, choices, by) {
  if (SERVER) return server.saveScenario(id, name, choices);
  if (!has(id)) return fail('청구를 찾지 못함');
  const rest = db.claims[id].scenarios.filter(s => s.name !== name);
  db.claims[id].scenarios = choices ? [...rest, {
    name,
    choices,
    by,
    at: nowIso()
  }] : rest;
  return wait(db.claims[id].scenarios);
}

/**
 * POST /claims/receive: 선주 메일 · 파일을 받는다. 받은 건마다 접수(receipt)가 생기고, 「추출 중」 뒤 서버가 종류를 판정해
 *   청구서 · laytime 계산서 → 새 청구(이미 있는 청구면 그 청구에 붙임), SOF · NOR · 항의서 → 선박명 · 청구 번호로 찾은 청구에 붙임.
 * items = [{ name, size?, text? }] (파일이면 name · size, 붙여 넣은 메일이면 text), target = { claimId, kind } (청구 검토의 「올리기」)
 * 목업은 파일 내용을 읽지 않고 파일 이름(붙여 넣기는 본문)으로 판정해 미리 만든 결과(POOL)를 붙인다.
 */
export function receive(items, by, target = null) {
  if (SERVER) return server.receive(items, by, target);
  const at = nowIso();
  const made = items.map(({
    name,
    size,
    text
  }) => {
    const form = text != null ? 'paste' : name.toLowerCase().split('.').pop() === 'eml' ? 'eml' : name.toLowerCase().endsWith('.txt') ? 'txt' : 'pdf';
    const title = text != null ? text.trim().split('\n')[0].slice(0, 80) : name;
    const key = text != null ? `paste:${text.trim()}` : name;
    // shortcut: 파일 이름이 같으면 중복으로 본다. 서버가 붙으면 내용 해시로 본다.
    const dup = db.receipts.some(r => r.status !== 'error' && r.key === key) || Object.values(db.claims).some(c => c.documents.some(d => d.name === name));
    const empty = text != null ? !text.trim() : size === 0;
    const r = {
      no: ++db.seq,
      name: title,
      key,
      form,
      at,
      by,
      status: 'extracting',
      kind: target?.kind ?? null,
      claimId: target?.claimId ?? null,
      result: null,
      error: null
    };
    if (dup || empty) Object.assign(r, {
      status: 'error',
      error: dup ? 'duplicate' : 'empty'
    });
    db.receipts.push(r);
    if (r.status === 'extracting') {
      const g = gen;
      setTimeout(() => {
        if (g === gen) {
          settle(r, text ?? name);
          emit();
        }
      }, EXTRACT_MS);
    }
    return r;
  });
  emit();
  return wait(made);
}

// 어느 청구 서류인가: 청구 번호 · SOF 번호 · 선박명 끝 낱말이 이름(본문)에 있으면
const vesselIn = probe => Object.values(db.claims).find(({
  original: o
}) => [o.claim_id, o.sof_ref, o.vessel?.split(' ').pop()].some(k => k && probe.includes(k.toUpperCase())));
function settle(r, probe) {
  const P = probe.toUpperCase();
  const kind = r.kind ?? detectDoc(probe);
  if (!kind) return Object.assign(r, {
    status: 'error',
    error: 'kind'
  });
  const doc = {
    kind,
    name: r.form === 'paste' ? `메일 본문: ${r.name}` : r.name,
    at: r.at,
    by: r.by
  };
  const found = r.claimId ? db.claims[r.claimId] : vesselIn(P);
  if (kind === 'invoice') {
    if (found) {
      found.documents = [...found.documents, doc];
      return Object.assign(r, {
        status: 'done',
        kind,
        claimId: found.original.claim_id,
        result: 'attached'
      });
    }
    // 새 청구: 미리 만든 결과 중 선박명이 맞는 것, 없으면 아직 안 쓴 첫 결과
    const free = Object.entries(POOL).filter(([k, v]) => !k.endsWith('-sof') && !db.claims[v.claim_id]);
    const hit = free.find(([, v]) => P.includes(v.vessel.split(' ').pop())) ?? free[0];
    if (!hit) return Object.assign(r, {
      status: 'error',
      error: 'pool',
      kind
    });
    const run = {
      ...structuredClone(hit[1]),
      received_at: r.at
    };
    // 메일(eml · 붙여 넣기)은 첨부가 다 같이 온 것으로, 파일 하나면 그 파일만 받은 것으로 본다
    const documents = r.form === 'eml' || r.form === 'paste' ? run.documents.map(d => ({
      ...d,
      at: r.at,
      by: r.by
    })) : [doc];
    db.claims[run.claim_id] = {
      original: run,
      edits: [],
      scenarios: [],
      documents,
      form: undefined,
      finished: null,
      events: []
    };
    return Object.assign(r, {
      status: 'done',
      kind,
      claimId: run.claim_id,
      result: 'new'
    });
  }
  if (!found) return Object.assign(r, {
    status: 'error',
    error: 'nomatch',
    kind
  });
  const id = found.original.claim_id;
  found.documents = [...found.documents.filter(d => !(d.kind === kind && r.claimId)), doc];
  // SOF가 없어 막혀 있던 청구는 SOF를 받으면 서버가 다시 대조한다 → 미리 만든 대조 결과로 바꾼다(고친 기록은 그대로)
  if (kind === 'sof' && POOL[`${id}-sof`]) found.original = {
    ...structuredClone(POOL[`${id}-sof`]),
    received_at: found.original.received_at
  };
  return Object.assign(r, {
    status: 'done',
    kind,
    claimId: id,
    result: 'attached'
  });
}
/** GET /receipts (최근 받은 순) */
export const listReceipts = () => SERVER ? server.listReceipts() : wait([...db.receipts].reverse());
/** DELETE /receipts/{no}: 예외 접수 지우기 */
export function removeReceipt(no) {
  if (SERVER) return server.removeReceipt(no);
  db.receipts = db.receipts.filter(r => r.no !== no);
  emit();
  return wait(null);
}
// 원본 파일 · 쪽 그림 주소(serverClaim.claimDoc · cpDoc). 목업에는 원본 파일이 없어 null → 화면은 「원본 보기」를 숨긴다
export const claimDoc = SERVER ? server.claimDoc : () => null;
export const cpDoc = SERVER ? server.cpDoc : () => null;
