import { useSyncExternalStore } from "react";
import { decisionScope, saveCancellation, saveDecision, snapshotCandidate } from "../utils/precedentDecision.js";
// 12-02 로그인은 서버(lib/auth.js)가 한다. ROLES는 역할별 화면 설정(첫 화면 · 설명)이고, 이름 · 직함 · 팀은 서버 계정(ws.account)이 덮는다.
//   서버 역할 → 화면 역할: SCHEDULER → scheduler · VIEWER → user · CONTRACT → contract · PAYER → payer · ADMIN → admin(관리자 화면)
export const ROLES = {
  scheduler: {
    id: 'scheduler',
    name: '스케줄러',
    title: '선박 스케줄러',
    home: 'home',
    desc: '접안 계획 작성·비교·확정'
  },
  user: {
    id: 'user',
    name: '이용자',
    title: '일정 이용자',
    home: 'ops',
    desc: '확정된 접안 일정 조회'
  },
  // 11-26 계약 문서 담당: C/P · recap · 매매 확인서를 넣고 파서 추출값을 검토한다
  contract: {
    id: 'contract',
    name: '계약 담당',
    title: '계약 문서 담당',
    home: 'docs',
    desc: '계약 문서 등록, 추출값 검토'
  },
  // 11-27 체선료 지불 담당: 선주 체선료 청구를 우리 계산과 대조하고 협상한다(화면은 아직 lib/demurrageApi.js 가짜 API)
  payer: {
    id: 'payer',
    name: '지불 담당',
    title: '체선료 지불 담당',
    home: 'board',
    desc: '체선료 청구 검토, 협상'
  },
  // 12-02 시스템 관리자: 업무 메뉴 없이 관리자 화면만 연다
  admin: {
    id: 'admin',
    name: '관리자',
    title: '시스템 관리자',
    home: null,
    desc: '계정 신청 승인 · 계정 관리'
  }
};

// 왼쪽 레일 = 묶음. roles에 없는 계정에게는 어디에도 나오지 않는다. icon은 Blueprint 아이콘 이름.
export const NAV = [{
  key: 'DASHBOARD',
  label: '운영',
  roles: ['scheduler'],
  items: [{
    id: 'home',
    label: '운영 현황',
    icon: 'globe-network'
  }]
},
// 11-24 최최종: 알림함 → 메일함. 받은메일함은 현장·기상·시스템에서 온 메일, 보낸메일함은 보낸 확정 통보 메일.
{
  key: 'MAIL',
  label: '메일',
  // 12-05 지불 담당도: 「계약 값이 바뀜」 알림을 받고, 누르면 그 청구 검토로 간다
  // 12-07 계약 담당도: 스케줄러의 「계약 값 확인 요청」을 받고, 누르면 그 계약 거래로 간다
  roles: ['scheduler', 'user', 'payer', 'contract'],
  items: [{
    id: 'inbox',
    label: '메일함',
    icon: 'inbox'
  }]
},
// 11-20 피드백: REPORT 묶음 제목이 별도 탭처럼 보임 → 계획부터 메일까지 한 묶음, 번호로 순서를 보인다.
// 리스크 확인·확정은 후보 비교 화면에 합쳤다.
{
  key: 'BERTH PLANNING',
  label: '접안 계획 업무',
  roles: ['scheduler'],
  items: [{
    id: 'input',
    label: '계획 조건',
    icon: 'properties',
    no: 1
  }, {
    id: 'compare',
    label: '후보 비교·확정',
    icon: 'comparison',
    no: 2
  },
  // 11-24 최최종: 보고서 화면은 지우고 확정 통보 메일의 첨부(체선료 지불 부서)로만 남긴다.
  {
    id: 'mail',
    label: '확정 통보 메일',
    icon: 'envelope',
    no: 3
  }]
},
// 11-20 피드백: 계산 검증·활동 기록 화면은 뺀다(C).
{
  key: 'SCHEDULE',
  label: '일정',
  roles: ['user'],
  items: [{
    id: 'ops',
    label: '확정 접안 일정',
    icon: 'timeline-events'
  }]
}, {
  key: 'CONTRACT',
  label: '계약 문서 업무',
  roles: ['contract'],
  items: [{
    id: 'docs',
    label: '문서 등록',
    icon: 'document',
    no: 1
  }, {
    id: 'terms',
    label: '추출값 검토',
    icon: 'search-text',
    no: 2
  }]
}, {
  key: 'DEMURRAGE',
  label: '체선료 청구 업무',
  roles: ['payer'],
  items: [{
    id: 'board',
    label: '체선료 현황',
    icon: 'timeline-bar-chart',
    no: 1
  }, {
    id: 'claims',
    label: '청구 목록',
    icon: 'th-list',
    no: 2
  }, {
    id: 'claim',
    label: '청구 검토',
    icon: 'comparison',
    no: 3
  }]
}];
export const canUse = (roleId, group) => group.roles.includes(roleId);
export const groupOf = tab => NAV.find(g => g.items.some(i => i.id === tab));
export const itemOf = tab => NAV.flatMap(g => g.items).find(i => i.id === tab);
// 브라우저마다 로캘 시각 모양이 달라('14시 35분') 기록용 시각은 KST 'YYYY-MM-DD HH:MM:SS'로 고정한다.
export const nowText = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ');
const fresh = () => ({
  roleId: null,
  // 로그인 전
  account: null,
  // 서버 계정(lib/auth.js toAccount)
  plans: [],
  // 확정 이력 {no, candId, label, total, reason, appliedChanges, skippedChanges, checkedRisks, uncheckedRisks, at, who, version, placements, cancelled}
  log: [],
  // 활동 기록(추가만) {id, ts, at, who, roleTitle, kind, action, target, detail}
  history: {},
  // 대상별 변경 이력 `${scenarioId}:${vid|'env'}` → [{id, ts, at, who, field, label, from, to, logId}]
  notes: {},
  // 선박 메모 `${scenarioId}:${vid}` → [{id, ts, at, who, text}]
  inbox: {},
  // 받은 메일 상태 mailId → {status: 'read'|'applied'|'dismissed', at, who}
  sent: [] // 보낸 메일 {id, at, who, planNo, groupId, toName, to, subject, body, attachments, kind: 'notice'|'manual'}
});
let seq = 0;
const nextId = () => ++seq;

