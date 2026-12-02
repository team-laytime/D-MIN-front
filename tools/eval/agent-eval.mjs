#!/usr/bin/env node
// 에이전트 효과 검증 + 회귀 평가. 과거 기준 시각마다 같은 A에서 규칙 B와 Strategy Agent B를 실제로 계산해 비교하고,
// Agent·브리핑의 품질 지표를 모은다. --baseline을 주면 품질이 기준보다 나빠졌을 때 종료 코드 1.
//
//   node tools/eval/agent-eval.mjs [--file real-2025] [--dates 2025-01-15,...] [--limit 60] [--repeat 2]
//                                  [--out .dmin/eval] [--baseline .dmin/eval/baseline.json] [--save-baseline]
//
// 필요: public/data/<file>.json(1년치), ENGINE_URL · PREP_URL · RISK_URL, OPENAI_API_KEY(.env.local 가능).
// 효과 수치는 엔진·리스크 모델의 예측값이다. 고르지 않은 후보의 실제 결과는 관측할 수 없으므로 실제 절감액이 아니다.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { loadEnv } from 'vite'

const root = process.cwd()
for (const [key, value] of Object.entries(loadEnv('development', root, ''))) if (value !== '') process.env[key] ??= value
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const flag = (name) => process.argv.includes(`--${name}`)

const { api, prepare, requestFor } = await import('../../scripts/optimization-agent.js')
const { selectBStrategy } = await import('../../scripts/strategy-agent.js')
const { briefCandidates } = await import('../../scripts/briefing-agent.js')
const { reviewCandidates } = await import('../../scripts/optimization-precedents.js')
const { buildRequest, buildScen, kstIso } = await import('../../src/lib/dataset.js')
const { BASE_PRESET, C_PRESET } = await import('../../src/lib/presets.js')
const { planChange } = await import('../../src/lib/planChange.js')
const { percentile } = await import('../../scripts/plan-actual.js')
const { withTimeBase } = await import('../../src/lib/time.js')

const file = arg('file', 'real-2025')
const limit = Number(arg('limit', 60))
const repeat = Number(arg('repeat', 2))
const outDir = arg('out', join('.dmin', 'eval'))
const dates = (arg('dates', Array.from({ length: 12 }, (_, m) => `2025-${String(m + 1).padStart(2, '0')}-15`).join(',')))
  .split(',').map(d => (d.includes(' ') ? d : `${d} 09:00`))
const source = JSON.parse(await readFile(join(root, 'public', 'data', `${file}.json`), 'utf8'))
const round = (x, n = 1) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** n) / 10 ** n)

/** 엔진 비동기 작업으로 계산하고 리스크를 평가한다(화면 에이전트와 같은 경로). */
async function solve(slot, preset, snapshot, rates) {
  const request = requestFor(snapshot, preset)
  const started = Date.now()
  let job = (await api('engine', '/plan-jobs', 'POST', request)).data
  while (job.status === 'QUEUED' || job.status === 'RUNNING') {
    await delay(2000)
    job = (await api('engine', `/plan-jobs/${encodeURIComponent(job.job_id)}`, 'GET')).data
  }
  if (job.status !== 'SUCCEEDED') return { slot, preset, request, response: null, error: job.error?.detail ?? job.status, ms: Date.now() - started }
  const response = job.result
  let risk = { state: 'unavailable' }
  if (response.plan) {
    try { risk = { state: 'done', data: (await api('risk', '/risks', 'POST', { plan_request: request, plan_response: response, rates })).data } }
    catch (e) { risk = { state: 'error', error: e.message } }
  }
  return { slot, preset, request, response, risk, ms: Date.now() - started }
}

const minutesFrom = (start) => (ts) => Math.round((Date.parse(ts) - Date.parse(start)) / 6e4)
const placementsOf = (result, start) => result.response.plan.vessels.map(v => ({
  vid: v.vessel_id, bid: v.berth, etb: minutesFrom(start)(v.etb), etu: minutesFrom(start)(v.etu), dem: v.demurrage_cents }))
/** 기준 시각부터 72시간 안 탱크 재고가 마지노선 20/80%에서 가장 가까울 때의 여유(%p). */
function tankMargin(response, start) {
  const end = Date.parse(start) + 72 * 36e5
  let margin = Infinity
  for (const t of response.tanks ?? []) {
    (t.levels_t ?? []).forEach((level, i) => {
      if (Date.parse(t.start) + i * t.step_min * 6e4 > end) return
      const pct = level / t.capacity_t * 100
      margin = Math.min(margin, pct - 20, 80 - pct)
    })
  }
  return Number.isFinite(margin) ? round(margin) : null
}
/**
 * B는 전략마다 판정 기준(풍속 중단 기준, 탱크 안전 범위)이 달라 자기 기준으로 평가하면 리스크 건수를 비교할 수 없다.
 * 그래서 모든 후보를 A와 같은 기준(기본 파라미터)으로 다시 평가한 건수(commonCounts)를 효과 지표로 쓴다.
 */
