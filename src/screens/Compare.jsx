// 후보 비교·확정 (11-25 D-MIN-optimization-front 방식으로 개편)
//  - 후보 3개 = 팀 엔진(CP-SAT)이 파라미터 프리셋마다 낸 계획. 체선료가 낮은 순서로 A, B, C이고 A가 기본 선택이다.
//  - 리스크 = 팀 리스크 모델(berth_risk, POST /risk/risks)에 그 후보의 엔진 요청·응답을 그대로 보내 받은 목록. 화면에서 세지 않는다.
//  - 비교 기준은 후보 A(최저안)뿐이다. 금액과 시각은 전부 엔진 값이고 화면에서 다시 계산하지 않는다.
//  - 배치 그림에서 배를 누르면 산출 근거가 뜨고, 거기서 그 배정을 고정하면 계획 조건이 바뀐다 → 다시 계산하면 엔진이 그 고정을 지킨다.
//  - 확정한 뒤에는 후보 정보를 빼고 확정 일정 · 모니터링(지금 시각 기준) · 판단 근거 · 체선 발생 선박을 위에서 아래로.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Callout, Checkbox, Dialog, SegmentedControl, Spinner, TextArea } from '@blueprintjs/core'
import { NOW, fmt, fmtDur, money, toMin } from '../lib/time.js'
import { spanOf, stateAt } from '../lib/plan.js'
import { SEV, KIND, TANK_SOFT_NOTE, checkRisks, riskLabel, riskShip, sortRisks, tanksOverSafe } from '../lib/risk.js'
import { activePlan, cancelPlan, fixPlan, logActivity, useWorkspace, ws } from '../lib/workspace.js'
import { comparisonContext, solverDiagnosticContext } from '../lib/precedentComparison.js'
import { decisionScope, decisionsFor, newDecisionId } from '../lib/precedentDecision.js'
import { changeText } from '../lib/incidents.js'
import SimilarCases from './SimilarCases.jsx'
import { useApp } from '../state/app.jsx'
import { Panel, Screen, St } from '../ui/kit.jsx'
import { StackSkeleton } from '../ui/Skeleton.jsx'
import PlanGantt, { demCentsOf, hm } from './PlanGantt.jsx'
import LivePreview from './LivePreview.jsx'
import './plan.css'
import './decide.css'