// 저장소 자체는 제자리에서 바뀌고, rev가 바뀌어야 React가 다시 그린다.
export const ws = fresh();
let rev = 0;
const listeners = new Set();
const emit = () => {
  rev++;
  for (const l of listeners) l();
};
const subscribe = l => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** 구독용 훅. 반환값 rev는 의존성 배열에 넣어 다시 계산할 때 쓴다. */
export const useWorkspace = () => useSyncExternalStore(subscribe, () => rev);

// 11-26 시연 초기화는 로그인은 그대로 두고 기록 · 입력만 지운다 (전에는 로그인까지 지워 로그인 화면으로 튕겼다)
export function resetWorkspace() {
  Object.assign(ws, {
    ...fresh(),
    roleId: ws.roleId,
    account: ws.account
  });
  emit();
}
/** 로그인한 서버 계정(lib/auth.js toAccount)을 둔다. null이면 로그아웃. */
export function setAccount(account) {
  if (account) {
    ws.roleId = account.roleId;
    ws.account = account;
    addLog('접속', '로그인', role().title);
  } else if (ws.roleId) {
    addLog('접속', '로그아웃', role().title);
    ws.roleId = null;
    ws.account = null;
    // 확정 기록은 앞 계정의 화면 시각 기준으로 만든 사본이다. 다음 계정은 서버 확정 일정을 제 기준으로 다시 받는다.
    ws.plans = [];
  }
  emit();
}

/** 서버 계정 없이 역할만으로 들어가기(단위 테스트용). 화면 로그인은 setAccount를 쓴다. */
export const setRole = roleId => setAccount(roleId ? {
  roleId
} : null);

/** 지금 계정: 역할 화면 설정 위에 서버 계정의 이름 · 직함 · 팀 · 담당 부두를 덮는다. */
export const role = () => {
  const base = ROLES[ws.roleId];
  if (!base) return undefined;
  const a = ws.account;
  return a ? {
    ...base,
    name: a.name ?? base.name,
    title: a.title ?? base.title,
    team: a.team,
    pierCodes: a.pierCodes,
    email: a.email,
    loginId: a.loginId
  } : base;
};
function addLog(kind, action, target, detail = '') {
  const r = role();
  const entry = {
    id: nextId(),
    ts: Date.now(),
    at: nowText(),
    who: r?.name ?? '-',
    roleTitle: r?.title ?? '-',
    kind,
    action,
    target,
    detail
  };
  ws.log.push(entry);
  return entry;
}
/** 화면에서 남기는 활동 기록. kind: 접속 | 입력 | 시나리오 | 리스크 | 보고서 | 메일 | 확정 | 메모 | 알림 */
export function logActivity(kind, action, target, detail = '') {
  addLog(kind, action, target, detail);
  emit();
}

