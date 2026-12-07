import DataTable from "../common/DataTable.jsx";
import Sev from "../precedents/primitives/Sev.jsx";
import PlanStack from "../planning/primitives/PlanStack.jsx";
import ComparisonScroll from "./primitives/ComparisonScroll.jsx";
import GanttBody from "../timeline/primitives/GanttBody.jsx";
import ComparisonNone from "./primitives/ComparisonNone.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useWorkspace, activePlan, cancelPlan, ws, fixPlan } from "../../stores/workspace.js";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { spanOf, stateAt } from "../../utils/plan.js";
import Screen from "../common/Screen.jsx";
import StackSkeleton from "../skeleton/StackSkeleton.jsx";
import ConditionBar from "./ConditionBar.jsx";
import CompareLoading from "./CompareLoading.jsx";
import { CANDIDATE_LABELS, EMPTY_DECISION, TOP } from "../../utils/views/Compare.js";
import { NOW, fmtDur, money, fmt } from "../../utils/time.js";
import { Button, SegmentedControl, Callout, Spinner } from "@blueprintjs/core";
import Panel from "../common/Panel.jsx";
import GanttLegend from "./GanttLegend.jsx";
import PlanGantt from "../timeline/PlanGantt.jsx";
import St from "../common/St.jsx";
import FixList from "./FixList.jsx";
import DecisionHistory from "./DecisionHistory.jsx";
import DemList from "./DemList.jsx";
import { solverDiagnosticContext, comparisonContext } from "../../utils/precedentComparison.js";
import SimilarCases from "../precedents/SimilarCases.jsx";
import { decisionScope, newDecisionId } from "../../utils/precedentDecision.js";
import { checkRisks, riskLabel, riskShip, SEV } from "../../utils/risk.js";
import { changeText } from "../../utils/incidents.js";
import CompareView from "./CompareView.jsx";
import { useRecommendation } from "./Recommendation.jsx";
function Compare() {
  const app = useApp();
  const {
    scen,
    recalc,
    focusId,
    setFocusId,
    openVessel,
    version,
    current,
    isScheduler,
    checks,
    setCheck,
    scenarioId,
    pendingIncs,
    mailDecision,
    decideMails,
    undoMailDecision,
    conditionView: cv,
    enterConditionView,
    leaveConditionView,
    condSel,
    toggleCondition,
    condCached
  } = app;
  // 12-03 조건 반영(한 단계 들어감): 체크한 요청을 넣고 계산한 A · B · C를 같은 화면으로 본다. 기준 후보는 app.result 그대로
  const result = cv ? {
    ...app.result,
    candidates: cv.sims,
    running: cv.running,
    pending: cv.pending,
    runId: cv.runId,
    stale: false,
    boot: null,
    availability: cv.availability,
    calcError: cv.error,
    conditionView: true
  } : app.result;
  const all = cv ? cv.sims : app.all;
  const risks = cv ? cv.risks : app.risks;
  const baseTotals = Object.fromEntries(app.all.map(s => [s.id, s.total])); // 조건 반영 때 「기준 대비」
  useWorkspace(); // 확정, 취소, 보낸 메일이 바로 보이게 구독
  const [draft, setDraft] = useState(null);
  const [seenCase, setSeenCase] = useState(null);
  const [decisionError, setDecisionError] = useState('');
  const attempt = useRef(null);
  const [asking, setAsking] = useState(false);
  const [showCands, setShowCands] = useState(false);
  // 조건 반영 화면에서 확정: 체크한 조건을 서버에 반영(결과는 본 그대로 바로 기준이 됨)한 뒤, 계산이 자리 잡으면 그 후보로 이어서 확정한다
  const [chain, setChain] = useState(null); // {draft, version}
  const [monFilter, setMonFilter] = useState('all');
  const [riskOpen, setRiskOpen] = useState(null); // 리스크 전체 보기 창: 후보 id
  const [riskTab, setRiskTab] = useState('ALL');
  // 배치 그림에서 짚은 배. scroll이면 그 막대로 화면을 옮긴다(표·리스크에서 짚을 때)
  const [focus, setFocus] = useState({
    vid: null,
    seq: 0,
    scroll: false
  });
  // risk: 리스크를 눌러 왔으면 배치 그림 카드에 그 리스크 그림을 같이 띄운다(riskSim = 그 리스크의 후보)
  const focusVessel = useCallback((vid, scroll = false, risk = null, riskSim = null) => setFocus(f => ({
    vid,
    seq: f.seq + 1,
    scroll,
    risk,
    riskSim
  })), []);
  const onGanttFocus = useCallback(vid => focusVessel(vid, false), [focusVessel]);
  const ganttRef = useRef(null);
  const cardsRef = useRef(null); // AI 추천의 「후보 ○ 보기」를 누르면 그 후보를 고른 맨 위 후보 비교로 간다
  const recRef = useRef(null); // 후보 열의 「AI 추천」 칩을 누르면 근거(추천 패널)로 간다
  // 후보 추천: 보이는 계산이 끝난 뒤 그 실행의 추천을 받는다. 조건 반영 화면(cv)이면 그 What-If 실행의 추천(기준 실행 것이 아님)
  const rec = useRecommendation(result.runId, isScheduler && !result.running && !result.settling);
  // 배치 결과에서 아직 안 끝난 후보 탭(실시간 계산)을 골랐으면 그 후보 글자. 그 후보가 끝나면 그 후보 배치로 넘어간다
  const [liveSlot, setLiveSlot] = useState(null);
  useEffect(() => {
    if (!liveSlot) return;
    if (all.some(s => s.id === liveSlot)) {
      setFocusId(liveSlot);
      setLiveSlot(null);
    } else if (!result.running) setLiveSlot(null);
  }, [liveSlot, all, result.running, setFocusId]);

  // 직전에 보인 금액과 비교해 바뀐 칸을 강조한다
  const shownTotals = useRef({});
  const flash = {};
  for (const s of all) {
    const p = shownTotals.current[s.id];
    if (p !== undefined && p !== s.total) flash[s.id] = true;
  }
  useEffect(() => {
    shownTotals.current = Object.fromEntries(all.map(s => [s.id, s.total]));
  }, [all]);
  const ready = scen && all.length > 0;
  const range = useMemo(() => ready ? spanOf(all) : {
    start: 0,
    end: 1
  }, [ready, all]);
  if (!scen || result.loading) {
    return <Screen tab="compare" title="후보 비교·확정">{result.error ? <ComparisonNone className={"cmp-none"}>{result.error}</ComparisonNone> : <StackSkeleton panels={[['후보 비교', 5, 4], ['배치 결과', 'gantt', 8]]} />}</Screen>;
  }
  if (!all.length && (result.boot || result.running || result.idle && isScheduler)) {
    // 처음 계산 중이거나, 처음 계산을 버리고 다시 계산 중(아직 A 없음). 12-04 계산 전(idle)이면 이 화면에 들어온 순간 접수한다(ensureRun)
    return <Screen tab="compare" title="후보 비교·확정">{cv && <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />}<CompareLoading result={result} labels={CANDIDATE_LABELS} /></Screen>;
  }
  const scenarioKey = scen.id ?? scen.name;
  const vById = Object.fromEntries(scen.vessels.map(v => [v.id, v]));
  const bById = Object.fromEntries(scen.berths.map(b => [b.id, b]));
  const vname = vid => vById[vid]?.name ?? scen.nameByCall?.[vid.split('-')[0]] ?? vid.split('-')[0];
  const plan = activePlan();
  const fixedNow = current && current.version === version;
  const toGantt = (vid, risk = null, riskSim = null) => {
    focusVessel(vid, Boolean(vid), risk, riskSim);
    ganttRef.current?.scrollIntoView({
      block: 'start',
      behavior: 'smooth'
    });
  };

  // ── 확정 뒤: 확정 일정 · 모니터링 · 판단 근거 · 체선 발생 선박 ─────────────
  if (fixedNow && !showCands && plan) {
    const psim = {
      id: plan.candId,
      label: plan.label,
      placements: plan.placements
    };
    const monitor = stateAt(psim, scen, NOW).map(({
      v,
      p,
      phase
    }) => {
      const shift = v.eta - p.eta; // 확정 뒤 계획 조건에서 바뀐 ETA
      const late = phase === 'coming' && v.eta > p.etb;
      const verdict = phase === 'left' ? '완료' : phase === 'berthed' ? '작업 중, 계획대로' : phase === 'waiting' ? '도착, 접안 대기' : late ? `접안 지연 위험: 도착 예정이 계획 접안보다 ${fmtDur(v.eta - p.etb)} 늦음` : Math.abs(shift) >= 120 ? `ETA ${shift > 0 ? '+' : '−'}${fmtDur(Math.abs(shift))}, 다시 계산 권고` : '계획대로';
      const tone = late ? 'bad' : phase === 'coming' && Math.abs(shift) >= 120 ? 'warn' : 'ok';
      return {
        p,
        v,
        phase,
        shift,
        verdict,
        tone,
        phaseText: {
          left: '이안',
          berthed: '접안 중',
          waiting: '정박지 대기',
          coming: '입항 전'
        }[phase],
        phaseTone: {
          left: 'idle',
          berthed: 'live',
          waiting: 'warn',
          coming: 'idle'
        }[phase]
      };
    });
    const count = f => monitor.filter(f).length;
    const filters = [{
      value: 'all',
      label: `전체 ${monitor.length}`
    }, {
      value: 'warn',
      label: `주의 ${count(m => m.tone !== 'ok')}`
    }, {
      value: 'berthed',
      label: `접안 중 ${count(m => m.phase === 'berthed')}`
    }, {
      value: 'waiting',
      label: `대기 ${count(m => m.phase === 'waiting')}`
    }, {
      value: 'coming',
      label: `입항 전 ${count(m => m.phase === 'coming')}`
    }];
    const shown = monitor.filter(m => monFilter === 'all' || (monFilter === 'warn' ? m.tone !== 'ok' : m.phase === monFilter));
    const prange = spanOf([psim]);
    const pdem = plan.placements.filter(p => p.dem > 0);
    // 11-26 리스크와 반영하지 않은 조건 변경 요청을 따로 (전에 확정한 기록은 한 목록에 '결정 안 한 조건 변경: '을 붙여 두었다)
    const OLD = '결정 안 한 조건 변경: ';
    const fixRisks = (plan.uncheckedRisks ?? []).filter(r => !r.startsWith(OLD));
    const fixSkipped = plan.skippedChanges ?? (plan.uncheckedRisks ?? []).filter(r => r.startsWith(OLD)).map(r => r.slice(OLD.length));
    const fixApplied = plan.appliedChanges ?? null; // 전에 확정한 기록에는 없음 → 그 칸은 「기록 없음」
    const fixChecked = plan.checkedRisks ?? null;
    return <Screen tab="compare" title="접안 계획 확정됨" bodyClass="plan-stack cmp-fixed" actions={<Button icon="comparison" onClick={() => {
      attempt.current = null;
      setDecisionError('');
      setShowCands(true);
    }}>후보 비교 다시 보기</Button>} bodyAs={PlanStackComparisonFixed}>
        <ComparisonBanner className={"cmp-banner"}>
          <ComparisonBannerMark className={"cmp-banner-mark"}>확정</ComparisonBannerMark>
          <div>
            <h2>접안 계획 v{plan.no}, {plan.label}{plan.preset ? ` (${plan.preset.label})` : ''}</h2>
            <p><span className={"num"}>{plan.at}</span> {plan.who} 확정 · {plan.placements.length}척 · 체선 발생 {pdem.length}척 · 고정 {plan.placements.filter(p => p.fixed).length}척</p>
          </div>
          <ComparisonBannerTotal className={"cmp-banner-total"}><span className={"tiny"}>예상 체선료</span><b className={"num"}>{money(plan.total)}</b></ComparisonBannerTotal>
        </ComparisonBanner>
        {/* 11-26 통보 상태는 뺌. 판단 근거 · 체선 발생 선박은 후보 비교처럼 모니터링 밑에 */}
        <div className={"stack"}>
          <Panel code="BERTH PLAN" title="확정 일정 · 부두별 배치" bodyClass="pg-body" ref={ganttRef} bodyAs={GanttBody}>
            <GanttLegend keys={['bar', 'dem', 'wait', 'pin', 'night']} />
            <PlanGantt sim={psim} scen={scen} range={prange} focus={focus} onFocus={onGanttFocus} onOpenCard={vid => openVessel(plan.candId, vid, {
            mode: 'card'
          })} />
          </Panel>
          <Panel code="PLAN-MONITOR" title="확정안 모니터링" actions={<SegmentedControl size="small" value={monFilter} onValueChange={setMonFilter} options={filters} />}>
            <ComparisonScroll className={"cmp-scroll"}>
              <ComparisonMonitor className={"dt cmp-monitor"}>
                <thead><tr><th>선박</th><th>화물</th><th>부두</th><th>현재</th><th>도착(ETA)</th><th>계획 접안</th><th>계획 이안</th><th className={"r"}>체선료</th><th>판정</th></tr></thead>
                <tbody>{shown.map(m => <tr key={m.p.vid} className={`click ${m.tone !== 'ok' ? 'warn' : ''} ${focus.vid === m.p.vid ? 'on' : ''}`} onClick={() => toGantt(m.p.vid)}>
                  <td className={"strong"}>{m.p.fixed && '🔒 '}{m.p.name}</td><td className={"small"}>{m.p.product}, {m.p.dir}</td><td>{m.p.berth}</td><td><St tone={m.phaseTone}>{m.phaseText}</St></td>
                  <td className={"num"}>{fmt(m.v.eta)}{m.shift !== 0 && <span className={"small muted"}> (확정 때 {fmt(m.p.eta)})</span>}</td>
                  <td className={"num strong"}>{fmt(m.p.etb)}</td><td className={"num"}>{fmt(m.p.etu)}</td>
                  <td className={`r num ${m.p.dem ? 'c-red' : 'muted'}`}>{money(m.p.dem)}</td>
                  <td><St tone={m.tone}>{m.verdict}</St></td>
                </tr>)}</tbody>
              </ComparisonMonitor>
            </ComparisonScroll>
          </Panel>
          <Panel code="FIX-NOTE" title="판단 근거" pad actions={<Button size="small" icon="undo" disabled={!isScheduler} onClick={() => {
          try {
            cancelPlan('스케줄러 확정 취소');
            attempt.current = null;
            setDecisionError('');
          } catch (error) {
            setDecisionError(`취소 기록을 저장하지 못했습니다. ${error.message}`);
          }
        }}>확정 취소</Button>}>
            {/* 11-26 작업자 판단 근거 → 조건(반영 / 반영 안 함) → 리스크(확인 / 확인 안 함) */}
            <FixSec className={"fix-sec"}>
              <h4>작업자 판단 근거</h4>
              <FixReason className={"fix-reason"}>{plan.reason}</FixReason>
              {plan.decision?.alternativeSlot && <p className={"small"}>경합안 {plan.decision.alternativeSlot}</p>}
              {plan.decision?.reference && <p className={"small"}>함께 본 유사 사례 {plan.decision.reference.asOf.slice(0, 10)} {plan.decision.reference.title}</p>}
              {plan.decision?.recheck && <p className={"small"}>재검토 조건 {plan.decision.recheck}</p>}
            </FixSec>
            <FixSec className={"fix-sec"}>
              <h4>조건 변경 요청</h4>
              <FixList title="반영함" items={fixApplied} tone="ok" empty="반영한 요청 없음" />
              <FixList title="반영하지 않음" note="이 계획에 넣지 않고 확정했습니다" items={fixSkipped} tone="skip" empty="반영하지 않은 요청 없음" />
            </FixSec>
            <FixSec className={"fix-sec"}>
              <h4>리스크</h4>
              <FixList title="확인함" items={fixChecked} tone="ok" empty="확인한 리스크 없음" />
              <FixList title="확인하지 않음" items={fixRisks} tone="warn" empty="확인하지 않은 리스크 없음" />
            </FixSec>
            {decisionError && <p className={"small c-red"} role="alert">{decisionError}</p>}
            {isScheduler && <DecisionHistory scenarioId={scenarioKey} />}
          </Panel>
          <DemList title="체선 발생 선박" items={[...pdem].sort((a, b) => b.dem - a.dem).map(p => ({
          vid: p.vid,
          name: p.name,
          berth: p.berth,
          etb: p.etb,
          cents: p.dem
        }))} focusVid={focus.vid} onPick={toGantt} />
        </div>
      </Screen>;
  }
  if (cv && !all.length) {
    return <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack" bodyAs={PlanStack}>
        <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />
        <Callout intent="danger" icon="error" title="조건 반영 결과가 없습니다">{cv.error ?? '이 조건으로는 후보를 찾지 못했습니다.'}</Callout>
      </Screen>;
  }
  if (!all.length) {
    const availability = result.availability;
    const context = availability && solverDiagnosticContext(scen, availability);
    return <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack" actions={isScheduler && <>
          {fixedNow && plan && <Button icon="comparison" onClick={() => setShowCands(false)}>확정 일정 보기</Button>}
          <Button icon="refresh" disabled={result.running} onClick={recalc}>다시 계산</Button>
        </>} bodyAs={PlanStack}>
        {result.running ? <Callout intent="primary" icon={<Spinner size={16} />}>후보를 다시 계산하고 있습니다.</Callout> : <Callout intent={availability ? 'warning' : 'danger'} title={availability ? '후보 비교를 진행할 수 없습니다' : '후보가 없습니다'}>
            {result.error ?? result.calcError ?? '계산 결과가 비어 있습니다.'}
            {availability && <ScCandidateStatus className={"sc-candidate-status"}>{availability.map(candidate => <li key={candidate.slot}><b>후보 {candidate.slot}</b>{' '}
                {candidate.available ? '산출' : candidate.reason === 'depends_on_a' ? '미실행 (후보 A에 의존)' : `미산출 (${candidate.status ?? '상태 미확인'})`}
                {Number.isFinite(candidate.timeLimit) && ` · 계산 한도 ${candidate.timeLimit}초`}
              </li>)}</ScCandidateStatus>}
          </Callout>}
        {!result.running && isScheduler && context && <SimilarCases context={context} />}
      </Screen>;
  }
  const best = all[0];
  const focusSim = all.find(s => s.id === focusId) ?? best;
  const scope = decisionScope(scen, version, focusSim, all);
  const currentDraft = draft?.scope === scope ? draft : EMPTY_DECISION;
  const updateDraft = patch => setDraft(previous => ({
    ...(previous?.scope === scope ? previous : EMPTY_DECISION),
    ...patch,
    scope
  }));

  // ── 확정 전: 후보 3개 비교 + 배치 그림 + 바뀐 선박 + 확정 ──────────────────
  // 반영 여부를 정하지 않은 조건 변경 메일과 그 「반영하면?」 미리 계산(app.jsx가 백그라운드에서 돌림)
  const mails = pendingIncs.map(inc => ({
    inc
  }));
  const incStatus = inc => ws.inbox[`inc:${scenarioId}:${inc.id}`]?.status;
  const decidedIncs = scen.incidents.filter(i => i.change && ['applied', 'dismissed'].includes(incStatus(i))).map(inc => ({
    inc,
    status: incStatus(inc)
  }));
  const showReq = Boolean(mailDecision) || mails.length > 0 || decidedIncs.length > 0; // 조건 반영 화면에서도 체크박스는 그대로 둔다
  const cols = all;
  const currentRisks = Object.fromEntries(all.map(candidate => [candidate.id, risks[candidate.id]?.subject === candidate ? risks[candidate.id] : {
    state: 'running'
  }]));
  const riskOf = id => currentRisks[id] ?? {
    state: 'running'
  };
  const focusRisk = riskOf(focusSim.id);
  const toCheck = checkRisks(focusRisk.data);
  const checkKey = k => `${version}:${focusSim.id}:${k}`;
  // 확인하지 않은 리스크와 결정하지 않은 조건 변경 요청이 남아 있으면 확정할 때 함께 묻고 기록에 따로 남긴다
  //   (11-26 결정 안 한 조건 변경 요청은 이 계획에 반영하지 않은 채 확정한 것)
  const uncheckedRisks = toCheck.filter(r => !checks[checkKey(r.id)]).map(r => riskLabel(r, vname));
  const checkedRisks = toCheck.filter(r => checks[checkKey(r.id)]).map(r => riskLabel(r, vname));
  // 조건 변경 요청: 반영한 것 · 반영하지 않기로 한 것 · 결정하지 않은 것(= 반영하지 않고 확정)
  const incText = inc => `${changeText(scen, inc)} (${inc.from})`;
  const appliedChanges = scen.incidents.filter(i => i.change && incStatus(i) === 'applied').map(incText);
  const skippedChanges = [...scen.incidents.filter(i => i.change && incStatus(i) === 'dismissed'), ...mails.map(({
    inc
  }) => inc)].map(incText);
  const checkTotal = toCheck.length;
  const checkedN = toCheck.filter(r => checks[checkKey(r.id)]).length;
  const blocked = result.stale || result.running || result.settling; // 조건 반영 결과로 확정하면 조건을 먼저 반영한 뒤 이어서 확정(chain)
  // 11-26 처음 열 때 A만 먼저 보이고 B · C는 뒤에서 계산 중 (그동안 확정 · 조건 변경 결정은 기다린다)
  const waitBC = result.pending > 0;
  const pend = CANDIDATE_LABELS.slice(CANDIDATE_LABELS.length - result.pending);
  // 12-04 계산이 끝났는데 배치를 못 찾은 후보(엔진 NO_PLAN 등). 그 칸만 「배치 못 찾음」으로 두고 나머지 후보로 비교 · 확정한다
  const failed = result.running ? [] : CANDIDATE_LABELS.filter(([id]) => !all.some(s => s.id === id.slice(-1)) && (result.availability ?? []).some(x => x.slot === id.slice(-1) && !x.available));
  const failNote = id => (result.availability ?? []).find(x => x.slot === id.slice(-1))?.reason === 'depends_on_a' ? '후보 A가 없어 계산하지 않음' : '배치 못 찾음';
  const incomplete = all.length + failed.length < CANDIDATE_LABELS.length; // 아직 계산 중인 후보가 있음
  const pendingCells = [...pend.map(([id]) => <td key={id} className={"muted"}>—</td>), ...failed.map(([id]) => <td key={id} rowSpan={5} className={"cmp-failed"}>{failNote(id)}</td>)]; // 실패 칸은 다섯 줄을 한 칸으로
  const restCells = pend.map(([id]) => <td key={id} className={"muted"}>—</td>); // rowSpan으로 덮인 실패 칸은 둘째 줄부터 빼고 그린다
  const riskWait = focusRisk.state === 'running';
  const context = comparisonContext(scen, focusSim, all, currentRisks);
  // 유사 과거 사례 패널이 보여 준 사례. 확정하면 「함께 본 유사 사례」로 기록에 남는다(확정 근거가 아니다)
  const reference = seenCase?.scope === scope ? seenCase : null;
  // AI 추천 근거 칩(risk:<자리>/<riskId>)에 붙일 리스크 한 줄
  const riskText = (slot, id) => {
    const r = riskOf(slot).data?.risks?.find(x => x.id === id);
    return r ? riskLabel(r, vname) : null;
  };
  const fix = (force, d = currentDraft) => {
    if (!isScheduler || blocked || incomplete || riskWait || force && attempt.current?.scope !== scope) return;
    setDecisionError('');
    if (cv) {
      // 체크한 조건을 계획에 반영(서버 결정 한 번)하고, 그 버전 계산이 끝나면 아래 RunOnce가 이어서 확정한다
      setChain({
        draft: {
          reason: d.reason,
          alternativeSlot: d.alternativeSlot,
          recheck: d.recheck
        },
        version
      });
      decideMails(cv.incIds, {
        onlyChosen: true
      }).then(ok => {
        if (!ok) setChain(null);
      });
      return;
    }
    try {
      if (attempt.current?.scope !== scope) attempt.current = {
        scope,
        id: newDecisionId()
      };
      if ((uncheckedRisks.length || mails.length) && !force) {
        setAsking(true);
        return;
      }
      fixPlan({
        cand: focusSim,
        scen,
        version,
        reason: d.reason.trim() || '(사유 미입력)',
        uncheckedRisks,
        checkedRisks,
        appliedChanges,
        skippedChanges,
        requestId: attempt.current.id,
        candidates: all,
        risks: currentRisks,
        alternativeSlot: d.alternativeSlot,
        reference,
        recheck: d.recheck.trim()
      });
      setAsking(false);
      setDraft(null);
      setShowCands(false);
    } catch (error) {
      setDecisionError(`확정 기록을 저장하지 못했습니다. ${error.message}`);
    }
  };
  const pick = id => {
    setAsking(false);
    setDecisionError('');
    setLiveSlot(null);
    setFocusId(id);
  };
  const computingSlot = result.running && pend.length ? pend[0][0].slice(-1) : null; // 지금 푸는 후보(차례로 푼다)
  const liveTabs = pend.map(([id], i) => ({
    value: `live:${id.slice(-1)}`,
    label: `${id} · ${id.slice(-1) === computingSlot ? '계산 중' : '대기'}`,
    prev: i ? pend[i - 1][0] : null
  }));
  const liveOn = liveSlot && pend.some(([id]) => id.slice(-1) === liveSlot);
  const pickRisk = (simId, r) => {
    pick(simId);
    toGantt(riskShip(r), r, simId);
  };
  const minTotal = Math.min(...all.map(s => s.total));
  // 배치 그림: 「반영하면?」 열을 고르면 그 계획을, 기준은 그 계획을 만든 후보
  const gSim = focusSim;
  const gRef = best;

  // 흐리게: 조건이 바뀌었거나, 다시 계산 중이라 보이는 후보가 앞 계산 값일 때만. B · C를 계산하는 동안 이미 끝난 후보(이번 계산)는 선명하게
  const shownStale = result.stale && !result.running;
  const dim = shownStale ? 'stale' : '';
  const td = (sim, children, extra = '') => <td key={sim.id} className={`${extra} ${sim.id === focusSim.id ? 'on' : ''}`} onClick={() => pick(sim.id)}>{children}</td>;
  const riskCell = sim => {
    const rk = riskOf(sim.id);
    if (rk.state === 'running') return <span className={"muted"}>—</span>;
    if (rk.state === 'error') return <span className={"c-red small"}>{rk.error}</span>;
    const list = checkRisks(rk.data);
    const low = rk.data.counts?.LOW ?? 0;
    if (!list.length) return <span className={"c-green small"}>높음·중간 리스크 없음{low ? ` · 낮음 ${low}건` : ''}</span>;
    return <>
        <ComparisonRiskList className={"cmp-risk-list"}>{list.slice(0, TOP).map(r => <li key={r.id} title={r.title} onClick={e => {
          e.stopPropagation();
          pickRisk(sim.id, r);
        }}>
            <Sev className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</Sev><ComparisonRiskT className={"cmp-risk-t"}>{riskLabel(r, vname)}</ComparisonRiskT>
          </li>)}</ComparisonRiskList>
        <ComparisonRiskMore type="button" className={"cmp-risk-more"} onClick={e => {
        e.stopPropagation();
        setRiskTab('ALL');
        setRiskOpen(sim.id);
      }}>
          {list.length > TOP ? `외 ${list.length - TOP}건 · ` : ''}전체 {rk.data.risks.length}건 보기
        </ComparisonRiskMore>
      </>;
  };
  const demOf = sim => sim.placements.filter(p => p.dem.cents > 0);
  return <CompareView recalc={recalc} all={all} asking={asking} attempt={attempt} bById={bById} baseTotals={baseTotals} blocked={blocked} cardsRef={cardsRef} chain={chain} checkKey={checkKey} checkTotal={checkTotal} checkedN={checkedN} checks={checks} cols={cols} computingSlot={computingSlot} condCached={condCached} condSel={condSel} context={context} currentDraft={currentDraft} cv={cv} decideMails={decideMails} decidedIncs={decidedIncs} decisionError={decisionError} demOf={demOf} dim={dim} enterConditionView={enterConditionView} failed={failed} fix={fix} fixedNow={fixedNow} flash={flash} focus={focus} focusRisk={focusRisk} focusSim={focusSim} gRef={gRef} gSim={gSim} ganttRef={ganttRef} incomplete={incomplete} isScheduler={isScheduler} leaveConditionView={leaveConditionView} liveOn={liveOn} liveSlot={liveSlot} liveTabs={liveTabs} mailDecision={mailDecision} mails={mails} minTotal={minTotal} onGanttFocus={onGanttFocus} openVessel={openVessel} pend={pend} pendingCells={pendingCells} pick={pick} pickRisk={pickRisk} range={range} rec={rec} recRef={recRef} reference={reference} restCells={restCells} result={result} riskCell={riskCell} riskOf={riskOf} riskOpen={riskOpen} riskTab={riskTab} riskText={riskText} riskWait={riskWait} scen={scen} scenarioKey={scenarioKey} scope={scope} setAsking={setAsking} setChain={setChain} setCheck={setCheck} setDraft={setDraft} setLiveSlot={setLiveSlot} setRiskOpen={setRiskOpen} setRiskTab={setRiskTab} setSeenCase={setSeenCase} setShowCands={setShowCands} showReq={showReq} shownStale={shownStale} td={td} toCheck={toCheck} toGantt={toGantt} toggleCondition={toggleCondition} uncheckedRisks={uncheckedRisks} undoMailDecision={undoMailDecision} updateDraft={updateDraft} version={version} vname={vname} waitBC={waitBC} />;
}
export default Compare;
const PlanStackComparisonFixed = styled.div`
  & .cmp-monitor td {
    height: 30px;
    white-space: nowrap;
  }
  & td {
    height: 40px;
  }
  & {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  & > * {
    flex-shrink: 0;
  }
  & .stat-value.c-green {
    color: var(--green);
  }
  & .dt td.c-green {
    color: var(--green);
  }
  & .stat-value.c-amber {
    color: var(--amber);
  }
  & .dt td.c-amber {
    color: var(--amber);
  }
  & .stat-value.c-red {
    color: var(--red);
  }
  & .dt td.c-red {
    color: var(--red);
  }
  & .dt td.c-blue {
    color: var(--blue);
  }
  & .dt td.muted {
    color: var(--fg-2);
  }
  & .dt td.faint {
    color: var(--fg-3);
  }
`;
const ComparisonBanner = styled.div`
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 18px;
  padding: 16px 20px;
  border: 1px solid var(--green);
  border-left: 6px solid var(--green);
  background: var(--green-wash);

  & h2 {
    margin: 0;
    font-size: calc(20px * var(--fs));
    font-weight: 700;
  }
  & p {
    margin: 4px 0 0;
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
  }
`;
const ComparisonBannerMark = styled.div`
  padding: 6px 14px;
  background: var(--green);
  color: #fff;
  font-size: calc(18px * var(--fs));
  font-weight: 700;
`;
const ComparisonBannerTotal = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;

  & b {
    font-size: calc(22px * var(--fs));
  }
