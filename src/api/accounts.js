import { ApiError, get, patch, post, put } from "./client.js";
// 관리자 화면 선택지(권한 변경 · 필터)에 나오는 역할은 둘이다(가입 신청은 teamsOf로 넷을 고른다). 체선료 지불 · 계약 담당은 이름만 보이도록
// 열거되지 않는 칸으로 둔다(Object.entries에 안 나와 화면 선택지는 그대로).
export const ROLE_LABELS = Object.defineProperties({
  user: '일정 이용자',
  scheduler: '선박 스케줄러'
}, {
  payer: {
    value: '체선료 지불 담당',
    enumerable: false
  },
  contract: {
    value: '계약 문서 담당',
    enumerable: false
  }
});
// 가입 신청 · 권한 변경에서 고를 팀. 앱이 처음 열 때 서버 팀 목록(GET /api/auth/teams, 설정 dmin.identity.teams)으로 채운다(loadTeams).
//   서버에 닿기 전 기본값은 지금 설정과 같다.
export const TEAMS = ['3부두 하역 1팀', '5부두 하역 1팀', '6부두 하역 2팀', '선박 대리점'];
export let SCHEDULER_TEAM = '물류운영팀 선박 스케줄';
// 지불 담당 · 계약 담당 팀. 가입 신청에서 고른다.
export const ROLE_TEAMS = {
  payer: ['해상운송 정산팀'],
  contract: ['용선 계약팀']
};
/** 가입 신청에서 그 역할이 고를 수 있는 팀 */
export const teamsOf = role => role === 'scheduler' ? [SCHEDULER_TEAM] : ROLE_TEAMS[role] ?? TEAMS;
/** 서버 팀 목록으로 이용자 팀(TEAMS) · 스케줄러 팀을 바꾼다. 실패하면 기본값 그대로 */
export async function loadTeams(signal) {
  try {
    const {
      items
    } = await get('/auth/teams', {
      signal
    });
    const viewer = items.filter(t => t.role === 'VIEWER').map(t => t.name);
    const scheduler = items.find(t => t.role === 'SCHEDULER')?.name;
    if (viewer.length) TEAMS.splice(0, TEAMS.length, ...viewer);
    if (scheduler) SCHEDULER_TEAM = scheduler;
    for (const [role, server] of [['payer', 'PAYER'], ['contract', 'CONTRACT']]) {
      const names = items.filter(t => t.role === server).map(t => t.name);
      if (names.length) ROLE_TEAMS[role] = names;
    }
  } catch {/* 기본값 */}
}
const KST = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});
export const accountTime = at => Number.isFinite(new Date(at).getTime()) ? KST.format(new Date(at)).replace(',', '').replaceAll('-', '.') : '—';
const ROLE_FROM_SERVER = {
  SCHEDULER: 'scheduler',
  VIEWER: 'user',
  PAYER: 'payer',
  CONTRACT: 'contract'
};
export const ROLE_TO_SERVER = {
  scheduler: 'SCHEDULER',
  user: 'VIEWER',
  payer: 'PAYER',
  contract: 'CONTRACT'
};
const STATUS_TO_SERVER = {
  active: 'ACTIVE',
  inactive: 'INACTIVE'
};
const ACTION_LABELS = {
  APPROVE: '계정 승인',
  REJECT: '계정 신청 반려',
  ROLE_CHANGE: '권한 변경',
  ACTIVATE: '계정 활성화',
  DEACTIVATE: '계정 비활성화'
};

/**
 * 서버 응답 → 화면 모양 {accounts, history}. 화면의 계정 id는 사번이다(목록에 사번으로 보임).
 * 승인된 신청은 계정으로 보이므로 신청은 승인 대기 · 반려만 쓰고, 같은 사번이면 계정 → 최근 신청 순으로 하나만 남긴다.
 */
export function toView({
  requests = [],
  accounts = [],
  events = []
}) {
  const rows = new Map();
  for (const a of accounts) {
    rows.set(a.employeeNo, {
      id: a.employeeNo,
      serverId: a.id,
      kind: 'account',
      name: a.name,
      email: a.email ?? '',
      team: a.team ?? '',
      role: ROLE_FROM_SERVER[a.role] ?? a.role,
      status: a.status === 'ACTIVE' ? 'active' : 'inactive',
      requestedAt: a.approvedAt,
      approvedAt: a.approvedAt,
      lastLoginAt: a.lastLoginAt ?? null,
      identityChecked: true,
      managerApproved: Boolean(a.managerApproved)
    });
  }
  const recent = [...requests].filter(r => r.status !== 'APPROVED').sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));
  for (const r of recent) {
    if (rows.has(r.employeeNo)) continue;
    rows.set(r.employeeNo, {
      id: r.employeeNo,
      serverId: r.id,
      kind: 'request',
      name: r.name,
      email: r.email ?? '',
      team: r.team ?? '',
      role: ROLE_FROM_SERVER[r.requestedRole] ?? r.requestedRole,
      status: r.status === 'PENDING' ? 'pending' : 'rejected',
      requestedAt: r.createdAt,
      approvedAt: null,
      lastLoginAt: null,
      reason: r.reason ?? undefined,
      identityChecked: Boolean(r.identityChecked),
      managerApproved: Boolean(r.managerApproved)
    });
  }
  const history = events.map(e => ({
    id: String(e.id),
    accountId: e.employeeNo,
    name: e.name,
    action: ACTION_LABELS[e.action] ?? e.action,
    at: e.at,
    who: e.actorName ?? '시스템 관리자',
    detail: e.detail ?? '',
    notifyRequested: Boolean(e.notifyRequested)
  }));
  return {
    accounts: [...rows.values()],
    history
  };
}

