// Shared by the browser and the offline index builder. Costs and the selected
// candidate deliberately never enter the situation descriptor or similarity.
export const finite = (value) => typeof value === 'number' && Number.isFinite(value)
const round = (value) => Math.round(value * 100) / 100

export function situationFromScenario(scen, forecast = null) {
  const start = scen.window?.start ?? 0
  const hours = (scen.params?.horizon?.days ?? scen.request.params?.horizon?.days ?? scen.days ?? 3) * 24
  const vessels = scen.vessels ?? []
  const demand = new Map()
  for (const vessel of vessels) for (const berth of vessel.compat ?? []) demand.set(berth, (demand.get(berth) ?? 0) + 1)
  const tankPolicy = { ...scen.request.params?.tank, ...scen.params?.tank }
  const tanks = (scen.tanks ?? []).filter((tank) => finite(tank.cap) && tank.cap > 0 && finite(tank.start))
    .map((tank) => ({ tank: tank.name, startPct: round(tank.start / tank.cap * 100),
      minPct: tankPolicy.safe_min_pct ?? 20, maxPct: tankPolicy.safe_max_pct ?? 80 }))
  // Only an explicitly recorded decision-time forecast is comparable. The
  // replay request's weather can contain later observations, so do not use it.
  const weather = forecast && Date.parse(forecast.issuedAt) <= Date.parse(scen.request.start)
    && finite(forecast.maxWindMs) ? { maxWindMs: forecast.maxWindMs, issuedAt: forecast.issuedAt } : null
  const blocks = (scen.blocks ?? []).filter((block) => block.kind === 'EQUIPMENT'
    && finite(block.start) && finite(block.end) && block.end > Math.max(block.start, start) && block.start < start + hours * 60)
  const requirements = scen.request.requirements ?? []
  return {
    horizonHours: hours,
    traffic: { vessels: vessels.length,
      arriving24h: vessels.filter((v) => finite(v.eta) && v.eta >= start && v.eta < start + 1440).length,
      waiting: vessels.filter((v) => finite(v.eta) && v.eta < start).length,
      occupied: (scen.occupied ?? []).length, maxBerthDemand: Math.max(0, ...demand.values()) },
    tanks, weather,
    operations: { equipmentCount: blocks.length,
      equipmentMinutes: blocks.reduce((sum, b) => sum + Math.min(b.end, start + hours * 60) - Math.max(b.start, start), 0),
      equipment: blocks.map((block) => ({ berths: [...(block.berths ?? scen.berths?.map((b) => b.id) ?? [])].sort(),
        leadMin: block.start - start, durationMin: block.end - block.start })),
      fixedCount: (scen.fixes ?? []).length,
      fixed: (scen.fixes ?? []).map((fix) => ({ berth: fix.bid, leadMin: fix.etb - start })),
      dispatch: requirements.filter((r) => r.kind === 'LOAD_BY').map((r) => ({
        materials: [...(r.material_codes ?? [])].sort(), tonnes: r.min_qty, unit: r.unit ?? 'TON',
        deadlineHours: round((Date.parse(r.at) - Date.parse(scen.request.start)) / 36e5),
      })) },
  }
}

export function candidateSummary(candidate, risk) {
  const plan = candidate.resp?.plan
  const riskData = risk?.state === 'done' ? risk.data : null
  return {
    slot: candidate.id, preset: candidate.preset?.id ?? null,
    presetLabel: candidate.preset?.label ?? candidate.preset?.id ?? '조건 미기록',
    appliedPreset: candidate.req?.request_id ?? candidate.preset?.id ?? null,
    expectedDemurrageCents: finite(candidate.total) ? candidate.total : null,
    status: candidate.status ?? '미산출', available: Boolean(plan),
    eligible: Boolean(plan) && !candidate.dropped?.length && !candidate.tankViolation?.length
      && !plan.waits && !(candidate.requirements ?? []).some((r) => r.met !== true),
    riskState: risk?.state ?? 'unavailable',
    risks: riskData?.risks?.map(({ kind, severity, title, tank, berth, evidence }) => ({ kind, severity, title, tank, berth, evidence })) ?? [],
  }
}