/** 엔진 상태 → 말. FEASIBLE = 제한 시간 안에서 찾은 최선, OPTIMAL = 최적임을 증명함 */
export const engineText = (sim) => (sim.status === 'OPTIMAL' || sim.proven ? '최적 증명' : '제한 시간 안의 최선')
const pctText = (a, b) => {
  if (!b) return '-'
  const p = Math.round(((a - b) / b) * 1000) / 10
  return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`
}
/** 선석 짧은 이름: '1-1', 'B2'는 그대로, 선석이 하나뿐인 부두('7')는 '7부두' */
export const shortBerth = (b, id) => (!b ? id : /^\d+$/.test(b.code) ? `${b.code}부두` : b.code)
const TOP = 4
const EMPTY_DECISION = { reason: '', recheck: '', alternativeSlot: '', reference: null }

function DecisionHistory({ scenarioId }) {
  const revision = useWorkspace()
  const reviews = useMemo(() => {
    try { return decisionsFor(globalThis.localStorage, scenarioId) } catch { return [] }
  }, [scenarioId, revision]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!reviews.length) return null
  return <details className="sc-history">
    <summary>이 브라우저의 판단 기록 {reviews.length}건</summary>
    <ul>{reviews.map((record) => <li key={record.id}>
      <b>{record.at} / v{record.planNo} / 후보 {record.selectedSlot}{record.cancelled && ' / 확정 취소'}</b>
      <p>{record.reason}</p>
      {record.reference && <p>참고 사례 {record.reference.asOf.slice(0, 10)} {record.reference.title}</p>}
    </li>)}</ul>
  </details>
}

const CANDIDATE_LABELS = [['후보 A', '기본'], ['후보 B', '상황형'], ['후보 C', '도착 · 작업 지연 대비']]

function CandidateStatus({ children }) {
  return <span className="chip blue cmp-status" role="status">{children}</span>
}

/** 금액이 바뀌면 이전 값에서 새 값으로 0.65초 동안 세어 올라간다 */
function CountMoney({ cents }) {
  const [shown, setShown] = useState(cents)
  const prev = useRef(cents)
  useEffect(() => {
    const from = prev.current
    prev.current = cents
    if (from === cents) return
    const t0 = performance.now()
    let raf
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 650), e = 1 - (1 - k) ** 3
      setShown(Math.round(from + (cents - from) * e))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [cents])
  return money(shown)
}

export default function Compare() {
  const app = useApp()
  const { scen, recalc, focusId, setFocusId, openVessel, version, current, isScheduler, checks, setCheck, scenarioId,
    pendingIncs, mailDecision, decideMails, undoMailDecision, conditionView: cv, enterConditionView, leaveConditionView, condSel, toggleCondition, condCached } = app
  // 12-03 조건 반영(한 단계 들어감): 체크한 요청을 넣고 계산한 A · B · C를 같은 화면으로 본다. 기준 후보는 app.result 그대로
  const result = cv
    ? { ...app.result, candidates: cv.sims, running: cv.running, pending: cv.pending, runId: cv.runId, stale: false, boot: null,
        availability: cv.availability, calcError: cv.error, conditionView: true }
    : app.result
  const all = cv ? cv.sims : app.all
  const risks = cv ? cv.risks : app.risks
  const baseTotals = Object.fromEntries(app.all.map((s) => [s.id, s.total])) // 조건 반영 때 「기준 대비」
  useWorkspace() // 확정, 취소, 보낸 메일이 바로 보이게 구독
  const [draft, setDraft] = useState(null)
  const [decisionError, setDecisionError] = useState('')
  const attempt = useRef(null)
  const [asking, setAsking] = useState(false)
  const [showCands, setShowCands] = useState(false)
  // 조건 반영 화면에서 확정: 체크한 조건을 서버에 반영(결과는 본 그대로 바로 기준이 됨)한 뒤, 계산이 자리 잡으면 그 후보로 이어서 확정한다
  const [chain, setChain] = useState(null) // {draft, version}
  const [monFilter, setMonFilter] = useState('all')
  const [riskOpen, setRiskOpen] = useState(null) // 리스크 전체 보기 창: 후보 id
  const [riskTab, setRiskTab] = useState('ALL')
  // 배치 그림에서 짚은 배. scroll이면 그 막대로 화면을 옮긴다(표·리스크에서 짚을 때)
  const [focus, setFocus] = useState({ vid: null, seq: 0, scroll: false })
  // risk: 리스크를 눌러 왔으면 배치 그림 카드에 그 리스크 그림을 같이 띄운다(riskSim = 그 리스크의 후보)
  const focusVessel = useCallback((vid, scroll = false, risk = null, riskSim = null) => setFocus((f) => ({ vid, seq: f.seq + 1, scroll, risk, riskSim })), [])
  const onGanttFocus = useCallback((vid) => focusVessel(vid, false), [focusVessel])
  const ganttRef = useRef(null)
  // 배치 결과에서 아직 안 끝난 후보 탭(실시간 계산)을 골랐으면 그 후보 글자. 그 후보가 끝나면 그 후보 배치로 넘어간다
  const [liveSlot, setLiveSlot] = useState(null)
  useEffect(() => {
    if (!liveSlot) return
    if (all.some((s) => s.id === liveSlot)) { setFocusId(liveSlot); setLiveSlot(null) } else if (!result.running) setLiveSlot(null)
  }, [liveSlot, all, result.running, setFocusId])

  // 직전에 보인 금액과 비교해 바뀐 칸을 강조한다
  const shownTotals = useRef({})
  const flash = {}
  for (const s of all) { const p = shownTotals.current[s.id]; if (p !== undefined && p !== s.total) flash[s.id] = true }
  useEffect(() => { shownTotals.current = Object.fromEntries(all.map((s) => [s.id, s.total])) }, [all])

  const ready = scen && all.length > 0
  const range = useMemo(() => (ready ? spanOf(all) : { start: 0, end: 1 }), [ready, all])

  if (!scen || result.loading) {
    return <Screen tab="compare" title="후보 비교·확정">{result.error
      ? <div className="cmp-none">{result.error}</div>
      : <StackSkeleton panels={[['후보 비교', 5, 4], ['배치 결과', 'gantt', 8]]} />}</Screen>
  }
  if (!all.length && (result.boot || result.running)) { // 처음 계산 중이거나, 처음 계산을 버리고 다시 계산 중(아직 A 없음)
    return <Screen tab="compare" title="후보 비교·확정">{cv && <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />}<CompareLoading result={result} /></Screen>
  }
  const scenarioKey = scen.id ?? scen.name
  const vById = Object.fromEntries(scen.vessels.map((v) => [v.id, v]))
  const bById = Object.fromEntries(scen.berths.map((b) => [b.id, b]))
  const vname = (vid) => vById[vid]?.name ?? scen.nameByCall?.[vid.split('-')[0]] ?? vid.split('-')[0]
  const plan = activePlan()
  const fixedNow = current && current.version === version
  const toGantt = (vid, risk = null, riskSim = null) => { focusVessel(vid, Boolean(vid), risk, riskSim); ganttRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }

  // ── 확정 뒤: 확정 일정 · 모니터링 · 판단 근거 · 체선 발생 선박 ─────────────
  if (fixedNow && !showCands && plan) {
    const psim = { id: plan.candId, label: plan.label, placements: plan.placements }
    const monitor = stateAt(psim, scen, NOW).map(({ v, p, phase }) => {
      const shift = v.eta - p.eta // 확정 뒤 계획 조건에서 바뀐 ETA
      const late = phase === 'coming' && v.eta > p.etb
      const verdict = phase === 'left' ? '완료' : phase === 'berthed' ? '작업 중, 계획대로' : phase === 'waiting' ? '도착, 접안 대기'
        : late ? `접안 지연 위험: 도착 예정이 계획 접안보다 ${fmtDur(v.eta - p.etb)} 늦음` : Math.abs(shift) >= 120 ? `ETA ${shift > 0 ? '+' : '−'}${fmtDur(Math.abs(shift))}, 다시 계산 권고` : '계획대로'
      const tone = late ? 'bad' : phase === 'coming' && Math.abs(shift) >= 120 ? 'warn' : 'ok'
      return {
        p, v, phase, shift, verdict, tone,
        phaseText: { left: '이안', berthed: '접안 중', waiting: '정박지 대기', coming: '입항 전' }[phase],
        phaseTone: { left: 'idle', berthed: 'live', waiting: 'warn', coming: 'idle' }[phase],
      }
    })
    const count = (f) => monitor.filter(f).length
    const filters = [
      { value: 'all', label: `전체 ${monitor.length}` },
      { value: 'warn', label: `주의 ${count((m) => m.tone !== 'ok')}` },
      { value: 'berthed', label: `접안 중 ${count((m) => m.phase === 'berthed')}` },
      { value: 'waiting', label: `대기 ${count((m) => m.phase === 'waiting')}` },
      { value: 'coming', label: `입항 전 ${count((m) => m.phase === 'coming')}` },
    ]
    const shown = monitor.filter((m) => monFilter === 'all' || (monFilter === 'warn' ? m.tone !== 'ok' : m.phase === monFilter))
    const prange = spanOf([psim])
    const pdem = plan.placements.filter((p) => p.dem > 0)
    // 11-26 리스크와 반영하지 않은 조건 변경 요청을 따로 (전에 확정한 기록은 한 목록에 '결정 안 한 조건 변경: '을 붙여 두었다)
    const OLD = '결정 안 한 조건 변경: '
    const fixRisks = (plan.uncheckedRisks ?? []).filter((r) => !r.startsWith(OLD))
    const fixSkipped = plan.skippedChanges ?? (plan.uncheckedRisks ?? []).filter((r) => r.startsWith(OLD)).map((r) => r.slice(OLD.length))
    const fixApplied = plan.appliedChanges ?? null // 전에 확정한 기록에는 없음 → 그 칸은 「기록 없음」
    const fixChecked = plan.checkedRisks ?? null
    return (
      <Screen tab="compare" title="접안 계획 확정됨" bodyClass="plan-stack cmp-fixed" actions={<Button icon="comparison" onClick={() => { attempt.current = null; setDecisionError(''); setShowCands(true) }}>후보 비교 다시 보기</Button>}>
        <div className="cmp-banner">
          <div className="cmp-banner-mark">확정</div>
          <div>
            <h2>접안 계획 v{plan.no}, {plan.label}{plan.preset ? ` (${plan.preset.label})` : ''}</h2>
            <p><span className="num">{plan.at}</span> {plan.who} 확정 · {plan.placements.length}척 · 체선 발생 {pdem.length}척 · 고정 {plan.placements.filter((p) => p.fixed).length}척</p>
          </div>
          <div className="cmp-banner-total"><span className="tiny">예상 체선료</span><b className="num">{money(plan.total)}</b></div>
        </div>
        {/* 11-26 통보 상태는 뺌. 판단 근거 · 체선 발생 선박은 후보 비교처럼 모니터링 밑에 */}
        <div className="stack">
          <Panel code="BERTH PLAN" title="확정 일정 · 부두별 배치" bodyClass="pg-body" ref={ganttRef}>
            <GanttLegend keys={['bar', 'dem', 'wait', 'pin', 'night']} />
            <PlanGantt sim={psim} scen={scen} range={prange} focus={focus} onFocus={onGanttFocus} onOpenCard={(vid) => openVessel(plan.candId, vid, { mode: 'card' })} />
          </Panel>
          <Panel code="PLAN-MONITOR" title="확정안 모니터링"
            actions={<SegmentedControl size="small" value={monFilter} onValueChange={setMonFilter} options={filters} />}>
            <div className="cmp-scroll">
              <table className="dt cmp-monitor">
                <thead><tr><th>선박</th><th>화물</th><th>부두</th><th>현재</th><th>도착(ETA)</th><th>계획 접안</th><th>계획 이안</th><th className="r">체선료</th><th>판정</th></tr></thead>
                <tbody>{shown.map((m) => <tr key={m.p.vid} className={`click ${m.tone !== 'ok' ? 'warn' : ''} ${focus.vid === m.p.vid ? 'on' : ''}`} onClick={() => toGantt(m.p.vid)}>
                  <td className="strong">{m.p.fixed && '🔒 '}{m.p.name}</td><td className="small">{m.p.product}, {m.p.dir}</td><td>{m.p.berth}</td><td><St tone={m.phaseTone}>{m.phaseText}</St></td>
                  <td className="num">{fmt(m.v.eta)}{m.shift !== 0 && <span className="small muted"> (확정 때 {fmt(m.p.eta)})</span>}</td>
                  <td className="num strong">{fmt(m.p.etb)}</td><td className="num">{fmt(m.p.etu)}</td>
                  <td className={`r num ${m.p.dem ? 'c-red' : 'muted'}`}>{money(m.p.dem)}</td>
                  <td><St tone={m.tone}>{m.verdict}</St></td>
                </tr>)}</tbody>
              </table>
            </div>
          </Panel>
          <Panel code="FIX-NOTE" title="판단 근거" pad actions={<Button size="small" icon="undo" disabled={!isScheduler} onClick={() => {
            try { cancelPlan('스케줄러 확정 취소'); attempt.current = null; setDecisionError('') }
            catch (error) { setDecisionError(`취소 기록을 저장하지 못했습니다. ${error.message}`) }
          }}>확정 취소</Button>}>
            {/* 11-26 작업자 판단 근거 → 조건(반영 / 반영 안 함) → 리스크(확인 / 확인 안 함) */}
            <section className="fix-sec">
              <h4>작업자 판단 근거</h4>
              <p className="fix-reason">{plan.reason}</p>
              {plan.decision?.alternativeSlot && <p className="small">경합안 {plan.decision.alternativeSlot}</p>}
              {plan.decision?.reference && <p className="small">참고 사례 {plan.decision.reference.asOf.slice(0, 10)} {plan.decision.reference.title}</p>}
              {plan.decision?.recheck && <p className="small">재검토 조건 {plan.decision.recheck}</p>}
            </section>
            <section className="fix-sec">
              <h4>조건 변경 요청</h4>
              <FixList title="반영함" items={fixApplied} tone="ok" empty="반영한 요청 없음" />
              <FixList title="반영하지 않음" note="이 계획에 넣지 않고 확정했습니다" items={fixSkipped} tone="skip" empty="반영하지 않은 요청 없음" />
            </section>
            <section className="fix-sec">
              <h4>리스크</h4>
              <FixList title="확인함" items={fixChecked} tone="ok" empty="확인한 리스크 없음" />
              <FixList title="확인하지 않음" items={fixRisks} tone="warn" empty="확인하지 않은 리스크 없음" />
            </section>
            {decisionError && <p className="small c-red" role="alert">{decisionError}</p>}
            {isScheduler && <DecisionHistory scenarioId={scenarioKey} />}
          </Panel>
          <DemList title="체선 발생 선박" items={[...pdem].sort((a, b) => b.dem - a.dem).map((p) => ({ vid: p.vid, name: p.name, berth: p.berth, etb: p.etb, cents: p.dem }))} focusVid={focus.vid} onPick={toGantt} />
        </div>
      </Screen>
    )
  }

  if (cv && !all.length) {
    return (
      <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack">
        <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />
        <Callout intent="danger" icon="error" title="조건 반영 결과가 없습니다">{cv.error ?? '이 조건으로는 후보를 찾지 못했습니다.'}</Callout>
      </Screen>
    )
  }
  if (!all.length) {
    const availability = result.availability
    const context = availability && solverDiagnosticContext(scen, availability)
    return (
      <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack"
        actions={isScheduler && <>
          {fixedNow && plan && <Button icon="comparison" onClick={() => setShowCands(false)}>확정 일정 보기</Button>}
          <Button icon="refresh" disabled={result.running} onClick={recalc}>다시 계산</Button>
        </>}>
        {result.running ? <Callout intent="primary" icon={<Spinner size={16} />}>후보를 다시 계산하고 있습니다.</Callout>
          : <Callout intent={availability ? 'warning' : 'danger'} title={availability ? '후보 비교를 진행할 수 없습니다' : '후보가 없습니다'}>
            {result.error ?? result.calcError ?? '계산 결과가 비어 있습니다.'}
            {availability && <ul className="sc-candidate-status">{availability.map((candidate) => (
              <li key={candidate.slot}><b>후보 {candidate.slot}</b>{' '}
                {candidate.available ? '산출'
                  : candidate.reason === 'depends_on_a' ? '미실행 (후보 A에 의존)'
                    : `미산출 (${candidate.status ?? '상태 미확인'})`}
                {Number.isFinite(candidate.timeLimit) && ` · 계산 한도 ${candidate.timeLimit}초`}
              </li>
            ))}</ul>}
          </Callout>}
        {!result.running && isScheduler && context && <SimilarCases context={context} />}
      </Screen>
    )
  }

  const best = all[0]
  const focusSim = all.find((s) => s.id === focusId) ?? best
  const scope = decisionScope(scen, version, focusSim, all)
  const currentDraft = draft?.scope === scope ? draft : EMPTY_DECISION
  const updateDraft = (patch) => setDraft((previous) => ({ ...(previous?.scope === scope ? previous : EMPTY_DECISION), ...patch, scope }))

  // ── 확정 전: 후보 3개 비교 + 배치 그림 + 바뀐 선박 + 확정 ──────────────────
  // 반영 여부를 정하지 않은 조건 변경 메일과 그 「반영하면?」 미리 계산(app.jsx가 백그라운드에서 돌림)
  const mails = pendingIncs.map((inc) => ({ inc }))
  const incStatus = (inc) => ws.inbox[`inc:${scenarioId}:${inc.id}`]?.status
  const decidedIncs = scen.incidents.filter((i) => i.change && ['applied', 'dismissed'].includes(incStatus(i))).map((inc) => ({ inc, status: incStatus(inc) }))
  const showReq = Boolean(mailDecision) || mails.length > 0 || decidedIncs.length > 0 // 조건 반영 화면에서도 체크박스는 그대로 둔다
  const cols = all
  const currentRisks = Object.fromEntries(all.map((candidate) => [candidate.id,
    risks[candidate.id]?.subject === candidate ? risks[candidate.id] : { state: 'running' }]))
  const riskOf = (id) => currentRisks[id] ?? { state: 'running' }
  const focusRisk = riskOf(focusSim.id)
  const toCheck = checkRisks(focusRisk.data)
  const checkKey = (k) => `${version}:${focusSim.id}:${k}`
  // 확인하지 않은 리스크와 결정하지 않은 조건 변경 요청이 남아 있으면 확정할 때 함께 묻고 기록에 따로 남긴다
  //   (11-26 결정 안 한 조건 변경 요청은 이 계획에 반영하지 않은 채 확정한 것)
  const uncheckedRisks = toCheck.filter((r) => !checks[checkKey(r.id)]).map((r) => riskLabel(r, vname))
  const checkedRisks = toCheck.filter((r) => checks[checkKey(r.id)]).map((r) => riskLabel(r, vname))
  // 조건 변경 요청: 반영한 것 · 반영하지 않기로 한 것 · 결정하지 않은 것(= 반영하지 않고 확정)
  const incText = (inc) => `${changeText(scen, inc)} (${inc.from})`
  const appliedChanges = scen.incidents.filter((i) => i.change && incStatus(i) === 'applied').map(incText)
  const skippedChanges = [...scen.incidents.filter((i) => i.change && incStatus(i) === 'dismissed'), ...mails.map(({ inc }) => inc)].map(incText)
  const checkTotal = toCheck.length
  const checkedN = toCheck.filter((r) => checks[checkKey(r.id)]).length
  const blocked = result.stale || result.running || result.settling // 조건 반영 결과로 확정하면 조건을 먼저 반영한 뒤 이어서 확정(chain)
  // 11-26 처음 열 때 A만 먼저 보이고 B · C는 뒤에서 계산 중 (그동안 확정 · 조건 변경 결정은 기다린다)
  const waitBC = result.pending > 0
  const pend = CANDIDATE_LABELS.slice(CANDIDATE_LABELS.length - result.pending)
  // 12-04 계산이 끝났는데 배치를 못 찾은 후보(엔진 NO_PLAN 등). 그 칸만 「배치 못 찾음」으로 두고 나머지 후보로 비교 · 확정한다
  const failed = result.running ? [] : CANDIDATE_LABELS.filter(([id]) => !all.some((s) => s.id === id.slice(-1))
    && (result.availability ?? []).some((x) => x.slot === id.slice(-1) && !x.available))
  const failNote = (id) => (result.availability ?? []).find((x) => x.slot === id.slice(-1))?.reason === 'depends_on_a' ? '후보 A가 없어 계산하지 않음' : '배치 못 찾음'
  const incomplete = all.length + failed.length < CANDIDATE_LABELS.length // 아직 계산 중인 후보가 있음
  const pendingCells = [...pend.map(([id]) => <td key={id} className="muted">—</td>),
    ...failed.map(([id]) => <td key={id} rowSpan={5} className="cmp-failed">{failNote(id)}</td>)] // 실패 칸은 다섯 줄을 한 칸으로
  const restCells = pend.map(([id]) => <td key={id} className="muted">—</td>) // rowSpan으로 덮인 실패 칸은 둘째 줄부터 빼고 그린다
  const riskWait = focusRisk.state === 'running'
  const context = comparisonContext(scen, focusSim, all, currentRisks)
  const reference = currentDraft.reference && (!currentDraft.reference.currentRiskId ||
    riskOf(currentDraft.reference.currentRiskSlot).data?.risks?.some((r) => r.id === currentDraft.reference.currentRiskId)) ? currentDraft.reference : null
  const fix = (force, d = currentDraft) => {
    if (!isScheduler || blocked || incomplete || riskWait || (force && attempt.current?.scope !== scope)) return
    setDecisionError('')
    if (cv) { // 체크한 조건을 계획에 반영(서버 결정 한 번)하고, 그 버전 계산이 끝나면 아래 RunOnce가 이어서 확정한다
      setChain({ draft: { reason: d.reason, alternativeSlot: d.alternativeSlot, recheck: d.recheck }, version })
      decideMails(cv.incIds, { onlyChosen: true }).then((ok) => { if (!ok) setChain(null) })
      return
    }
    try {
      if (attempt.current?.scope !== scope) attempt.current = { scope, id: newDecisionId() }
      if ((uncheckedRisks.length || mails.length) && !force) { setAsking(true); return }
      fixPlan({ cand: focusSim, scen, version, reason: d.reason.trim() || '(사유 미입력)',
        uncheckedRisks, checkedRisks, appliedChanges, skippedChanges, requestId: attempt.current.id, candidates: all, risks: currentRisks,
        alternativeSlot: d.alternativeSlot, reference, recheck: d.recheck.trim() })
      setAsking(false); setDraft(null); setShowCands(false)
    } catch (error) { setDecisionError(`확정 기록을 저장하지 못했습니다. ${error.message}`) }
  }
  const pick = (id) => { setAsking(false); setDecisionError(''); setLiveSlot(null); setFocusId(id) }
  const computingSlot = result.running && pend.length ? pend[0][0].slice(-1) : null // 지금 푸는 후보(차례로 푼다)
  const liveTabs = pend.map(([id], i) => ({ value: `live:${id.slice(-1)}`, label: `${id} · ${id.slice(-1) === computingSlot ? '계산 중' : '대기'}`, prev: i ? pend[i - 1][0] : null }))
  const liveOn = liveSlot && pend.some(([id]) => id.slice(-1) === liveSlot)
  const pickRisk = (simId, r) => { pick(simId); toGantt(riskShip(r), r, simId) }


  const minTotal = Math.min(...all.map((s) => s.total))
  // 배치 그림: 「반영하면?」 열을 고르면 그 계획을, 기준은 그 계획을 만든 후보
  const gSim = focusSim
  const gRef = best

  // 흐리게: 조건이 바뀌었거나, 다시 계산 중이라 보이는 후보가 앞 계산 값일 때만. B · C를 계산하는 동안 이미 끝난 후보(이번 계산)는 선명하게
  const shownStale = result.stale && !result.running
  const dim = shownStale ? 'stale' : ''
  const td = (sim, children, extra = '') => <td key={sim.id} className={`${extra} ${sim.id === focusSim.id ? 'on' : ''}`} onClick={() => pick(sim.id)}>{children}</td>
  const riskCell = (sim) => {
    const rk = riskOf(sim.id)
    if (rk.state === 'running') return <span className="muted">—</span>
    if (rk.state === 'error') return <span className="c-red small">{rk.error}</span>
    const list = checkRisks(rk.data)
    const low = rk.data.counts?.LOW ?? 0
    if (!list.length) return <span className="c-green small">높음·중간 리스크 없음{low ? ` · 낮음 ${low}건` : ''}</span>
    return (
      <>
        <ul className="cmp-risk-list">{list.slice(0, TOP).map((r) => (
          <li key={r.id} title={r.title} onClick={(e) => { e.stopPropagation(); pickRisk(sim.id, r) }}>
            <span className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</span><span className="cmp-risk-t">{riskLabel(r, vname)}</span>
          </li>
        ))}</ul>
        <button type="button" className="cmp-risk-more" onClick={(e) => { e.stopPropagation(); setRiskTab('ALL'); setRiskOpen(sim.id) }}>
          {list.length > TOP ? `외 ${list.length - TOP}건 · ` : ''}전체 {rk.data.risks.length}건 보기
        </button>
      </>
    )
  }
  const demOf = (sim) => sim.placements.filter((p) => p.dem.cents > 0)

  return (
    <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack">

      {/* 12-03 「계획 조건이 바뀌었습니다 · 다시 계산」 안내는 띄우지 않는다(저장된 결과를 불러오는 사이에도 떠서). 다시 계산은 계획 조건 화면에서 */}
      {cv && <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />}
      {result.calcError && <Callout intent="danger" icon="error" title="다시 계산하지 못했습니다">{result.calcError}</Callout>}
      {chain && !cv && chain.version !== version && !result.stale && !result.running && !result.settling && !incomplete && !riskWait &&
        <RunOnce run={() => { const d = { ...EMPTY_DECISION, ...chain.draft }; setChain(null); setDraft({ ...d, scope }); fix(false, d) }} />}

      {/* 11-26 위: 후보 비교 표와 조건 변경 요청을 나란히(요청은 표 높이에 맞추고 넘치면 스크롤, 없으면 표가 꽉 차게). 이 안으로 확정은 맨 아래 */}
      <div className="stack">
        <div className={`cmp-top ${showReq ? 'with-req' : ''}`}>
            <Panel code="CAND-REPORT" title="후보 비교" data-tour="cards">
              <table className="dt cmp-report">
                <colgroup><col className="cmp-c-label" />{cols.map((s) => <col key={s.id} />)}{[...pend, ...failed].map(([id]) => <col key={id} />)}</colgroup>
                <thead><tr><th />{cols.map((sim) => <th key={sim.id} className={sim.id === focusSim.id ? 'on' : ''} onClick={() => pick(sim.id)}>
                  <button type="button" className="cmp-col"><span className="plan-radio" aria-hidden="true" />{sim.label}<span className="cmp-col-sub">{sim.preset?.label}</span>{sim.total === minTotal && <span className="chip green">최저</span>}{sim.sameAsA && <span className="chip" title="이 후보의 조건으로 풀어도 후보 A와 배치가 같습니다">A와 같음</span>}{tanksOverSafe(sim).length > 0 && <span className="chip amber" title={`${TANK_SOFT_NOTE}: ${tanksOverSafe(sim).join(' · ')}`}>안전 범위 최소 초과</span>}</button>
                  {result.running && !waitBC ? <CandidateStatus>계산 중</CandidateStatus>
                    : riskOf(sim.id).state === 'running' && <CandidateStatus>리스크 계산 중</CandidateStatus>}
                </th>)}{pend.map(([id, sub]) => <th key={id}><span className="cmp-col">{id}<span className="cmp-col-sub">{sub}</span></span><CandidateStatus>계산 중</CandidateStatus></th>)}{failed.map(([id, sub]) => <th key={id} className="cmp-failed-h"><span className="cmp-col">{id}<span className="cmp-col-sub">{sub}</span></span></th>)}</tr></thead>
                <tbody>
                  <tr><th>총 예상 체선료</th>{cols.map((sim) => td(sim,
                    <><span className={`cmp-money ${dim}`}><CountMoney cents={sim.total} /></span>
                      {cv && baseTotals[sim.id] != null && sim.total != null && <span className={`cmp-vs-base ${sim.total < baseTotals[sim.id] ? 'c-green' : sim.total > baseTotals[sim.id] ? 'c-red' : 'muted'}`}>
                        기준 대비 {sim.total === baseTotals[sim.id] ? '같음' : `${sim.total < baseTotals[sim.id] ? '−' : '+'}${money(Math.abs(sim.total - baseTotals[sim.id]))}`}</span>}</>,
                    `num cmp-total ${flash[sim.id] ? 'flash' : ''}`))}{pendingCells}</tr>
                  <tr><th>최저안 대비</th>{cols.map((sim) => td(sim, sim.total === minTotal ? '가장 낮음' : `+${money(sim.total - minTotal)} (${pctText(sim.total, minTotal)})`, `num ${dim} ${sim.total === minTotal ? 'c-green' : 'muted'}`))}{restCells}</tr>
                  <tr><th>체선 발생</th>{cols.map((sim) => { const d = demOf(sim); return td(sim, <>{d.length}척 <span className="muted small">· {hm(d.reduce((s, p) => s + p.dem.excessMin, 0))}</span></>, `num ${dim}`) })}{restCells}</tr>
                  <tr><th>고정한 배</th>{cols.map((sim) => td(sim, `${sim.placements.filter((p) => p.fixed).length}척`, `num ${dim}`))}{restCells}</tr>
                  <tr className="cmp-risk-row"><th>리스크</th>{cols.map((sim) => td(sim, riskCell(sim)))}{restCells}</tr>
                </tbody>
              </table>
            </Panel>
          {showReq && <div className="cmp-top-side">
              <MailDecide scen={scen} mails={mails} decided={decidedIncs} decision={mailDecision} onDecide={decideMails} onUndo={undoMailDecision} onTry={enterConditionView}
                sel={condSel} onToggle={toggleCondition} isCached={condCached} shownIds={cv?.incIds ?? []}
                canEdit={isScheduler} running={result.running || waitBC || Boolean(chain)} />
          </div>}
        </div>

          <Panel code="BERTH PLAN" title={liveOn ? `배치 결과 · 후보 ${liveSlot} · ${liveSlot === computingSlot ? '실시간 계산 중' : '계산 대기'}`
            : `배치 결과 · ${gSim.label}${gSim.preset ? ` (${gSim.preset.label})` : ''}${shownStale ? ' · 다시 계산 전 값' : ''}`} bodyClass="pg-body" data-tour="order" ref={ganttRef}
            actions={<>
              <SegmentedControl size="small" value={liveOn ? `live:${liveSlot}` : gSim.id}
                options={[...cols.map((s) => ({ value: s.id, label: s.label })), ...liveTabs.map(({ value, label }) => ({ value, label }))]}
                onValueChange={(v) => (v.startsWith('live:') ? setLiveSlot(v.slice(5)) : pick(v))} />
            </>}>
            {liveOn ? <LivePreview key={`${result.runId}-${liveSlot}`} runId={result.runId} slot={liveSlot} computing={liveSlot === computingSlot}
              waitFor={liveTabs.find((t) => t.value === `live:${liveSlot}`)?.prev} />
              : <>
                <GanttLegend keys={['bar', 'dem', 'wait', 'pin', 'night']} />
                <PlanGantt sim={gSim} sims={cols} refId={gRef.id} scen={scen} range={range} focus={focus} onFocus={onGanttFocus} loading={shownStale}
                  risks={riskOf(gSim.id).data?.risks ?? []} onOpenCard={(vid) => openVessel(focusSim.id, vid, { mode: 'evidence' })} />
              </>}
          </Panel>

          <DemList title={`${focusSim.label} 체선 발생 선박`} focusVid={focus.vid} onPick={toGantt}
            items={demOf(focusSim).sort((a, b) => b.dem.cents - a.dem.cents).map((p) => ({ vid: p.vid, name: vname(p.vid), berth: shortBerth(bById[p.bid], p.bid), etb: p.etb, cents: p.dem.cents, min: p.dem.excessMin }))} />
          {isScheduler && !incomplete && <SimilarCases key={scope} context={context} reference={reference} blocked={blocked}
            onReference={(record) => updateDraft({ reference: record ? { ...record, scope } : null })} />}

          <Panel code="PLAN-DECIDE" title="이 안으로 확정" data-tour="decide" pad actions={<SegmentedControl size="small" intent="primary" value={focusSim.id} options={all.map((s) => ({ value: s.id, label: s.id }))} onValueChange={pick} />}>
            <div className="risk-decision stack">
              <div className="risk-amount">
                <span className="strong">{focusSim.label}, {focusSim.preset?.label}</span>
                <span className="risk-total num"><CountMoney cents={focusSim.total} /></span>
                <span className="small muted">최저안 대비 <span className={`num ${focusSim.total === minTotal ? 'c-green' : ''}`}>{focusSim.total === minTotal ? '가장 낮음' : `+${money(focusSim.total - minTotal)}`}</span></span>
              </div>
              <div className="cmp-checks" data-tour="risks">
                <div className="cmp-checks-head">
                  <b>확인할 리스크</b>
                  {!riskWait && (focusRisk.state === 'error' ? <span className="c-red small">계산 못 함</span>
                    : <span className={`small ${checkedN < checkTotal ? 'c-amber' : 'c-green'}`}><span className="num">{checkTotal}</span>건 중 <span className="num">{checkedN}</span>건 확인</span>)}
                </div>
                {focusRisk.state === 'error' && <p className="small c-red">{focusRisk.error}</p>}
                {focusRisk.state === 'done' && checkTotal === 0 && <p className="small c-green">높음·중간 리스크가 없습니다.</p>}
                {toCheck.map((r) => (
                  <div key={r.id} className={`cmp-check ${checks[checkKey(r.id)] ? 'done' : ''}`}>
                    <Checkbox checked={Boolean(checks[checkKey(r.id)])} disabled={!isScheduler} aria-label={`${riskLabel(r, vname)} 확인`}
                      onChange={(e) => { const on = e.currentTarget.checked; setCheck(checkKey(r.id), on); logActivity('리스크', on ? '리스크 확인' : '확인 해제', `${focusSim.label}, ${KIND[r.kind] ?? r.kind}`, riskLabel(r, vname)) }} />
                    <button type="button" className="cmp-check-t" title={r.title} onClick={() => toGantt(riskShip(r), r, focusSim.id)}>
                      <span className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</span>
                      <span>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
                    </button>
                  </div>
                ))}
              </div>
              <div className="risk-reason-field">
                <label htmlFor="risk-reason">판단 근거</label>
                <TextArea id="risk-reason" fill rows={3} value={currentDraft.reason} disabled={!isScheduler} onChange={(e) => updateDraft({ reason: e.currentTarget.value })} placeholder="어떤 조건과 비용 차이로 이 안을 골랐나요?" />
              </div>
              <div className="risk-reason-field">
                <label htmlFor="competing-candidate">경합한 후보</label>
                <div className="bp6-html-select"><select id="competing-candidate" value={currentDraft.alternativeSlot}
                  disabled={!isScheduler} onChange={(e) => updateDraft({ alternativeSlot: e.currentTarget.value })}>
                  <option value="">선택 안 함</option>
                  {all.filter((s) => s.id !== focusSim.id).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select></div>
              </div>
              <div className="risk-reason-field">
                <label htmlFor="decision-recheck">재검토 조건</label>
                <TextArea id="decision-recheck" fill rows={2} value={currentDraft.recheck} disabled={!isScheduler}
                  onChange={(e) => updateDraft({ recheck: e.currentTarget.value })} placeholder="어떤 조건이 바뀌면 다시 비교하나요?" />
              </div>
              {reference && <p className="small">참고 사례 {reference.asOf.slice(0, 10)} {reference.title}</p>}
              {decisionError && <p className="small c-red" role="alert">{decisionError}</p>}
              {result.stale && !result.running && <p className="small c-amber">계획 조건이 바뀌어 다시 계산한 뒤에 확정할 수 있습니다.</p>}
              {asking && attempt.current?.scope === scope ? (
                <Callout className="risk-confirmation" intent="warning" icon="warning-sign">
                  <p className="small"><b>{[uncheckedRisks.length && `확인하지 않은 리스크 ${uncheckedRisks.length}건`, mails.length && `결정하지 않은 조건 변경 요청 ${mails.length}건`].filter(Boolean).join(' · ')}</b>이 확정 기록에 함께 남습니다.{mails.length > 0 && ' 결정하지 않은 요청은 반영하지 않은 것으로 남고 이 계획에 들어가지 않습니다.'}</p>
                  <div className="risk-buttons"><Button size="small" onClick={() => setAsking(false)}>돌아가기</Button><Button size="small" intent="warning" onClick={() => fix(true)}>그래도 확정</Button></div>
                </Callout>
              ) : <Button intent="primary" icon="endorsed" fill disabled={!isScheduler || blocked || Boolean(chain) || incomplete || riskWait} onClick={() => fix(false)}>{chain ? '조건 반영 중…' : cv ? `조건 ${cv.incIds.length}건 반영하고 ${focusSim.label}로 확정` : `${focusSim.label}로 확정`}</Button>}
              {isScheduler && <DecisionHistory scenarioId={scenarioKey} />}
            </div>
          </Panel>
          {fixedNow && <Button icon="arrow-left" onClick={() => setShowCands(false)}>확정 화면으로</Button>}
      </div>

      <RiskDialog sim={all.find((s) => s.id === riskOpen)} rk={riskOpen ? riskOf(riskOpen) : null} tab={riskTab} setTab={setRiskTab} vname={vname}
        onClose={() => setRiskOpen(null)} onPick={(r) => { const id = riskOpen; setRiskOpen(null); pickRisk(id, r) }} />
    </Screen>
  )
}

/**
 * 11-25 조건 변경 요청: 받은 메일 중 반영할 것을 골라 한꺼번에 결정한다. 고른 것은 반영, 나머지는 반영 안 함으로 모두 해소.
 * 체크한 조합마다 A · B · C를 계산해 저장해 두고, 체크를 바꾸면 그 조합의 후보로 바뀐다. 계획 조건 반영은 확정할 때 한 번.
 */
function MailDecide({ scen, mails, decided, decision, onDecide, onUndo, onTry, sel, onToggle, isCached, shownIds, canEdit, running }) {
  // 12-03 체크박스는 계속 켜고 끈다. 체크한 조합을 계산해 둔 적이 있으면 바로 그 후보로 바뀌고, 처음이면 「조건 반영」으로 계산한다.
  //   계획 조건은 확정할 때 체크한 것만 반영한다 — 그 전에는 체크를 풀면 그대로 되돌아간다.
  const ids = mails.map(({ inc }) => inc.id)
  const picked = sel.filter((id) => ids.includes(id))
  const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
  const showing = picked.length > 0 && same(picked, shownIds)
  const applied = decided.filter((d) => d.status === 'applied')
  return (
    <Panel code="CHANGE-REQ" title={`조건 변경 요청 ${mails.length + decided.length}건`} pad
      actions={decision && <Button size="small" icon="undo" disabled={!canEdit || running} onClick={onUndo} title="마지막으로 반영한 조건을 되돌립니다(그 전 후보로 바로 돌아감)">되돌리기</Button>}>
      <ul className="md-list">
        {decided.map(({ inc, status }) => (
          <li key={inc.id} className={`md-done ${status === 'applied' ? 'on' : 'off'}`}>
            <Checkbox checked={status === 'applied'} disabled aria-label={`${inc.title} ${status === 'applied' ? '반영됨' : '반영 안 함'}`} />
            <span><span className={`sev ${status === 'applied' ? 'ok' : 'low'}`}>{status === 'applied' ? '반영됨' : '반영 안 함'}</span> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>
        ))}
        {mails.map(({ inc }) => (
          <li key={inc.id} className={sel.includes(inc.id) ? 'pick' : ''}>
            <Checkbox checked={sel.includes(inc.id)} disabled={!canEdit || running} onChange={() => onToggle(inc.id)} aria-label={`${inc.title} 반영`} />
            <span><span className="sev mail">{inc.kind}</span> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>
        ))}
      </ul>
      <div className="md-foot">
        <span className="small">{decided.length ? <>반영됨 <b>{applied.length}</b>건 · </> : null}체크 <b>{picked.length}</b>건</span>
        {!mails.length ? <span className="small muted">모두 정했습니다</span>
          : !picked.length ? <span className="small muted">체크하면 그 조건으로 계산해 봅니다</span>
            : showing ? <span className="small c-green">이 조건의 후보를 보는 중</span>
              : <Button size="small" intent="primary" icon="arrow-right" disabled={!canEdit || running}
                  title="체크한 조건을 넣고 A · B · C를 계산해 봅니다. 계획 조건은 확정할 때 반영합니다"
                  onClick={() => onTry(picked)}>{isCached(picked) ? '저장한 결과 보기' : `조건 반영 (${picked.length}건)`}</Button>}
      </div>
    </Panel>
  )
}

/** 12-03 조건 반영 띠: 지금 보는 후보가 어떤 조건을 넣은 것인지 · 기준으로 돌아가기(체크 모두 풀기) */
function ConditionBar({ scen, cv, onBack }) {
  const incs = cv.incIds.map((id) => scen.incidents.find((i) => i.id === id)).filter(Boolean)
  return (
    <div className="cond-bar" role="region" aria-label="조건 반영">
      <Button icon="arrow-left" onClick={onBack}>기준으로</Button>
      <div className="cond-bar-body">
        <b>조건 반영 {cv.running ? '· 계산 중' : ''}</b>
        <span className="small">계획 조건은 아직 그대로입니다. 아래 후보는 이 조건 {incs.length}건을 넣고 계산한 값이고, 이 후보로 확정하면 조건도 함께 반영됩니다.</span>
        <ul className="cond-bar-list">{incs.map((inc) => <li key={inc.id}><span className="sev mail">{inc.kind}</span> {changeText(scen, inc)}</li>)}</ul>
      </div>
    </div>
  )
}

/** 마운트될 때 한 번 run을 부른다(조건 반영 뒤 이어서 확정) */
function RunOnce({ run }) {
  useEffect(() => { run() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** 배치 그림 범례 */
function GanttLegend({ keys, refLabel = '후보 A' }) {
  const L = {
    bar: ['', '접안 ~ 이안'], dem: ['dem', '체선 구간'], wait: ['wait', '정박지 대기 중 체선 시작'], pin: ['pin', '고정한 배'],
    chg: ['chg', `${refLabel}와 부두가 다른 배`], night: ['night', '야간 20~06시'],
  }
  return <div className="pg-legend">{keys.map((k) => <span key={k}><i className={L[k][0]} />{L[k][1]}</span>)}</div>
}

/** 체선 발생 선박 (큰 순). 누르면 배치 그림에서 짚는다 */
function DemList({ title, items, focusVid, onPick }) {
  const sum = items.reduce((s, x) => s + x.cents, 0)
  return (
    <Panel code="DEMURRAGE" title={title} desc={`${items.length}척 · ${money(sum)}`} pad={false}>
      {items.length === 0 ? <p className="cmp-none">체선이 생기는 선박이 없습니다.</p> : (
        <div className="cmp-scroll short">
          <table className="dt cmp-dem">
            <tbody>{items.map((x) => (
              <tr key={x.vid} className={`click ${focusVid === x.vid ? 'on' : ''}`} onClick={() => onPick(x.vid)}>
                <td><span className="strong">{x.name}</span><span className="tiny muted">{x.berth} · {fmt(x.etb)} 접안</span></td>
                <td className="r num"><span className="c-red">{money(x.cents)}</span>{x.min ? <span className="tiny muted">{hm(x.min)}</span> : null}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}

/** 리스크 전체 보기 창: 심각도 탭, 한 줄을 누르면 배치 그림에서 그 배를 짚는다 */
function RiskDialog({ sim, rk, tab, setTab, vname, onClose, onPick }) {
  const data = rk?.data
  const list = data ? sortRisks(data.risks) : []
  const shown = tab === 'ALL' ? list : list.filter((r) => r.severity === tab)
  return (
    <Dialog isOpen={Boolean(sim && data)} onClose={onClose} title={sim ? `${sim.label} 리스크 · 전체 ${list.length}건` : ''} className="cmp-risk-dialog">
      {data && <>
        <div className="cmp-rd-tabs">
          <SegmentedControl size="small" value={tab} onValueChange={setTab} options={[
            { value: 'ALL', label: `전체 ${list.length}` }, { value: 'HIGH', label: `높음 ${data.counts.HIGH}` }, { value: 'MEDIUM', label: `중간 ${data.counts.MEDIUM}` }, { value: 'LOW', label: `낮음 ${data.counts.LOW}` },
          ]} />
        </div>
        <ul className="cmp-rd-list">{shown.map((r) => (
          <li key={r.id} title={r.title} className="click" onClick={() => onPick(r)}>
            <span className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</span>
            <span className="cmp-rd-body">{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
          </li>
        ))}</ul>
        {data.notes?.length > 0 && <p className="cmp-rd-note">{data.notes.join(' · ')}</p>}
      </>}
    </Dialog>
  )
}

/** 11-26 확정 판단 근거의 한 묶음 (반영함 · 확인하지 않음 등). items가 null이면 그 확정 때는 기록하지 않던 항목 */
function FixList({ title, note, items, tone, empty }) {
  return (
    <div className={`fix-list ${tone}`}>
      <div className="fix-list-h"><b>{title}</b> <span className="num">{items ? `${items.length}건` : '기록 없음'}</span>{note && items?.length > 0 && <span className="tiny muted"> · {note}</span>}</div>
      {items?.length ? <ul>{items.map((r, i) => <li key={i}>{r}</li>)}</ul> : items && <p className="tiny muted">{empty}</p>}
    </div>
  )
}

function CompareLoading({ result }) {
  const [slot, setSlot] = useState('A') // 처음엔 A부터 푼다
  const computing = result.running ? 'A' : null
  return (
    <div className="stack">
      <div className="cmp-top">
        <Panel code="CAND-REPORT" title="후보 비교">
          <table className="dt cmp-report">
            <colgroup><col className="cmp-c-label" />{CANDIDATE_LABELS.map(([id]) => <col key={id} />)}</colgroup>
            <thead><tr><th />{CANDIDATE_LABELS.map(([id, sub]) => <th key={id}><span className="cmp-col">{id}<span className="cmp-col-sub">{sub}</span></span><CandidateStatus>계산 중</CandidateStatus></th>)}</tr></thead>
            <tbody>
              {['총 예상 체선료', '최저안 대비', '체선 발생', '고정한 배', '리스크'].map((row) => (
                <tr key={row}><th>{row}</th>{CANDIDATE_LABELS.map(([id]) => <td key={id} className="muted">—</td>)}</tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel code="BERTH PLAN" title={`배치 결과 · 후보 ${slot} · ${slot === computing ? '실시간 계산 중' : '계산 대기'}`} bodyClass="pg-body"
        actions={<SegmentedControl size="small" value={slot} onValueChange={setSlot}
          options={CANDIDATE_LABELS.map(([id]) => ({ value: id.slice(-1), label: `${id} · ${id.slice(-1) === computing ? '계산 중' : '대기'}` }))} />}>
        <LivePreview key={`${result.runId}-${slot}`} runId={result.runId} slot={slot} computing={slot === computing}
          waitFor={CANDIDATE_LABELS[CANDIDATE_LABELS.findIndex(([id]) => id.endsWith(slot)) - 1]?.[0]} />
      </Panel>
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div>
  )
}
