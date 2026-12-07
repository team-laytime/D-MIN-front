import test from "node:test";
import assert from "node:assert/strict";
import { ROLE_LABELS, ROLE_TO_SERVER, SCHEDULER_TEAM, TEAMS, accountTime, requestFor, teamsOf, toView } from "../../api/accounts.js";
const request = (over = {}) => ({
  id: 7,
  name: '김민수',
  employeeNo: 'SK10248',
  email: 'minsu@example.com',
  requestedRole: 'VIEWER',
  team: '3부두 하역 1팀',
  status: 'PENDING',
  identityChecked: false,
  managerApproved: false,
  createdAt: '2026-12-02T09:00:00+09:00',
  ...over
});
const account = (over = {}) => ({
  id: 3,
  name: '박서연',
  employeeNo: 'SK10315',
  email: 'seoyeon@example.com',
  role: 'SCHEDULER',
  team: '물류운영팀 선박 스케줄',
  status: 'ACTIVE',
  managerApproved: true,
  approvedAt: '2026-12-01T08:05:00+09:00',
  lastLoginAt: null,
  ...over
});
test('신청과 계정을 사번을 id로 한 화면 목록으로 합친다', () => {
  const {
    accounts
  } = toView({
    requests: [request()],
    accounts: [account()]
  });
  const pending = accounts.find(a => a.id === 'SK10248');
  assert.equal(pending.status, 'pending');
  assert.equal(pending.role, 'user');
  assert.equal(pending.kind, 'request');
  assert.equal(pending.requestedAt, '2026-12-02T09:00:00+09:00');
  const active = accounts.find(a => a.id === 'SK10315');
  assert.equal(active.status, 'active');
  assert.equal(active.role, 'scheduler');
  assert.equal(active.kind, 'account');
  assert.equal(active.identityChecked, true);
});
test('같은 사번은 계정이 신청보다, 최근 신청이 옛 신청보다 앞선다', () => {
  const {
    accounts
  } = toView({
    requests: [request({
      id: 1,
      status: 'REJECTED',
      reason: '사번 확인 불가',
      createdAt: '2026-11-30T09:00:00+09:00'
    }), request({
      id: 2
    }), request({
      id: 3,
      employeeNo: 'SK10315'
    })],
    accounts: [account()]
  });
  assert.equal(accounts.filter(a => a.id === 'SK10248').length, 1);
  assert.equal(accounts.find(a => a.id === 'SK10248').serverId, 2);
  assert.equal(accounts.find(a => a.id === 'SK10315').kind, 'account');
});
test('승인된 신청은 계정으로만 보이고 반려 사유는 남는다', () => {
  const {
    accounts
  } = toView({
    requests: [request({
      status: 'APPROVED'
    }), request({
      id: 9,
      employeeNo: 'SK10162',
      status: 'REJECTED',
      reason: '팀장 승인 미확인'
    })]
  });
  assert.equal(accounts.some(a => a.id === 'SK10248'), false);
  assert.equal(accounts.find(a => a.id === 'SK10162').reason, '팀장 승인 미확인');
});
test('처리 이력은 화면 문구 · 처리자 · 안내 요청으로 바꾼다', () => {
  const {
    history
  } = toView({
    events: [{
      id: 5,
      name: '김민수',
      employeeNo: 'SK10248',
      action: 'DEACTIVATE',
      detail: null,
      actorName: '관리자',
      at: '2026-12-02T10:00:00+09:00',
      notifyRequested: false
    }]
  });
  assert.deepEqual(history[0], {
    id: '5',
    accountId: 'SK10248',
    name: '김민수',
    action: '계정 비활성화',
    at: '2026-12-02T10:00:00+09:00',
    who: '관리자',
    detail: '',
    notifyRequested: false
  });
});
test('신청 처리는 확인 체크 · 승인 · 반려 요청이 된다', () => {
  const [pending] = toView({
    requests: [request()]
  }).accounts;
  assert.deepEqual(requestFor(pending, 'check', {
    identityChecked: true
  }), {
    method: 'PATCH',
    path: '/admin/signup-requests/7/review',
    body: {
      identityChecked: true
    }
  });
  assert.deepEqual(requestFor(pending, 'approve', {
    notify: true
  }).body, {
    decision: 'APPROVE',
    notify: true,
    expectedStatus: 'PENDING'
  });
  assert.deepEqual(requestFor(pending, 'reject', {
    reason: ' 사번 확인 불가 '
  }).body, {
    decision: 'REJECT',
    reason: '사번 확인 불가',
    notify: false,
    expectedStatus: 'PENDING'
  });
  assert.throws(() => requestFor(pending, 'toggle'), /승인된 계정/);
});
test('계정 처리는 권한 변경 · 상태 변경 요청이 되고, 화면이 본 값을 expected로 보낸다', () => {
  const [active] = toView({
    accounts: [account({
      role: 'VIEWER',
      team: '3부두 하역 1팀',
      managerApproved: false
    })]
  }).accounts;
  const role = requestFor(active, 'role', {
    role: 'scheduler',
    team: '물류운영팀 선박 스케줄',
    managerApproved: true,
    expected: {
      status: 'active',
      role: 'user',
      team: '3부두 하역 1팀'
    }
  });
  assert.deepEqual(role, {
    method: 'PATCH',
    path: '/admin/accounts/3',
    body: {
      role: 'SCHEDULER',
      team: '물류운영팀 선박 스케줄',
      managerApproved: true,
      expected: {
        role: 'VIEWER',
        status: 'ACTIVE',
        team: '3부두 하역 1팀'
      }
    }
  });
  assert.equal(requestFor(active, 'role', {
    role: 'user',
    team: '5부두 하역 1팀',
    managerApproved: true
  }).body.managerApproved, false);
  assert.deepEqual(requestFor(active, 'role', {
    role: 'payer',
    team: '해상운송 정산팀',
    managerApproved: true
  }).body, {
    role: 'PAYER',
    team: '해상운송 정산팀',
    managerApproved: false,
    expected: {
      role: 'VIEWER',
      status: 'ACTIVE',
      team: '3부두 하역 1팀'
    }
  });
  assert.deepEqual(requestFor(active, 'toggle', {
    expected: {
      status: 'active'
    }
  }), {
    method: 'PUT',
    path: '/admin/accounts/3/status',
    body: {
      status: 'INACTIVE',
      expectedStatus: 'ACTIVE'
    }
  });
  assert.throws(() => requestFor(active, 'approve'), /이미 처리/);
  assert.throws(() => requestFor(undefined, 'toggle'), /찾을 수 없/);
});
test('체선료 지불 · 계약 담당도 관리자 화면 선택지에 나온다', () => {
  assert.equal(ROLE_LABELS.payer, '체선료 지불 담당');
  assert.equal(ROLE_LABELS.contract, '계약 문서 담당');
  assert.deepEqual(Object.keys(ROLE_LABELS), ['user', 'scheduler', 'payer', 'contract']);
  assert.equal(toView({
    accounts: [account({
      role: 'PAYER'
    })]
  }).accounts[0].role, 'payer');
});
test('잘못된 시각은 대시로 보인다', () => {
  assert.equal(accountTime('invalid date'), '—');
});

test('가입 신청은 지불 담당 · 계약 담당도 자기 팀으로 고른다', () => {
  assert.deepEqual(teamsOf('user'), TEAMS);
  assert.deepEqual(teamsOf('scheduler'), [SCHEDULER_TEAM]);
  assert.deepEqual(teamsOf('payer'), ['해상운송 정산팀']);
  assert.deepEqual(teamsOf('contract'), ['용선 계약팀']);
  assert.equal(ROLE_TO_SERVER.payer, 'PAYER');
  assert.equal(ROLE_TO_SERVER.contract, 'CONTRACT');
});
