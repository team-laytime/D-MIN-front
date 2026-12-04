// Rich synthetic states for design comparisons only. Never used by the application.
import { at, response } from '../performance/fixture.mjs';
const iso = (h) => new Date(Date.parse(at) + h * 3600e3).toISOString();
const request = (id, status = 'PENDING') => ({
  id,
  employeeNo: `QA${id}`,
  name: `검증 계정 ${id}`,
  email: `qa${id}@example.test`,
  requestedRole: id === 1 ? 'SCHEDULER' : 'VIEWER',
  team: id === 1 ? '물류운영팀 선박 스케줄' : '3부두 하역 1팀',
  createdAt: iso(-24 - id),
  status,
  identityChecked: true,
  managerApproved: true,
  reason: status === 'REJECTED' ? '소속 확인 필요' : null,
});
export function internalResponse(p, method, url, role) {
  if (p === '/schedule/confirmed' && role === 'VIEWER') {
    const vessels = response(
      '/runs/1/candidates',
      'GET',
    ).candidates[0].vessels.map((v, i) => ({
      ...v,
      name: `검증 선박 ${i + 1}`,
      callSign: `TEST${i}`,
      productName: '검증 화물',
      bizName: 'IMPORT',
      qtyTons: 2000,
      berthLabel: `${v.berth}부두`,
      pier: v.berth,
      pierName: `${v.berth}부두`,
      nightBerthing: i % 3 === 0,
      fixed: i === 0,
    }));
    return {
      confirmed: true,
      planNo: 3,
      candidateKey: 'A',
      decidedAt: iso(-2),
      decidedBy: { name: '검증 스케줄러' },
      vessels,
    };
  }
  if (p.endsWith('/tanks'))
    return {
      items: [
        {
          tank: 'QA-TANK',
          capacityTons: 20000,
          initialTons: 10000,
          safeMinTons: 4000,
          safeMaxTons: 16000,
          start: iso(0),
          stepMinutes: 60,
          levelsTons: Array.from({ length: 73 }, (_, i) => 10000 - i * 100),
        },
      ],
    };
  if (p === '/admin/signup-requests') {
    const items =
      url.searchParams.get('status') === 'REJECTED'
        ? [request(3, 'REJECTED')]
        : [request(1), request(2)];
    return { items, total: items.length };
  }
  if (p === '/admin/accounts')
    return {
      items: [
        {
          id: 4,
          employeeNo: 'QA4',
          name: '검증 활성 계정',
          email: 'active@example.test',
          role: 'SCHEDULER',
          team: '물류운영팀 선박 스케줄',
          status: 'ACTIVE',
          approvedAt: iso(-100),
          lastLoginAt: iso(-1),
          managerApproved: true,
        },
        {
          id: 5,
          employeeNo: 'QA5',
          name: '검증 비활성 계정',
          email: 'inactive@example.test',
          role: 'VIEWER',
          team: '3부두 하역 1팀',
          status: 'INACTIVE',
          approvedAt: iso(-100),
        },
      ],
      total: 2,
    };
  if (p === '/admin/account-events')
    return {
      items: [
        {
          id: 1,
          employeeNo: 'QA4',
          name: '검증 활성 계정',
          action: 'APPROVE',
          at: iso(-100),
          actorName: '시스템 관리자',
          detail: '검증용 승인 이력',
          notifyRequested: true,
        },
      ],
      total: 1,
    };
  if (p === '/runs/1/risks')
    return {
      candidates: ['A', 'B', 'C'].map((key) => ({
        key,
        status: 'DONE',
        counts: { HIGH: 3, MEDIUM: 1, LOW: 1 },
        notes: ['디자인 비교용 합성 데이터'],
        risks: [
          {
            id: 'QA-weather',
            kind: 'WEATHER',
            severity: 'HIGH',
            title: '풍속 확인',
            vesselIds: ['TEST0-2025-001-1'],
            berth: '5',
            start: iso(0),
            end: iso(4),
            evidence: {
              max_wind_ms: 13,
              stop_ms: 14,
              margin_ms: 1,
              causes: ['풍속'],
            },
            checkable: true,
          },
          {
            id: 'QA-tank',
            kind: 'TANK',
            severity: 'HIGH',
            title: '탱크 재고 확인',
            vesselIds: ['TEST0-2025-001-1'],
            tank: 'QA-TANK',
            start: iso(0),
            end: iso(72),
            evidence: {
              side: 'SHORT',
              limit_pct: 20,
              worst_pct: 14,
              gap_pct: -6,
            },
            checkable: true,
          },
          {
            id: 'QA-workgap',
            kind: 'WORK_GAP',
            severity: 'HIGH',
            title: '연속 접안 확인',
            vesselIds: [
              'TEST0-2025-001-1',
              'TEST2-2025-001-1',
              'TEST4-2025-001-1',
            ],
            berth: '5',
            start: iso(-3),
            end: iso(5),
            evidence: { ships: 3, switching_h: 1, gaps_h: [0.2, 0.3] },
            checkable: true,
          },
          {
            id: 'QA-laytime',
            kind: 'LAYTIME',
            severity: 'MEDIUM',
            title: '체선 임박',
            vesselIds: ['TEST1-2025-001-1'],
            berth: '3',
            start: iso(1),
            end: iso(5),
            evidence: { slack_h: 1 },
            checkable: true,
          },
          {
            id: 'QA-rate',
            kind: 'RATE_BASIS',
            severity: 'LOW',
            title: '하역 속도 근거',
            vesselIds: ['TEST2-2025-001-1'],
            berth: '5',
            start: iso(2),
            end: iso(6),
            evidence: { samples: 3 },
          },
        ],
      })),
    };
  if (p.endsWith('/operating-conditions'))
    return {
      tanks: [
        {
          tank: 'QA-TANK',
          tanks: 2,
          capacityTons: 20000,
          currentTons: 10000,
          weeks: [{ from: '2025-11-09', rateTonsPerHour: 20 }],
          baseline: {
            startAt: iso(0),
            stepMinutes: 60,
            levelsTons: Array.from({ length: 73 }, (_, i) => 10000 - i * 20),
          },
        },
      ],
      wind: Array.from({ length: 73 }, (_, i) => ({
        time: iso(i),
        windMs: 8 + (i % 8),
        thunder: false,
        typhoon: false,
      })),
      occupied: [],
      nightPilot: {
        grtAlways: 50000,
        grtMin: 20000,
        draftMin: 10,
        grtPob2h: 30000,
        pobBeforeSunsetSmallH: 1,
        pobBeforeSunsetLargeH: 2,
        nightStart: '20:00',
        release: '06:00',
      },
    };
  return response(p, method);
}