/** 전체 상황 검색의 순서를 유지하면서 현재 적용 가능한 모의 선택 한 건만 제시한다. */
export function precedentRecommendation(matches, candidates, capabilities) {
  if (candidates?.length !== 3 || candidates.some((c) => !c.available || c.riskState !== 'done')) return null
  for (const card of matches) {
    if (card.provenance !== 'ai_simulated_scheduler_review' || card.intent !== 'selection'
        || card.decision !== 'select' || !card.candidateSetComplete
        || !card.requires.every((key) => capabilities[key] === true)) continue
    const past = card.candidates?.find((c) => c.slot === card.selected?.slot)
    if (!past?.eligible || !past.appliedPreset) continue
    const same = candidates.filter((c) => c.appliedPreset === past.appliedPreset)
    if (same.length !== 1) continue
    const [current] = same
    if (!current.eligible || !finite(current.expectedDemurrageCents) || current.expectedDemurrageCents < 0
        || current.risks.some((risk) => risk.severity === 'HIGH')) continue
    return { card, past, current }
  }
  return null
}

export function candidateCosts(candidates = []) {
  const comparable = candidates.filter((c) => c.eligible && finite(c.expectedDemurrageCents) && c.expectedDemurrageCents >= 0)
  const minimum = comparable.length ? Math.min(...comparable.map((c) => c.expectedDemurrageCents)) : null
  return candidates.map((candidate) => {
    const valid = comparable.includes(candidate)
    const extraCents = valid ? candidate.expectedDemurrageCents - minimum : null
    return { ...candidate, minimumCents: minimum, extraCents,
      extraPct: valid && minimum > 0 ? round(extraCents / minimum * 100) : null }
  })
}

