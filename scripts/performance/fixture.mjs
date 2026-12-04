// Synthetic data only. Never imported by the application or sent to a real server.
export const at = '2025-11-09T09:00:00+09:00'
const iso = hours => new Date(Date.parse(at) + hours * 3600e3).toISOString()
const pi = { id: 1, datasetId: 1, version: 1, at, days: 3 }
const vessels = Array.from({ length: 24 }, (_, i) => ({
  vesselId: `TEST${i}-2025-001-1`, callSign: `TEST${i}`, name: `측정 선박 ${i + 1}`, voyage: '001',
  eta: iso(i - 4), biz: 'IMPORT', qtyTons: '2000', dwtTons: '10000', draftMeters: '7', loaMeters: '110',
  cargoGroup: 'OIL', ratesTonsPerHour: { '3': '500', '5': '500' }, contract: { laytimeMinutes: 360, demurrageRateCentsPerDay: 100000 },
}))
const placements = vessels.map((v, i) => ({ vesselId: v.vesselId, berth: i % 2 ? '3' : '5', eta: v.eta, etb: iso(i - 3), etu: iso(i + 1), demurrageCents: 10000, demurrageMinutes: 60, workStartAt: iso(i - 3), workEndAt: iso(i + 1) }))
const berths = ['3', '5'].map((code, i) => ({ code, label: `${code}부두`, pier: code, pierName: `${code}부두`, position: { lat: 35.488 + i * .003, lon: 129.375 + i * .004 }, moor: { lat: 35.488 + i * .003, lon: 129.375 + i * .004 }, maxDwtTons: 50000, productGroups: [] }))
export function response(path, method) {
  if (path === '/auth/me' || path === '/auth/login') return { id: 1, loginId: 'perf-scheduler', name: '측정 스케줄러', role: 'SCHEDULER', pierCodes: [] }
  if (path.startsWith('/admin/')) return { items: [] }
  if (path === '/auth/logout') return {}
  if (path === '/auth/teams') return { items: [{ role: 'SCHEDULER', name: '물류운영팀 선박 스케줄' }, { role: 'VIEWER', name: '3부두 하역 1팀' }] }
  if (path === '/datasets') return { items: [{ id: 1, name: '고정 측정 데이터', days: 3 }] }
  if (path === '/datasets/1/snapshots') return { defaultStart: at, days: 3, range: { from: '2025-01-01', to: '2025-12-31' }, shortcuts: [at, iso(24)] }
  if (path === '/plan-inputs') return { items: [pi, { ...pi, id: 2, at: iso(24) }] }
  if (path === '/plan-inputs/current') return {}
  if (/^\/plan-inputs\/\d+$/.test(path) && method === 'PATCH') return { version: 2 }
  if (/\/plan-inputs\/\d+\/payload$/.test(path)) {
    const payload = { version: 1, windowEnd: iso(72), vessels, berths, existingPlan: placements }
    return path.includes('/2/') ? JSON.parse(JSON.stringify(payload), (_, value) => typeof value === 'string' && /^2025-.*T/.test(value) ? new Date(Date.parse(value) + 86400e3).toISOString() : value) : payload
  }
  if (/\/operating-conditions$/.test(path)) return { tanks: [], wind: [], nightPilot: {} }
  if (path === '/berths') return { items: berths }
  if (/\/requirements$/.test(path) || /\/history$/.test(path) || path === '/incidents' || path === '/alerts') return { items: [] }
  if (path === '/schedule/confirmed') return { confirmed: false }
  if (path === '/runs/latest' || path === '/runs' || /^\/runs\/\d+$/.test(path)) return { id: 1, status: 'SUCCEEDED', candidates: ['A', 'B', 'C'].map(key => ({ key, status: 'DONE' })) }
  if (path === '/runs/1/candidates') return { candidates: ['A', 'B', 'C'].map((key, i) => ({ key, searchStatus: 'OPTIMAL', proven: true, totalDemurrageCents: 240000 + i * 10000, vessels: placements, preset: { label: `측정 ${key}`, params: {} } })) }
  if (path === '/runs/1/risks') return { candidates: ['A', 'B', 'C'].map(key => ({ key, status: 'DONE', counts: { HIGH: 0, MEDIUM: 0, LOW: 0 }, risks: [] })) }
  if (/\/tanks$/.test(path)) return { items: [] }
  throw Error(`Unhandled fixture: ${method} ${path}`)
}
export const delay = path => path === '/auth/teams' ? 1200 : path === '/auth/me' || path === '/auth/login' ? 300 : /\/tanks$/.test(path) ? 250 : 100