async function commonRisk(result, A, snapshot, rates) {
  if (!result?.response?.plan) return null
  try {
    const { data } = await api('risk', '/risks', 'POST', { plan_request: requestFor(snapshot, BASE_PRESET),
      plan_response: { ...result.response, params: A.response.params }, rates })
    return data.counts
  } catch (e) { return { error: e.message } }
}
const highMedium = (counts) => (counts && !counts.error ? (counts.HIGH ?? 0) + (counts.MEDIUM ?? 0) : null)
function metrics(result, A, start) {
  if (!result?.response?.plan) return { planned: false, status: result?.response?.status ?? result?.error ?? 'skipped' }
  const plan = result.response.plan
  const change = planChange(placementsOf(A, start), placementsOf(result, start))
  return {
    planned: true, presetId: result.preset.id, totalCents: plan.total_cents, extraVsACents: plan.total_cents - A.response.plan.total_cents,
    tankMarginPp: tankMargin(result.response, start), tankViolations: (plan.tank_violation ?? []).length,
    // 자기 기준 판정(참고)과 A 기준 판정(비교용)
    riskHighMediumOwn: highMedium(result.risk?.data?.counts), riskHighMedium: highMedium(result.commonCounts ?? result.risk?.data?.counts),
    riskState: result.risk?.state, sameAsA: change.changedVessels === 0, changeVsA: change.score, solveMs: result.ms,
  }
}

const inOverlap = (date) => (source.overlaps ?? []).some(o => date >= o.start && date <= o.end)
const rows = []
const startedAt = new Date().toISOString()
await mkdir(outDir, { recursive: true })
const out = join(outDir, `run-${startedAt.replace(/[:.]/g, '-')}.json`)
const partial = join(outDir, `run-${startedAt.replace(/[:.]/g, '-')}.partial.json`)
for (const date of dates) {
  if (inOverlap(date)) { rows.push({ date, skipped: '선석 겹침 구간' }); continue }
  const start = kstIso(date)
  const row = { date }
  rows.push(row)
  try {
    const ds = { request: { ...source.request, start }, meta: source.meta, days: source.days }
    let snapshot
    withTimeBase(start, () => { snapshot = buildRequest(buildScen(ds), BASE_PRESET) })
    snapshot.params.solver = { ...snapshot.params.solver, time_limit_s: limit, workers: 3 }
    const { rates, reviewInput } = await prepare(root, file, snapshot)
    const A = await solve('A', BASE_PRESET, snapshot, rates)
    row.A = metrics(A, A, start)
    if (!A.response?.plan) { row.error = `A 미산출 (${row.A.status})`; continue }

    const ruleOption = await selectBStrategy({ snapshot, responseA: A.response, riskA: A.risk, available: false })
    const rule = ruleOption.selection
    const agentRuns = []
    for (let i = 0; i < repeat; i++) {
      const t = Date.now()
      const preset = await selectBStrategy({ snapshot, responseA: A.response, riskA: A.risk })
      agentRuns.push({ preset, ms: Date.now() - t })
    }
    const agentPreset = agentRuns[0].preset
    const buffers = snapshot.vessels.some(v => v.arrival_buffer_h != null && Object.keys(v.work_buffer_h ?? {}).length)
    const same = agentPreset.id === ruleOption.id
    const [Brule, Bagent, C] = await Promise.all([
      solve('B', ruleOption, snapshot, rates),
      same ? null : solve('B', agentPreset, snapshot, rates),
      buffers ? solve('C', C_PRESET, snapshot, rates) : null,
    ])
    const agentB = same ? Brule : Bagent
    for (const r of [Brule, Bagent].filter(Boolean)) r.commonCounts = await commonRisk(r, A, snapshot, rates)
    row.rule = { strategy: rule.strategy, why: rule.rule.why, ...metrics(Brule, A, start) }
    row.agent = {
      strategy: agentPreset.selection.strategy, source: agentPreset.selection.source, fallback: agentPreset.selection.fallback,
      reason: agentPreset.selection.agent?.reason ?? null, evidenceIds: agentPreset.selection.agent?.evidenceIds ?? [],
      evidence: agentPreset.selection.agent?.evidenceIds.length ?? 0, ms: agentRuns.map(r => r.ms),
      stable: agentRuns.every(r => r.preset.selection.strategy === agentPreset.selection.strategy),
      ...metrics(agentB, A, start),
    }
    // 브리핑: 화면과 같은 후보 묶음(A · Agent B · C)
    const results = [A, { ...agentB, slot: 'B' }, ...(C ? [C] : [])].filter(r => r.response)
    const review = reviewCandidates(null, reviewInput, results)
    const t = Date.now()
    const briefing = await briefCandidates({ results, review, asOf: start })
    const items = briefing.status === 'done' ? [...briefing.points, ...briefing.checks] : []
    row.briefing = { status: briefing.status, ms: Date.now() - t, items: items.length, verified: items.filter(x => x.verified).length,
      amountIssues: items.filter(x => x.issues.some(i => i.includes('금액'))).length + (briefing.summaryIssues?.length ?? 0),
      tools: briefing.tools?.length ?? 0, error: briefing.error ?? null }
  } catch (e) {
    row.error = e.message
  }
  console.error(`${date}: ${row.error ?? `rule ${row.rule?.strategy} / agent ${row.agent?.strategy}`}`)
  // 오래 걸리므로 날짜마다 지금까지의 원자료를 남긴다(중간에 끊겨도 다시 계산하지 않게)
  await writeFile(partial, JSON.stringify({ startedAt, file, limit, repeat, rows }, null, 2))
}