// Equal weight per observed family (traffic, inventory, operations, forecast),
// not per field. Tolerances are prototype rules, not a learned confidence score.
export function compareSituations(current, past) {
  if (!current || !past || !finite(current.horizonHours) || current.horizonHours <= 0
    || current.horizonHours !== past.horizonHours) return null
  const common = [], differences = [], missing = [], families = []
  const metric = (key, label, unit, a, b, scale) => {
    if (!finite(a) || !finite(b)) { missing.push(`${label} 미기록`); return null }
    const delta = round(a - b)
    if (delta === 0) common.push(`${label} ${a}${unit}`)
    else differences.push({ key, label, unit, current: a, precedent: b, delta })
    return 1 / (1 + Math.abs(delta) / scale)
  }
  const avg = (values) => { const known = values.filter(finite); return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null }
  const a = current.traffic ?? {}, b = past.traffic ?? {}
  if (finite(a.vessels) && finite(b.vessels) && Math.abs(a.vessels - b.vessels) > Math.max(10, a.vessels * 0.5)) return null
  const traffic = avg([
    ['vessels', '계획 선박', '척', 10], ['arriving24h', '24시간 내 도착', '척', 5],
    ['waiting', '대기 선박', '척', 5], ['occupied', '작업 중 선박', '척', 5],
    ['maxBerthDemand', '최대 선석별 후보 선박', '척', 5],
  ].map(([key, label, unit, scale]) => metric(key, label, unit, a[key], b[key], scale)))
  if (finite(traffic)) families.push(traffic)
  const inventory = []
  for (const tank of current.tanks ?? []) {
    const other = past.tanks?.find((t) => t.tank === tank.tank)
    if (!other) { missing.push(`${tank.tank} 시작 재고 미기록`); continue }
    // Do not present opposite starting inventory pressures as the same situation.
    if (tank.minPct !== other.minPct || tank.maxPct !== other.maxPct) return null
    if ((tank.startPct >= tank.maxPct - 5 && other.startPct <= tank.minPct + 5)
      || (tank.startPct <= tank.minPct + 5 && other.startPct >= tank.maxPct - 5)) return null
    if ((tank.startPct >= tank.maxPct - 5 && other.startPct < tank.maxPct - 10)
      || (other.startPct >= tank.maxPct - 5 && tank.startPct < tank.maxPct - 10)
      || (tank.startPct <= tank.minPct + 5 && other.startPct > tank.minPct + 10)
      || (other.startPct <= tank.minPct + 5 && tank.startPct > tank.minPct + 10)) return null
    inventory.push(metric(`tank:${tank.tank}`, `${tank.tank} 시작 재고`, '%', tank.startPct, other.startPct, 5))
  }
  if (finite(avg(inventory))) families.push(avg(inventory))
  else missing.push('시작 탱크 재고 비교 불가')
  const opA = current.operations, opB = past.operations
  if (opA && opB) {
    // A deadline or a fixed operation changes the decision context, even when
    // costs and generic traffic numbers happen to be identical.
    for (const key of ['equipmentCount', 'fixedCount']) if (Boolean(opA[key]) !== Boolean(opB[key])) return null
    const equipmentA = opA.equipment ?? [], equipmentB = [...(opB.equipment ?? [])]
    if (equipmentA.length !== equipmentB.length) return null
    const operationMetrics = []
    for (const outage of equipmentA) {
      const index = equipmentB.findIndex((b) => JSON.stringify(b.berths) === JSON.stringify(outage.berths)
        && (b.leadMin <= 0) === (outage.leadMin <= 0) && Math.abs(b.leadMin - outage.leadMin) <= 360
        && Math.abs(b.durationMin - outage.durationMin) <= 120
        && Math.max(b.durationMin, outage.durationMin) <= 2 * Math.min(b.durationMin, outage.durationMin))
      if (index < 0) return null
      const [other] = equipmentB.splice(index, 1)
      common.push(`설비 중단 선석 ${outage.berths.join(', ')} · ${outage.leadMin <= 0 ? '진행 중' : '예정'}`)
      operationMetrics.push(metric('outageLead', '설비 중단 시작까지', '분', outage.leadMin, other.leadMin, 180))
      operationMetrics.push(metric('outageDuration', '설비 중단 길이', '분', outage.durationMin, other.durationMin, 60))
    }
    const fixedA = opA.fixed ?? [], fixedB = [...(opB.fixed ?? [])]
    if (fixedA.length !== fixedB.length) return null
    for (const fix of fixedA) {
      const index = fixedB.findIndex((b) => b.berth === fix.berth && Math.abs(b.leadMin - fix.leadMin) <= 360)
      if (index < 0) return null
      const [other] = fixedB.splice(index, 1)
      common.push(`고정 접안 선석 ${fix.berth}`)
      operationMetrics.push(metric('fixedLead', '고정 접안까지', '분', fix.leadMin, other.leadMin, 180))
    }
    const dispatchA = opA.dispatch ?? [], dispatchB = [...(opB.dispatch ?? [])]
    if (dispatchA.length !== dispatchB.length) return null
    const deadlines = []
    for (const dispatch of dispatchA) {
      const index = dispatchB.findIndex((d) => JSON.stringify(d.materials) === JSON.stringify(dispatch.materials)
        && dispatch.unit === 'TON' && d.unit === 'TON' && finite(dispatch.tonnes) && dispatch.tonnes > 0 && finite(d.tonnes)
        && Math.max(dispatch.tonnes, d.tonnes) <= 2 * Math.min(dispatch.tonnes, d.tonnes)
        && Math.abs(dispatch.deadlineHours - d.deadlineHours) <= 6)
      if (index < 0) return null
      const [other] = dispatchB.splice(index, 1)
      common.push(`출하 자재 ${dispatch.materials.join(', ')}`)
      deadlines.push(metric('dispatchHours', '출하 마감까지', '시간', dispatch.deadlineHours, other.deadlineHours, 3))
      deadlines.push(metric('dispatchTonnes', '출하 물량', 't', dispatch.tonnes, other.tonnes, 500))
    }
    families.push(avg([
      metric('equipmentCount', '설비 중단', '건', opA.equipmentCount, opB.equipmentCount, 1),
      metric('equipmentMinutes', '계획 구간 설비 중단', '분', opA.equipmentMinutes, opB.equipmentMinutes, 60),
      metric('fixedCount', '고정 접안', '건', opA.fixedCount, opB.fixedCount, 1), ...deadlines, ...operationMetrics,
    ]))
  } else missing.push('설비·고정·출하 조건 미기록')
  if (current.weather && past.weather) {
    if (Math.abs(current.weather.maxWindMs - past.weather.maxWindMs) > 6) return null
    families.push(metric('wind', '당시 예보 최대 풍속', 'm/s', current.weather.maxWindMs, past.weather.maxWindMs, 2))
  }
  else missing.push('당시 예보 미기록 — 사후 관측 풍속은 검색에서 제외')
  const known = families.filter(finite)
  if (known.length < 2 || !finite(traffic)) return null
  const score = avg(known)
  if (traffic < 0.5 || score < 0.65) return null
  return { score, common: [`${current.horizonHours}시간 계획`, ...common], differences,
    missing, comparedFamilies: known.length }
}