// 같은 사람이 같은 칸을 1분 안에 연달아 고치면(날짜 입력처럼 한 번 고치는데 여러 번 바뀌는 경우) 한 건으로 묶는다.
const MERGE_MS = 60_000;
/** 입력 변경 한 건을 대상 변경 이력과 활동 기록에 남긴다. change: {key, field, label, targetName, from, to} */
export function recordChange(scenarioId, change) {
  const hkey = `${scenarioId}:${change.key}`;
  const list = ws.history[hkey] ??= [];
  const r = role();
  const last = list.at(-1);
  const detail = (from, to) => `${change.label}: ${from} → ${to}`;
  if (last && last.field === change.field && last.who === r?.name && Date.now() - last.ts < MERGE_MS) {
    last.to = change.to;
    last.ts = Date.now();
    last.at = nowText();
    const entry = ws.log.find(l => l.id === last.logId);
    if (entry) {
      entry.detail = detail(last.from, last.to);
      entry.ts = last.ts;
      entry.at = last.at;
    }
    if (last.from === last.to) {
      // 원래 값으로 돌아오면 바뀐 것이 없으므로 기록을 지운다.
      list.pop();
      ws.log = ws.log.filter(l => l.id !== last.logId);
    }
  } else {
    const entry = addLog('입력', '입력 수정', change.targetName, detail(change.from, change.to));
    list.push({
      id: nextId(),
      ts: entry.ts,
      at: entry.at,
      who: entry.who,
      field: change.field,
      label: change.label,
      from: change.from,
      to: change.to,
      logId: entry.id
    });
  }
  emit();
}
export const historyOf = (scenarioId, key) => ws.history[`${scenarioId}:${key}`] ?? [];
export const notesOf = (scenarioId, vid) => ws.notes[`${scenarioId}:${vid}`] ?? [];
export function addNote(scenarioId, vid, vesselName, text) {
  const r = role();
  const note = {
    id: `local-${nextId()}`,
    ts: Date.now(),
    at: nowText(),
    who: r.name,
    text
  };
  (ws.notes[`${scenarioId}:${vid}`] ??= []).push(note);
  addLog('메모', '메모 추가', vesselName, text.length > 60 ? `${text.slice(0, 60)}…` : text);
  emit();
  planHooks.onAddNote?.(scenarioId, vid, text);
}
export function removeNote(scenarioId, vid, vesselName, id) {
  const key = `${scenarioId}:${vid}`;
  ws.notes[key] = (ws.notes[key] ?? []).filter(n => n.id !== id);
  addLog('메모', '메모 삭제', vesselName);
  emit();
  planHooks.onRemoveNote?.(scenarioId, vid, id);
}
/** 12-02 서버 메모(NOTE-01)로 그 배의 메모를 바꾼다 */
export function setServerNotes(scenarioId, vid, notes) {
  ws.notes[`${scenarioId}:${vid}`] = notes;
  emit();
}
/** 12-02 서버 변경 이력(INPUT-08)으로 이 기준 시각의 변경 이력을 바꾼다. entries: {key, …recordChange 모양} */
export function setServerHistory(scenarioId, entries) {
  for (const k of Object.keys(ws.history)) if (k.startsWith(`${scenarioId}:`)) delete ws.history[k];
  for (const {
    key,
    ...h
  } of entries) (ws.history[`${scenarioId}:${key}`] ??= []).push(h);
  emit();
}

/** 받은 메일 상태. status: 'read'(읽음) | 'applied'(돌발 상황 반영) | 'dismissed'(반영하지 않음) | null(안 읽음으로) */
export function setAlertStatus(id, status, title) {
  if (status) ws.inbox[id] = {
    status,
    at: nowText(),
    who: role()?.name
  };else delete ws.inbox[id];
  if (status !== 'read') addLog('메일', status === 'applied' ? '조건 변경 반영' : status === 'dismissed' ? '조건 변경 반영하지 않음' : '안 읽음으로', title);
  emit();
}
/** 11-25 조건 변경 결정 되돌리기: 메일 상태를 결정 전 값으로 그대로 돌린다(기록은 부르는 쪽에서 한 번만). */
export function restoreAlertStatus(id, prev) {
  if (prev) ws.inbox[id] = prev;else delete ws.inbox[id];
  emit();
}
/** 읽음 표시는 기록을 남기지 않는다(열 때마다 쌓이지 않게). */
export function markRead(id) {
  if (ws.inbox[id]) return;
  ws.inbox[id] = {
    status: 'read',
    at: nowText(),
    who: role()?.name
  };
  emit();
  planHooks.onAlertRead?.(id);
}
/** 메일 보내기(시연판은 실제 발송 없이 보낸메일함에 저장). */
export function sendMail(mail) {
  const entry = {
    id: nextId(),
    at: nowText(),
    who: role()?.name,
    ...mail
  };
  ws.sent.push(entry);
  addLog('메일', mail.kind === 'notice' ? '통보 메일 보냄' : '메일 보냄', mail.subject, `${mail.toName} <${mail.to}>${mail.attachments?.length ? ` · 첨부 ${mail.attachments.map(a => a.name).join(', ')}` : ''}`);
  emit();
  planHooks.onSendMail?.(entry);
  return entry;
}