`;
const ComparisonMonitor = styled(DataTable)`
  & td {
    height: 36px;
    font-size: calc(12px * var(--fs));
  }
  & tr.warn td {
    background: var(--amber-wash);
  }
`;
const FixSec = styled.section`
  & + .fix-sec {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--line-2);
  }
  & h4 {
    margin: 0 0 6px;
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    color: var(--fg);
  }
`;
const FixReason = styled.p`
  margin: 0;
  white-space: pre-wrap;
  word-break: keep-all;
  overflow-wrap: anywhere;
  line-height: 1.6;
  font-size: calc(12.5px * var(--fs));
`;
const ScCandidateStatus = styled.ul`
  margin: 6px 0 0;
  padding-left: 19px;
`;
const ComparisonRiskList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;

  & li {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 2px 4px;
    margin: 0 -4px;
    font-size: calc(11.5px * var(--fs));
    line-height: 1.4;
  }
  & li:hover {
    background: var(--bg-4);
  }
`;
const ComparisonRiskT = styled.span`
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;
const ComparisonRiskMore = styled.button`
  margin-top: 6px;
  padding: 2px 8px;
  border: 1px solid var(--line-2);
  background: var(--bg-3);
  color: var(--blue);
  font: 600 calc(11px * var(--fs)) var(--sans);
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
  }
`;
