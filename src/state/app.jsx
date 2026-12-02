// 화면 전체가 공유하는 상태 한 곳. 화면 컴포넌트는 props 대신 useApp()으로 읽는다.
// 데이터셋은 계획 조건을 보여 주고, 「최적화」 버튼이 서버의 순차 MCP 에이전트를 시작한다.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { buildRequest, buildScen, candidateAvailability, fetchRisks, loadDataset, loadIndex, newRun, rankSims, recalc as engineRecalc, scenarioIdOf, vesselIdOf } from '../lib/dataset.js'
import { cancelOptimization, forgetOptimization, optimizationStep, savedOptimization, saveOptimization, submitOptimization, watchOptimization } from '../lib/optimizationRun.js'
import { cacheClear } from '../lib/cache.js'
import { setTimeBase } from '../lib/time.js'
import { applyChange } from '../lib/incidents.js'
import { BASE_PRESET, presetsFor } from '../lib/presets.js'
import { diffScen } from '../lib/scenDiff.js'
import { ROLES, activePlan, canUse, groupOf, logActivity, nowText, recordChange, resetWorkspace, restoreAlertStatus, setAlertStatus, setRole, useWorkspace, ws } from '../lib/workspace.js'
import { TOUR as TOUR_ALL } from '../tour.js'
import { resetContract } from './useContract.js'
import { resetDemurrage } from './useDemurrage.js'

const TOUR = TOUR_ALL.filter((s) => groupOf(s.tab === 'risk' ? 'compare' : s.tab)).map((s) => (s.tab === 'risk' ? { ...s, tab: 'compare' } : s))

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
const EMPTY_DRAFT = { selId: null, judgment: null, mail: {} }

function calculationState(results, version, at) {
  const availability = candidateAvailability(results)
  const available = results.map((r, i) => ({ ...r, slot: availability[i].slot })).filter(r => r.response?.plan)
  return { sims: rankSims(available), availability, version, error: null, running: false, at }
}