// 12-02 확정 · 취소를 서버(DECISION-01)에도 남긴다. 앱 상태(state/app.jsx)가 등록하고, 서버가 거절하면 화면 기록을 되돌린다.
let planHooks = {};
export function setPlanServerHooks(hooks) {
  planHooks = hooks ?? {};
}
/** 서버가 확정을 거절했을 때 화면 기록에서 그 확정을 뺀다 */
export function dropPlan(plan) {
  const i = ws.plans.indexOf(plan);
  if (i >= 0) ws.plans.splice(i, 1);
  emit();
}
/** 서버가 준 확정 번호 · id를 화면 기록에 붙인다 */
export function markPlanSaved(plan, decision) {
  plan.no = decision.planNo ?? plan.no;
  plan.serverDecisionId = decision.id;
  emit();
}
/** 서버 확정 일정(SCHEDULE-01)으로 만든 확정을 화면 기록에 둔다(다른 브라우저 · 새로고침 뒤에도 이용자 · 스케줄러가 같은 확정을 봄) */
export function adoptServerPlan(plan) {
  const same = ws.plans.find(p => p.serverDecisionId === plan.serverDecisionId);
  if (same) return same;
  ws.plans.push(plan);
  emit();
  return plan;
}

/** 지금 적용 중인 확정 계획(마지막 확정, 취소 안 됨). */
export const activePlan = () => {
  const p = ws.plans.at(-1);
  return p && !p.cancelled ? p : null;
};

/** 스케줄러 확정. 이후 입력이 바뀌어도 이용자는 확정 당시 일정을 본다(스냅숏). */
// 11-24 실데이터: 스냅숏에 선박, 부두, 체선료(센트)까지 복사해 둔다. 확정 뒤 계획 조건을 고쳐도 이 값은 바뀌지 않는다.
export function fixPlan({
  cand,
  scen,
  version,
  reason,
  uncheckedRisks,
  requestId,
  candidates,
  risks,
  alternativeSlot,
  reference,
  recheck,
  skippedChanges = [],
  appliedChanges = [],
  checkedRisks = []
}) {
  if (ws.roleId !== 'scheduler') throw new Error('스케줄러만 확정할 수 있습니다.');
  if (!requestId || !candidates.includes(cand)) throw new Error('확정 후보의 계산 버전을 찾지 못했습니다.');
  const scope = decisionScope(scen, version, cand, candidates);
  const repeated = ws.plans.find(p => p.decision?.id === requestId);
  if (repeated) {
    if (repeated.decision.scope !== scope) throw new Error('확정 요청의 후보 버전이 달라졌습니다.');
    return repeated;
  }
  if (reference && reference.scope !== scope) throw new Error('참고 사례를 현재 후보에서 다시 선택해야 합니다.');
  const at = nowText();
  const who = role().name;
  const number = ws.plans.length + 1;
  const decision = structuredClone({
    id: requestId,
    scope,
    planNo: number,
    scenarioId: scen.id ?? scen.name,
    asOf: scen.request.start,
    version,
    at,
    who,
    source: 'prototype_scheduler_confirmation',
    operationalOutcome: null,
    selectedSlot: cand.id,
    alternativeSlot: alternativeSlot || null,
    reason,
    recheck,
    uncheckedRisks,
    appliedChanges,
    skippedChanges,
    checkedRisks,
    planningDays: scen.request.params?.horizon?.days ?? scen.days ?? null,
    blocks: scen.blocks ?? [],
    fixes: scen.fixes ?? [],
    candidates: candidates.map(c => snapshotCandidate(c, risks[c.id])),
    reference: reference ?? null
  });
  const plan = {
    ...planSnapshot({
      cand,
      scen,
      version,
      reason
    }),
    no: number,
    at,
    who,
    decision,
    appliedChanges: [...appliedChanges],
    skippedChanges: [...skippedChanges],
    checkedRisks: [...checkedRisks],
    uncheckedRisks: [...uncheckedRisks]
  };
  if (!saveDecision(globalThis.localStorage, decision)) return null;
  ws.plans.push(plan);
  addLog('확정', '계획 확정', `접안 계획 v${plan.no} · ${cand.label}`, reason);
  emit();
  planHooks.onFix?.({
    plan,
    cand,
    scen,
    requestId,
    reason,
    recheck,
    alternativeSlot
  });
  return plan;
}