/** 화면 처리 → 서버 요청 {method, path, body}. 화면이 고를 수 없는 처리 · 대상이면 Error. */
export function requestFor(account, action, options = {}) {
  if (!account) throw new Error('계정을 찾을 수 없습니다.');
  const expected = options.expected ?? {};
  if (account.kind === 'request') {
    const at = `/admin/signup-requests/${account.serverId}`;
    if (action === 'check') {
      const body = {};
      if (options.identityChecked !== undefined) body.identityChecked = options.identityChecked;
      if (options.managerApproved !== undefined) body.managerApproved = options.managerApproved;
      return {
        method: 'PATCH',
        path: `${at}/review`,
        body
      };
    }
    if (action === 'approve') return {
      method: 'POST',
      path: `${at}/decision`,
      body: {
        decision: 'APPROVE',
        notify: options.notify === true,
        expectedStatus: 'PENDING'
      }
    };
    if (action === 'reject') return {
      method: 'POST',
      path: `${at}/decision`,
      body: {
        decision: 'REJECT',
        reason: options.reason?.trim() ?? '',
        notify: options.notify === true,
        expectedStatus: 'PENDING'
      }
    };
    throw new Error(account.status === 'pending' ? '승인된 계정만 처리할 수 있습니다.' : '이미 처리된 신청입니다.');
  }
  const at = `/admin/accounts/${account.serverId}`;
  if (action === 'role') {
    return {
      method: 'PATCH',
      path: at,
      body: {
        role: ROLE_TO_SERVER[options.role] ?? options.role,
        team: options.team,
        managerApproved: options.role === 'scheduler' && options.managerApproved === true,
        expected: {
          role: ROLE_TO_SERVER[expected.role ?? account.role],
          status: STATUS_TO_SERVER[expected.status ?? account.status],
          team: expected.team ?? account.team
        }
      }
    };
  }
  if (action === 'toggle') {
    const current = expected.status ?? account.status;
    return {
      method: 'PUT',
      path: `${at}/status`,
      body: {
        status: current === 'active' ? 'INACTIVE' : 'ACTIVE',
        expectedStatus: STATUS_TO_SERVER[current]
      }
    };
  }
  throw new Error('이미 처리된 신청입니다.');
}

// ── 화면이 구독하는 저장소 ─────────────────────────────────────────────
//   storageIssue: 화면의 오류 자리(「다시 확인」 버튼)에 보일 문구. 예전 브라우저 저장소 시절 이름을 그대로 쓴다.
let snapshot = {
  accounts: [],
  history: [],
  storageIssue: null
};
let loading = null;
const listeners = new Set();
const publish = next => {
  snapshot = next;
  listeners.forEach(l => l());
};
async function pagesOf(path, query) {
  const items = [];
  for (let page = 1;; page++) {
    const res = await get(path, {
      query: {
        ...query,
        page,
        size: 100
      }
    });
    items.push(...(res?.items ?? []));
    if (!res?.items?.length || items.length >= (res.total ?? 0)) return items;
  }
}

/** 서버에서 다시 불러온다. 실패하면 목록은 그대로 두고 storageIssue에 이유를 둔다. */
export function refreshAccounts() {
  loading ??= (async () => {
    try {
      const [pending, rejected, accounts, events] = await Promise.all([pagesOf('/admin/signup-requests', {
        status: 'PENDING'
      }), pagesOf('/admin/signup-requests', {
        status: 'REJECTED'
      }), pagesOf('/admin/accounts', {
        status: 'ALL'
      }), pagesOf('/admin/account-events')]);
      publish({
        ...toView({
          requests: [...pending, ...rejected],
          accounts,
          events
        }),
        storageIssue: null
      });
    } catch (e) {
      publish({
        ...snapshot,
        storageIssue: `계정 정보를 불러오지 못했습니다. ${e.message}`
      });
    } finally {
      loading = null;
    }
  })();
  return loading;
}
let started = false;
export function getAccounts() {
  if (!started) {
    started = true;
    refreshAccounts();
  }
  return snapshot;
}
export function subscribeAccounts(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 처리 하나를 서버에 보내고 다시 불러온 뒤, 처리한 계정(같은 사번)을 돌려준다. 서버가 거절하면 그 문구로 Error. */
export async function changeAccount(id, action, options = {}) {
  const account = snapshot.accounts.find(a => a.id === id);
  const {
    method,
    path,
    body
  } = requestFor(account, action, options);
  const send = {
    PATCH: patch,
    POST: post,
    PUT: put
  }[method];
  try {
    await send(path, body);
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) await refreshAccounts();
    throw e;
  }
  await refreshAccounts();
  return snapshot.accounts.find(a => a.id === id) ?? account;
}