export function AppProvider({ children }) {
  const wsRev = useWorkspace()

  // ── 데이터셋 ───────────────────────────────────────────────────────
  const [datasets, setDatasets] = useState([])
  const [scenarioId, setScenarioIdRaw] = useState(null)
  const [dataset, setDataset] = useState(null)
  const [loadError, setLoadError] = useState(null)
  // 시나리오: 편집은 editScen(draft => { ... })로 복사본을 고쳐 통째로 바꾼다. 바뀔 때마다 version이 오른다.
  const [scenState, setScenState] = useState({ scen: null, version: 0 })
  const scenRef = useRef(scenState)
  const scenarioIdRef = useRef(scenarioId)
  const replaceScen = useCallback((next) => { scenRef.current = next; setScenState(next) }, [])
  // 후보: 엔진 결과. version = 이 후보들을 계산한 계획 조건 버전(지금 버전과 다르면 다시 계산 필요).
  const [calc, setCalc] = useState({ sims: [], version: 0, error: null, running: false, at: null })
  const calcRef = useRef(calc)
  calcRef.current = calc

  // 「단독 반영 시」 미리 계산 결과 (아래 '반영하면?' 부분 설명 참고)
  const [whatIf, setWhatIf] = useState({})
  const whatIfRef = useRef(whatIf)
  whatIfRef.current = whatIf
  const bootRef = useRef(null)
  const abortRef = useRef(null)
  const runRef = useRef(null)
  const stopFollowing = useCallback(() => {
    abortRef.current?.abort()
    const id = runRef.current
    if (id) void cancelOptimization(id).catch(() => {})
    runRef.current = null
    forgetOptimization()
  }, [])

  const followRun = useCallback(async (id, v, ctl, resumed = false) => {
    let shown = -1
    let preparedShown = false
    await watchOptimization(id, ctl.signal, (run, results) => {
      if (ctl.signal.aborted) return
      const running = run.status === 'running'
      const changed = shown !== results.length
      if (changed) {
        shown = results.length
        const prepared = results.find(r => r.request)?.request
        const cur = scenRef.current
        if (prepared && !preparedShown && cur.version === v) {
          preparedShown = true
          const rates = new Map(prepared.vessels.filter(ship => Object.keys(ship.rate_t_per_h ?? {}).length)
            .map(ship => [vesselIdOf(ship), ship.rate_t_per_h]))
          replaceScen({ version: v, scen: { ...cur.scen,
            request: { ...cur.scen.request, vessels: prepared.vessels },
            ratesReady: true,
            vessels: cur.scen.vessels.filter(ship => rates.has(ship.id)).map(ship => {
              const perBerth = rates.get(ship.id)
              return { ...ship, rates: perBerth, compat: Object.keys(perBerth) }
            }),
          } })
        }
      }
      const progress = optimizationStep(run)
      setCalc(c => {
        if (!changed && c.running === running && c.progress === progress) return c
        const next = changed ? calculationState(results, v, null) : c
        return { ...next, running, progress, at: running ? null : nowText().slice(0, 16),
          pending: running ? 3 - results.length : 0, review: run.review ? { ...run.review, runId: id } : null, briefing: run.briefing ?? null,
          error: run.error ?? (run.status === 'cancelled' ? '최적화를 취소했습니다.' : null) }
      })
      if (!running) {
        runRef.current = null
        if (!resumed) logActivity('계산', `최적화 ${run.status === 'done' ? '완료' : '종료'}`, scenRef.current.scen.name,
          results.map(r => `${r.slot} ${r.response?.status ?? r.reason}`).join(', '))
      }
    })
  }, [replaceScen])

  const open = useCallback(async (id) => {
    setLoadError(null)
    if (scenarioIdRef.current && scenarioIdRef.current !== id) stopFollowing()
    bootRef.current?.abort()
    const ctl = new AbortController(); bootRef.current = ctl
    if (scenarioIdRef.current !== id) {
      setMailDecision(null)
      setChecks({})
      setWhatIf({})
    }
    if (scenRef.current.scen && scenarioIdRef.current !== id) {
      replaceScen({ scen: null, version: scenRef.current.version + 1 })
      setCalc({ sims: [], version: 0, error: null, running: false, at: null })
    }
    setScenarioIdRaw(id)
    const ds = await loadDataset(id)
    if (ctl.signal.aborted) return
    setTimeBase(ds.request.start)
    const scen = buildScen(ds)
    scenarioIdRef.current = id
    setDataset(ds)
    const v = scenRef.current.version + 1
    const saved = savedOptimization()
    if (saved?.scenarioId === id) {
      Object.assign(scen, saved.conditions)
      for (const ship of scen.vessels) if (ship.id in saved.etas) ship.eta = saved.etas[ship.id]
    }
    replaceScen({ scen, version: v })
    const results = (ds.results ?? []).map(r => r.response?.plan && !r.request ? { ...r, request: buildRequest(scen, r.preset) } : r)
    setCalc(calculationState(results, v, ds.built_at))
    setWhatIf({})
    if (saved?.scenarioId !== id) return
    abortRef.current = ctl
    runRef.current = saved.id
    setCalc(c => ({ ...c, running: true, progress: '최적화 진행 상태 확인 중' }))
    void followRun(saved.id, v, ctl, true).catch(e => {
      if (ctl.signal.aborted) return
      runRef.current = null
      if (e.status === 404) forgetOptimization()
      setCalc(c => ({ ...c, running: false, pending: 0, error: e.message }))
    })
  }, [followRun, replaceScen, stopFollowing])

  useEffect(() => {
    // 11-26 1년치 데이터셋은 기본 기준 시각으로 연다 (상단에서 날짜 · 시각을 고른다)
    loadIndex().then((idx) => { setDatasets(idx); const d = idx.at(-1); if (d) return open(d.kind === 'year' ? scenarioIdOf(d.id, d.default_start) : d.id) })
      .catch((e) => { if (e.name !== 'AbortError') setLoadError(e.message) })
  }, [open])

  const setScenarioId = useCallback((id) => {
    if (id === scenarioIdRef.current) return
    logActivity('시나리오', '데이터셋 전환', id, `${scenarioIdRef.current} → ${id}`)
    open(id).catch((e) => { if (e.name !== 'AbortError') setLoadError(e.message) })
  }, [open])

  const { scen, version } = scenState
  const editScen = useCallback((fn) => {
    const prev = scenRef.current
    const draft = structuredClone(prev.scen)
    fn(draft)
    replaceScen({ scen: draft, version: prev.version + 1 })
    for (const change of diffScen(prev.scen, draft)) recordChange(scenarioIdRef.current, change)
  }, [replaceScen])

  const recalc = useCallback(async () => {
    const { scen: s, version: v } = scenRef.current
    if (!s || runRef.current) return
    abortRef.current?.abort()
    const ctl = new AbortController(); abortRef.current = ctl
    const id = crypto.randomUUID()
    runRef.current = id
    setCalc({ sims: [], version: v, running: true, pending: 3, error: null, at: null, progress: '최적화 준비 중' })
    const request = buildRequest(s, BASE_PRESET)
    request.params.solver = { ...request.params.solver, time_limit_s: s.params.solver?.time_limit_s ?? 300, workers: 2 }
    const { blocks, fixes, params } = s
    logActivity('계산', '최적화 요청', s.name, `계획 조건 v${v}`)
    try {
      saveOptimization({ id, scenarioId: scenarioIdRef.current, conditions: { blocks, fixes, params },
        etas: Object.fromEntries(s.vessels.map(ship => [ship.id, ship.eta])) })
      // 이미 통보한 확정안(같은 데이터·기준 시각)이 있으면 함께 보내 Review Agent가 재통보 부담을 비교하게 한다
      const fixed = activePlan()
      const notified = fixed?.decision?.asOf === s.request.start && fixed.decision.scenarioId === (s.id ?? s.name)
        ? { planNo: fixed.no, placements: fixed.placements.map(({ vid, bid, etb, etu, dem }) => ({ vid, bid, etb, etu, dem })) } : null
      await submitOptimization(id, scenarioIdRef.current.split('@')[0], request, notified)
      if (ctl.signal.aborted) { await cancelOptimization(id); return }
      await followRun(id, v, ctl)
    } catch (e) {
      if (ctl.signal.aborted) return
      if (e.status && e.status < 500) forgetOptimization()
      setCalc(c => ({ ...c, running: false, pending: 0, error: e.message }))
    } finally {
      if (runRef.current === id) runRef.current = null
    }
  }, [followRun])

  const cancelRun = useCallback(async () => {
    const id = runRef.current
    if (!id) return
    try { await cancelOptimization(id) }
    catch (e) {
      if (e.status === 404) stopFollowing() // 접수 응답이 오면 recalc가 엔진 작업을 취소한다.
      else setCalc(c => ({ ...c, error: e.message }))
      if (e.status === 404) setCalc(c => ({ ...c, running: false, pending: 0, error: '최적화를 취소했습니다.' }))
    }
  }, [stopFollowing])

  // 11-25 리스크: 후보가 바뀔 때마다 팀 리스크 모델(POST /risk/risks)로 후보마다 계산한다(약 5초). 계획과 따로 실패할 수 있다.
  //   risks[simId] = {state: 'running'|'done'|'error', data, error}. 다시 계산하는 동안에는 직전 결과를 흐리게 보인다.
  const [risks, setRisks] = useState({})
  const risksRef = useRef(risks)
  risksRef.current = risks
  useEffect(() => {
    if (!calc.sims.length) return
    const ctl = new AbortController()
    // 먼저 표시한 A의 요청과 응답이 같으면 B · C가 도착해도 A 리스크를 유지한다.
    const keep = (entry, sim) => entry?.state === 'done' && entry.subject.req === sim.req && entry.subject.resp === sim.resp
    setRisks((prev) => Object.fromEntries(calc.sims.map((sim) => [
      sim.id, sim.risk ? { ...sim.risk, subject: sim }
        : keep(prev[sim.id], sim) ? { ...prev[sim.id], subject: sim } : { state: 'running', data: null, error: null, subject: sim },
    ])))
    for (const s of calc.sims) {
      if (s.risk || keep(risksRef.current[s.id], s)) continue
      if (!s.req) { setRisks((r) => ({ ...r, [s.id]: { state: 'error', data: null, error: '요청 원문이 없어 리스크를 계산하지 못했습니다', subject: s } })); continue }
      fetchRisks(s.req, s.resp, ctl.signal)
        .then((data) => { if (!ctl.signal.aborted) setRisks((r) => ({ ...r, [s.id]: { state: 'done', data, error: null, subject: s } })) })
        .catch((e) => { if (!ctl.signal.aborted && e.name !== 'AbortError') setRisks((r) => ({ ...r, [s.id]: { state: 'error', data: null, error: e.message, subject: s } })) })
    }
    return () => ctl.abort()
  }, [calc.sims])

  const result = useMemo(() => ({
    candidates: calc.sims,
    error: loadError ?? (scen ? null : '데이터셋을 불러오는 중입니다'),
    loading: !scen && !loadError, progress: calc.progress,
    stale: !!scen && calc.version !== version, // 계획 조건이 후보 계산 뒤에 바뀜
    running: calc.running, pending: calc.pending ?? 0, calcError: calc.error, calcAt: calc.at,
    availability: calc.version === version ? calc.availability : null,
    review: calc.version === version ? calc.review : null,
    briefing: calc.version === version ? calc.briefing : null,
    // 11-25 엔진 baseline은 "다른 스케줄러가 미리 세워 둔 기존 계획"으로 가정한다(사용자 결정).
    //   지금은 계획 조건의 탱크 재고 흐름에만 쓰고(scen.tanks[].base), 후보안과 비교하는 화면에는 아직 넣지 않았다.
    baseline: null,
  }), [calc, scen, version, loadError])
  const all = result.candidates

  // ── 11-25 「반영하면?」 미리 계산 ─────────────────────────────────────
  //   반영 여부를 정하지 않은 조건 변경 메일마다, 지금 계획 조건 + 그 변경 하나로 후보 A · B · C를 엔진에 미리 돌려 둔다(한 단계만).
  //   결정(decideMails)은 여러 메일을 한꺼번에: 고른 것은 반영, 나머지는 반영 안 함으로 모두 해소된다. 하나만 반영하고 미리 계산이
  //   끝나 있으면 그 A · B · C로 바로 바꾸고, 여럿이면 다시 계산한다. 결정 뒤에는 더 나아가지 않고 「결정 되돌리기」로 전으로 돌아간다.
  // 최적화가 끝난 뒤 메일 하나와 후보 하나씩 차례로 미리 계산한다.
  //   whatIf[`${version}:${incId}`] = {state: 'running'|'done'|'error', sims[A,B,C], t0, error}
  const pendingIncs = useMemo(() => (scen?.incidents ?? []).filter((i) => {
    const s = ws.inbox[`inc:${scenarioIdRef.current}:${i.id}`]?.status
    return i.change && s !== 'applied' && s !== 'dismissed'
  }), [scen, wsRev]) // eslint-disable-line react-hooks/exhaustive-deps
  const pendingKey = pendingIncs.map((i) => i.id).join(',') // 체크 같은 다른 기록 변경에는 미리 계산을 멈추지 않게
  const pendingRef = useRef(pendingIncs)
  pendingRef.current = pendingIncs
  const whatIfKey = useCallback((incId) => `${scenRef.current.version}:${incId}`, [])
  const [wiTick, setWiTick] = useState(0) // 엔진이 바빠(429) 못 한 미리 계산을 1분 뒤 다시 돌리는 신호
  useEffect(() => {
    if (!scen || !calc.progress || calc.running || calc.pending || calc.version !== version || all.length < 3) return
    const todo = pendingIncs.filter((i) => !whatIfRef.current[`${version}:${i.id}`])
    if (!todo.length) return
    const ctl = new AbortController()
    const put = (key, patch) => setWhatIf((w) => ({ ...w, [key]: { ...w[key], ...patch } }))
    ;(async () => {
      for (const inc of todo) {
        if (ctl.signal.aborted) return
        const key = `${version}:${inc.id}`
        put(key, { state: 'running', incId: inc.id, t0: Date.now() })
        try {
          const d = structuredClone(scen)
          applyChange(d, inc, true)
          const results = await engineRecalc(d, ctl.signal, presetsFor(d, all))
          put(key, { state: 'done', sims: rankSims(results) })
        } catch (e) {
          if (e.name === 'AbortError') { setWhatIf((w) => { const n = { ...w }; delete n[key]; return n }); return }
          if (/가득|429|Too Many/.test(e.message)) { // 엔진이 바쁨: 1분 뒤 다시
            put(key, { state: 'queued' })
            setTimeout(() => { setWhatIf((w) => { const n = { ...w }; delete n[key]; return n }); setWiTick((t) => t + 1) }, 60000)
            return
          }
          put(key, { state: 'error', error: e.message })
        }
      }
    })()
    return () => ctl.abort()
  }, [scen, version, calc.running, calc.pending, calc.version, all, pendingKey, wiTick]) // eslint-disable-line react-hooks/exhaustive-deps

  const [tab, setTab] = useState('home')
  const [focusId, setFocusId] = useState('A')
  // 메일함에서 처음 펼칠 분류(왼쪽 메뉴의 「돌발 상황」을 누르면 'incident')
  const [mailFilter, setMailFilter] = useState('all')
  useEffect(() => {
    setFocusId((id) => (all.some((c) => c.id === id) ? id : all[0]?.id ?? 'A'))
  }, [all])

  // 선박 카드. at = 지도 시각(지도에서 열 때만), mode = 'card' | 'evidence'
  const [drawer, setDrawer] = useState(null)
  const openVessel = useCallback((simId, vid, opts = {}) => setDrawer({ simId, vid, at: opts.at ?? null, mode: opts.mode ?? 'card' }), [])
  const closeDrawer = useCallback(() => setDrawer(null), [])
  const drawerSim = drawer && (drawer.simId === 'existing' ? scen?.existing : all.find((s) => s.id === drawer.simId) ?? all[0] ?? scen?.existing) // 운영 현황의 기존 계획

  const role = ws.roleId ? ROLES[ws.roleId] : null
  const isScheduler = ws.roleId === 'scheduler'

  // 권한 밖 화면을 가리키면 그 계정의 첫 화면으로 보낸다.
  const go = useCallback((target) => {
    const next = target === 'risk' ? 'compare' : target === 'report' ? 'mail' : target
    const g = groupOf(next)
    setTab(ws.roleId && g && !canUse(ws.roleId, g) ? ROLES[ws.roleId].home : next)
  }, [])

  // 리스크 확인 체크(스케줄러). 키는 `${candId}:${riskKey}`.
  const [checks, setChecks] = useState({})
  const setCheck = useCallback((key, on) => setChecks((c) => ({ ...c, [key]: on })), [])

  const plan = activePlan()
  const current = useMemo(() => (plan
    ? { candId: plan.candId, label: plan.label, total: plan.total, reason: plan.reason, version: plan.version, planNo: plan.no, status: `확정 v${plan.no}` }
    : null), [plan, wsRev]) // eslint-disable-line react-hooks/exhaustive-deps

  const [reportDraft, setReportDraftRaw] = useState(EMPTY_DRAFT)
  const setReportDraft = useCallback((patch) => setReportDraftRaw((d) => ({ ...d, ...patch })), [])

  // 받은 메일(조건 변경 요청)을 「반영」하면 그 change가 계획 조건에 들어간다(되돌리면 뺀다): ETA · 부두 사용 불가 · 고정 · 엔진 조절값
  //   11-25 미리 계산(whatIf)이 끝나 있으면 다시 계산하지 않고 그 A · B · C로 바로 바꾼다. 바꿨으면 true
  const applyIncident = useCallback((incId, on) => {
    const v0 = scenRef.current.version
    const pre = on ? whatIfRef.current[`${v0}:${incId}`] : null
    const fresh = calcRef.current.version === v0 && !calcRef.current.running
    editScen((d) => {
      const inc = d.incidents.find((i) => i.id === incId)
      if (inc) applyChange(d, inc, on)
    })
    if (pre?.state === 'done' && fresh) {
      setCalc({ sims: pre.sims, version: scenRef.current.version, error: null, running: false, at: nowText().slice(0, 16) })
      return true
    }
    return false
  }, [editScen])

  // ── 11-25 조건 변경 결정 (후보 비교) ─────────────────────────────────
  //   mailDecision = {applied: [incId], dismissed: [incId], at, snap: {scen, version, calc, whatIf, statuses}} — 되돌리기용으로 결정 전 상태를 통째로 둔다
  const [mailDecision, setMailDecision] = useState(null)
  const mailDecisionRef = useRef(null)
  mailDecisionRef.current = mailDecision
  const alertIdOf = (incId) => `inc:${scenarioIdRef.current}:${incId}`
  const decideMails = useCallback((applyIds) => {
    const { scen: s0, version: v0 } = scenRef.current
    const c0 = calcRef.current
    const pend = pendingRef.current
    if (!pend.length) return
    const statuses = Object.fromEntries(pend.map((i) => [alertIdOf(i.id), ws.inbox[alertIdOf(i.id)] ?? null]))
    const keep = Object.fromEntries(Object.entries(whatIfRef.current).filter(([k]) => k.startsWith(`${v0}:`)))
    const pre = applyIds.length === 1 ? whatIfRef.current[`${v0}:${applyIds[0]}`] : null
    const fresh = c0.version === v0 && !c0.running
    if (applyIds.length) editScen((d) => { for (const i of d.incidents) if (applyIds.includes(i.id)) applyChange(d, i, true) })
    for (const i of pend) setAlertStatus(alertIdOf(i.id), applyIds.includes(i.id) ? 'applied' : 'dismissed', `[${i.kind}] ${i.title}`)
    setMailDecision({ scenarioId: scenarioIdRef.current, applied: applyIds, dismissed: pend.filter((i) => !applyIds.includes(i.id)).map((i) => i.id), at: nowText(), snap: { scen: s0, version: v0, calc: c0, whatIf: keep, statuses } })
    logActivity('입력', '조건 변경 결정', `반영 ${applyIds.length}건 · 반영 안 함 ${pend.length - applyIds.length}건`)
    if (!applyIds.length) { if (!fresh) recalc(); return } // 반영 없음: 조건이 이미 바뀌어 있었으면 그대로 다시 계산
    if (pre?.state === 'done' && fresh) setCalc({ sims: pre.sims, version: scenRef.current.version, error: null, running: false, at: nowText().slice(0, 16) })
    else recalc()
  }, [editScen, recalc]) // eslint-disable-line react-hooks/exhaustive-deps
  const undoMailDecision = useCallback(() => {
    const md = mailDecisionRef.current
    if (!md) return
    if (md.scenarioId !== scenarioIdRef.current) { setMailDecision(null); return } // 다른 기준 시각에서 한 결정은 되살리지 않는다
    abortRef.current?.abort()
    const v = scenRef.current.version + 1
    replaceScen({ scen: md.snap.scen, version: v })
    const c = md.snap.calc
    setCalc({ ...c, running: false, version: c.version === md.snap.version ? v : c.version })
    setWhatIf((w) => ({ ...w, ...Object.fromEntries(Object.values(md.snap.whatIf).map((e) => [`${v}:${e.incId}`, e])) }))
    for (const [id, prev] of Object.entries(md.snap.statuses)) restoreAlertStatus(id, prev)
    setMailDecision(null)
    logActivity('입력', '조건 변경 결정 되돌림', `반영 ${md.applied.length}건 · 반영 안 함 ${md.dismissed.length}건 취소`)
  }, [replaceScen])

  // 사용법 투어. 스케줄러 업무 흐름을 따라가므로 스케줄러 계정에만 있다.
  const [tourIdx, setTourIdx] = useState(null)
  const showTourStep = useCallback((i) => {
    const s = TOUR[i]
    setTourIdx(i)
    setDrawer(null)
    if (s.tab === 'compare') setFocusId(all[0]?.id ?? 'A')
    setTab(s.tab)
    s.do?.({ result, openVessel })
  }, [all, result, openVessel])
  const tour = useMemo(() => ({
    steps: TOUR,
    index: tourIdx,
    start: () => showTourStep(0),
    end: () => { setTourIdx(null); setDrawer(null) },
    next: () => (tourIdx < TOUR.length - 1 ? showTourStep(tourIdx + 1) : (setTourIdx(null), setDrawer(null))),
    prev: () => tourIdx > 0 && showTourStep(tourIdx - 1),
  }), [tourIdx, showTourStep])

  const [resetKey, setResetKey] = useState(0)
  const login = useCallback((id) => { setRole(id); setTab(ROLES[id].home) }, [])
  const logout = useCallback(() => { setRole(null); setDrawer(null); setTourIdx(null) }, [])
  // 시연 초기화: 확정 기록·리스크 확인·입력을 처음 값으로 되돌리고 운영 현황으로 돌아간다.
  const resetDemo = useCallback(() => {
    stopFollowing()
    bootRef.current?.abort()
    setCalc({ sims: [], version: 0, error: null, running: false, at: null })
    resetWorkspace()
    resetContract() // 11-26 계약 문서 담당 화면(문서 등록 · 추출값 검토)도 처음으로
    resetDemurrage() // 11-27 체선료 청구 화면(고치기 · 저장 시나리오)도 처음으로
    setChecks({})
    setMailDecision(null)
    setWhatIf({})
    setReportDraftRaw(EMPTY_DRAFT)
    setDrawer(null)
    setTourIdx(null)
    setFocusId('A')
    setResetKey((k) => k + 1)
    setTab('home')
    // 11-26 저장해 둔 엔진 · 리스크 계산 결과도 지워 후보를 처음부터 다시 계산한다 (하역 속도 전처리 결과는 계산 결과가 아니라 남긴다)
    newRun()
    cacheClear(['plan:', 'risk:']).then(() => { if (scenarioIdRef.current) open(scenarioIdRef.current) })
  }, [open, stopFollowing])

  const value = {
    wsRev, role, isScheduler, login, logout, resetDemo, resetKey,
    datasets, dataset, scenarioId, setScenarioId, scen, scenInput: scen, editScen, version, result, all, recalc, cancelRun,
    tab, go, focusId, setFocusId,
    drawer, drawerSim, openVessel, closeDrawer,
    checks, setCheck, current, tour, reportDraft, setReportDraft, risks,
    whatIf, whatIfKey, pendingIncs, mailDecision: mailDecision?.scenarioId === scenarioId ? mailDecision : null, decideMails, undoMailDecision,
    mailFilter, setMailFilter, applyIncident,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