/** 확정 기록 한 건의 모양(저장하지 않음). 11-26 확정 전 통보 메일 예시 미리보기도 이것으로 만든다 */
export function planSnapshot({
  cand,
  scen,
  version,
  reason
}) {
  const v = Object.fromEntries(scen.vessels.map(x => [x.id, x]));
  const b = Object.fromEntries(scen.berths.map(x => [x.id, x]));
  return {
    no: 0,
    candId: cand.id,
    label: cand.label,
    total: cand.total,
    reason,
    // 11-26 판단 근거 = 작업자 판단 근거 · 조건(반영 / 반영하지 않음) · 리스크(확인 / 확인 안 함)
    appliedChanges: [],
    skippedChanges: [],
    checkedRisks: [],
    uncheckedRisks: [],
    preset: cand.preset ? {
      id: cand.preset.id,
      label: cand.preset.label,
      desc: cand.preset.desc
    } : null,
    baselineTotal: null,
    moves: cand.moves ?? null,
    status: cand.status,
    proven: Boolean(cand.proven),
    solveSec: cand.solveSec ?? null,
    scenName: scen.name,
    bundle: scen.bundle ?? null,
    at: nowText(),
    who: role()?.name ?? '-',
    version,
    cancelled: false,
    tanks: structuredClone(cand.tanks ?? []),
    // 11-25 메일 템플릿용: 생산계획(탱크 묶음별 주별 t/h), 부두 사용 불가 구간, 야간 도선 규칙
    production: (scen.tanks ?? []).map(t => ({
      name: t.name,
      weeks: t.weeks
    })),
    blocks: structuredClone(scen.blocks ?? []),
    nightPilot: scen.nightPilot ?? null,
    placements: [...cand.placements].sort((a, c) => a.etb - c.etb).map(p => {
      const x = v[p.vid] ?? {};
      const berth = b[p.bid] ?? {};
      return {
        vid: p.vid,
        name: x.name ?? p.vid,
        callSign: x.callSign ?? null,
        product: x.product ?? '-',
        cargo: x.cargo ?? null,
        dir: x.dir ?? '-',
        in: Boolean(x.in),
        ton: x.ton ?? null,
        dwt: x.dwt ?? null,
        grt: x.grt ?? null,
        draft: x.draft ?? null,
        biz: x.biz ?? null,
        tank: x.tank ?? null,
        eta: x.eta ?? p.eta,
        bid: p.bid,
        berth: berth.label ?? berth.name ?? p.bid,
        berthCode: berth.code ?? p.bid,
        pier: berth.pier ?? null,
        pierName: berth.pierName ?? null,
        etb: p.etb,
        etu: p.etu,
        night: Boolean(p.night),
        fixed: Boolean(p.fixed),
        dem: p.dem?.cents ?? 0,
        // 11-25 체선 시간은 엔진 값(demurrage_minutes). 배치 그림 · 산출 근거용으로 작업 · 정박시간 · 호스 분리 시각도 남긴다.
        demMin: p.dem?.excessMin ?? (p.le != null && p.hose != null ? Math.max(0, p.hose - p.le) : null),
        ws: p.ws ?? null,
        wf: p.wf ?? null,
        ls: p.ls ?? null,
        le: p.le ?? null,
        hose: p.hose ?? null,
        waitMin: p.waitMin ?? 0
      };
    })
  };
}
export function cancelPlan(reason) {
  if (ws.roleId !== 'scheduler') return;
  const p = activePlan();
  if (!p) return;
  if (p.decision) saveCancellation(globalThis.localStorage, {
    id: p.decision.id,
    at: nowText(),
    who: role().name,
    reason
  });
  p.cancelled = true;
  addLog('확정', '확정 취소', `접안 계획 v${p.no} · ${p.label}`, reason);
  emit();
  planHooks.onCancel?.(p, reason);
}