// ── 집계 ─────────────────────────────────────────────────────────────
const done = rows.filter(r => r.agent)
const mean = (values) => { const v = values.filter(x => x != null); return v.length ? round(v.reduce((s, x) => s + x, 0) / v.length) : null }
const side = (key) => ({
  planned: done.filter(r => r[key].planned).length,
  meanExtraVsAUsd: mean(done.filter(r => r[key].planned).map(r => r[key].extraVsACents / 100)),
  meanTankMarginGainPp: mean(done.filter(r => r[key].planned && r.A.tankMarginPp != null).map(r => r[key].tankMarginPp - r.A.tankMarginPp)),
  meanRiskHMReduction: mean(done.filter(r => r[key].planned && r.A.riskHighMedium != null && r[key].riskHighMedium != null).map(r => r.A.riskHighMedium - r[key].riskHighMedium)),
  sameAsA: done.filter(r => r[key].sameAsA).length,
  meanChangeVsA: mean(done.filter(r => r[key].planned).map(r => r[key].changeVsA)),
})
const strategyMs = done.flatMap(r => r.agent.ms)
const briefed = done.filter(r => r.briefing)
const quality = {
  dates: done.length, errors: rows.filter(r => r.error).length,
  agentFallback: done.filter(r => r.agent.source === 'rule').length,
  agentStableRate: done.length ? round(done.filter(r => r.agent.stable).length / done.length, 2) : null,
  strategyP50Ms: percentile(strategyMs, 0.5), strategyP95Ms: percentile(strategyMs, 0.95),
  briefingFailures: briefed.filter(r => r.briefing.status !== 'done').length,
  briefingVerifiedRate: round(briefed.reduce((s, r) => s + r.briefing.verified, 0) / Math.max(1, briefed.reduce((s, r) => s + r.briefing.items, 0)), 2),
  briefingAmountIssues: briefed.reduce((s, r) => s + r.briefing.amountIssues, 0),
  briefingP95Ms: percentile(briefed.map(r => r.briefing.ms), 0.95),
}
const effect = {
  agreement: done.filter(r => r.agent.strategy === r.rule.strategy).length,
  rule: side('rule'), agent: side('agent'),
  disagreements: done.filter(r => r.agent.strategy !== r.rule.strategy).map(r => ({
    date: r.date, rule: r.rule.strategy, agent: r.agent.strategy,
    deltaCostUsd: r.agent.planned && r.rule.planned ? round((r.agent.totalCents - r.rule.totalCents) / 100) : null,
    deltaTankMarginPp: r.agent.tankMarginPp != null && r.rule.tankMarginPp != null ? round(r.agent.tankMarginPp - r.rule.tankMarginPp) : null,
    deltaRiskHM: r.agent.riskHighMedium != null && r.rule.riskHighMedium != null ? r.agent.riskHighMedium - r.rule.riskHighMedium : null,
    agentSameAsA: r.agent.sameAsA, ruleSameAsA: r.rule.sameAsA,
  })),
}
const report = { at: startedAt, file, limit, repeat, model: process.env.OPENAI_MODEL || 'gpt-6.2-sol', quality, effect, rows }
await writeFile(out, JSON.stringify(report, null, 2))
if (flag('save-baseline')) await writeFile(join(outDir, 'baseline.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ out, quality, effect }, null, 2))

// ── 회귀 판정 ─────────────────────────────────────────────────────────
const baselinePath = arg('baseline')
if (baselinePath) {
  const base = JSON.parse(await readFile(baselinePath, 'utf8')).quality
  const failures = [
    quality.errors > base.errors && `실행 오류 ${base.errors} → ${quality.errors}`,
    quality.agentFallback > base.agentFallback && `Agent 대체 ${base.agentFallback} → ${quality.agentFallback}`,
    quality.agentStableRate < base.agentStableRate - 0.1 && `선택 안정성 ${base.agentStableRate} → ${quality.agentStableRate}`,
    quality.briefingFailures > base.briefingFailures && `브리핑 실패 ${base.briefingFailures} → ${quality.briefingFailures}`,
    quality.briefingVerifiedRate < base.briefingVerifiedRate - 0.05 && `근거 검증 비율 ${base.briefingVerifiedRate} → ${quality.briefingVerifiedRate}`,
    quality.briefingAmountIssues > base.briefingAmountIssues && `금액 불일치 ${base.briefingAmountIssues} → ${quality.briefingAmountIssues}`,
    quality.strategyP95Ms > Math.max(base.strategyP95Ms * 1.5, 30_000) && `B 판단 p95 ${base.strategyP95Ms} → ${quality.strategyP95Ms}ms`,
  ].filter(Boolean)
  console.log(failures.length ? `회귀: ${failures.join(' · ')}` : '회귀 없음')
  if (failures.length) process.exitCode = 1
}
