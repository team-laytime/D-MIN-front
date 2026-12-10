import Chip from "../common/Chip.jsx";
import ComparisonColSub from "./primitives/ComparisonColSub.jsx";
import ComparisonCol from "./primitives/ComparisonCol.jsx";
import CandidateTable from "./primitives/CandidateTable.jsx";
import ComparisonTop from "./primitives/ComparisonTop.jsx";
import ComparisonTopSide from "./primitives/ComparisonTopSide.jsx";
import Sev from "../precedents/primitives/Sev.jsx";
import PlanStack from "../planning/primitives/PlanStack.jsx";
import GanttBody from "../timeline/primitives/GanttBody.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import { Callout, SegmentedControl, Checkbox, TextArea, Button, Dialog } from "@blueprintjs/core";
import RunOnce from "./RunOnce.jsx";
import DecideButton from "./DecideButton.jsx";
import { EMPTY_DECISION, pctText, shortBerth } from "../../utils/views/Compare.js";
import Panel from "../common/Panel.jsx";
import { tankSoftSides, TANK_SOFT_NOTE, riskLabel, KIND, riskShip, SEV } from "../../utils/risk.js";
import CandidateStatus from "./CandidateStatus.jsx";
import CountMoney from "./CountMoney.jsx";
import { money, fmt, fmtFull, toMin } from "../../utils/time.js";
import { hm } from "../../utils/views/PlanGantt.js";
import { errorParts } from "../../utils/plan.js";
import MailDecide from "./MailDecide.jsx";
import GanttLegend from "./GanttLegend.jsx";
import PlanGantt from "../timeline/PlanGantt.jsx";
import DemDialog from "./DemDialog.jsx";
import { Fragment, useState } from "react";
import { logActivity } from "../../stores/workspace.js";
import DecisionHistory from "./DecisionHistory.jsx";
import RiskDialog from "./RiskDialog.jsx";
import LivePreview from "./LivePreview.jsx";
function CompareView({
  all,
  asking,
  attempt,
  bById,
  baseTotals,
  blocked,
  chain,
  checkKey,
  checkTotal,
  checkedN,
  checkNotes,
  checks,
  cols,
  condCached,
  condSel,
  currentDraft,
  cv,
  decideMails,
  decidedIncs,
  decisionError,
  decisionState,
  demOf,
  dim,
  enterConditionView,
  failed,
  fix,
  fixedNow,
  flash,
  focus,
  focusRisk,
  focusSim,
  gRef,
  gSim,
  ganttRef,
  incomplete,
  isScheduler,
  live,
  mailDecision,
  mails,
  minTotal,
  onGanttFocus,
  pend,
  pendingCells,
  pick,
  pickRisk,
  range,
  rec,
  restCells,
  result,
  riskCell,
  pendWaitCells,
  reqLocked,
  riskOf,
  riskOpen,
  riskTab,
  riskWait,
  scen,
  scenarioKey,
  scope,
  setAsking,
  setChain,
  setCheck,
  setDraft,
  setLiveId,
  setRiskOpen,
  setRiskTab,
  setShowCands,
  showReq,
  shownStale,
  td,
  toCheck,
  toGantt,
  toggleCondition,
  uncheckedRisks,
  undoMailDecision,
  updateDraft,
  version,
  vname,
  waitBC
}) {
  // 체선 발생 선박 창: 후보 id (표의 「체선 발생 N척」을 누르면)
  const [demOpen, setDemOpen] = useState(null);
  const demItems = sim => demOf(sim).sort((a, b) => b.dem.cents - a.dem.cents).map(p => ({
    vid: p.vid,
    name: vname(p.vid),
    berth: shortBerth(bById[p.bid], p.bid),
    etb: p.etb,
    cents: p.dem.cents,
    min: p.dem.excessMin
  }));
  const demSim = all.find(s => s.id === demOpen);
  // AI 의견 줄: 추천이 끝났으면 후보마다(추천 후보는 이유, 나머지는 그 후보가 나은 조건). 추천은 모든 후보 계산 뒤에 만들어서,
  //   그 전에는 칸마다 「대기 중」, 계산이 끝나 만드는 동안 「진행 중」. 추천을 못 만들었으면(NONE · ERROR) 한 칸에 사유
  const recDone = rec?.status === 'DONE';
  const recFailed = Boolean(rec) && !recDone && rec.status !== 'PENDING';
  const recWaiting = result.running || result.settling || waitBC;
  // 에이전트는 추천하지 않은 후보 중 0~2개에만 「이럴 때는 이 후보」를 적는다. 안 적은 후보 칸은 비어 보이지 않게 그렇다고 쓴다
  const aiNote = sim => (sim.id === rec.slot ? rec.reason : rec.others.find(o => o.slot === sim.id)?.condition) || <span className={"muted"}>추천 이유 없음</span>;
  const aiCell = sim => recDone ? <span className={"small"}>{aiNote(sim)}</span> : recWaiting ? <CandidateStatus waiting>대기 중</CandidateStatus> : <CandidateStatus>진행 중</CandidateStatus>;
  const recStatus = rec?.status === 'ERROR' ? `AI 추천을 불러오지 못했습니다. ${rec.error}` : `AI 추천 없음${rec?.fallbackText ? ` · ${rec.fallbackText}` : ''}`;
  // 12-07 확정은 맨 위 「확정하기」로 여는 창에서(계획 조건의 「계산하기」처럼). 확정하면 확정 통보 메일로 넘어간다
  const [confirmOpen, setConfirmOpen] = useState(false);
  const savedDecision = decisionState?.decision;
  // 후보 고르기는 늘 A · B · C: 끝난 후보는 글자만, 계산 중이면 「B 계산 중」 · 「C 계산 대기」(누르면 배치 결과에 실시간 계산), 배치 못 찾은 후보는 못 고른다
  const slotOptions = [...all.map(s => ({
    value: s.id,
    label: s.id
  })), ...pend.map(([id], i) => ({
    value: id.slice(-1),
    label: `${id.slice(-1)} ${i === 0 && !result.queued ? '계산 중' : '계산 대기'}`
  })), ...failed.map(([id]) => ({
    value: id.slice(-1),
    label: `${id.slice(-1)} ${(result.availability ?? []).find(x => x.slot === id.slice(-1))?.reason === 'error' ? '계산 오류' : '배치 없음'}`,
    disabled: true
  }))].sort((x, y) => x.value.localeCompare(y.value));
  const pickSlot = v => {
    const p = pend.find(([id]) => id.endsWith(v));
    if (p) setLiveId(p[0]);else pick(v);
  };
  return <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack" bodyAs={PlanStack} actions={<>
        {/* 12-07 확정할 후보는 「확정하기」 옆에서 고른다(후보 비교 표에서 고른 것과 같음). 계산 중 화면처럼 누구에게나 보인다 */}
        <SegmentedControl size="small" intent="primary" value={live ? live[0].slice(-1) : focusSim.id} options={slotOptions} onValueChange={pickSlot} />
        {/* 계산 중 · 계산 대기 후보가 있으면(고른 후보든 아니든) 확정은 모든 후보 계산이 끝난 뒤. fix()도 incomplete면 막는다 */}
        {isScheduler && (savedDecision
          ? <Chip className="chip green">후보 {savedDecision.candidateKey} 확정됨</Chip>
          : <DecideButton disabled={Boolean(live) || incomplete || blocked} onClick={() => setConfirmOpen(true)} />)}
      </>}>

      {/* 12-03 「계획 조건이 바뀌었습니다 · 다시 계산」 안내는 띄우지 않는다(저장된 결과를 불러오는 사이에도 떠서). 다시 계산은 계획 조건 화면에서 */}
      {result.calcError && <Callout intent="danger" icon="error" title={errorParts(result.calcError).title}>{errorParts(result.calcError).body}</Callout>}
      {decisionState?.error && <Callout intent="warning" title="확정 이력을 불러오지 못했습니다">화면을 새로고침해 주세요.</Callout>}
      {savedDecision && <Callout intent="success" icon="endorsed" title={`확정 ${savedDecision.planNo}번 · 후보 ${savedDecision.candidateKey}`}>
        <div>{fmtFull(toMin(savedDecision.at))} KST · {savedDecision.actor?.name ?? '스케줄러'}</div>
        <div>판단 근거 · {savedDecision.reason || '기록 없음'}</div>
        {savedDecision.recheck && <div>재검토 조건 · {savedDecision.recheck}</div>}
      </Callout>}
      {chain && !cv && chain.version !== version && !result.stale && !result.running && !result.settling && !incomplete && !riskWait && <RunOnce run={() => {
      const d = {
        ...EMPTY_DECISION,
        ...chain.draft
      };
      setChain(null);
      setDraft({
        ...d,
        scope
      });
      fix(false, d);
    }} />}

      {/* 11-26 위: 후보 비교 표와 조건 변경 요청을 나란히(요청은 표 높이에 맞추고 넘치면 스크롤, 없으면 표가 꽉 차게). 이 안으로 확정은 맨 아래 */}
      <div className={"stack"}>
        <ComparisonTop className={`cmp-top ${showReq ? 'with-req' : ''}`}>
            <Panel code="CAND-REPORT" title={result.fresh && !cv ? '후보 비교 (새로 계산함)' : '후보 비교'} data-tour="cards">
              <CandidateTable className={"dt cmp-report"}>
                <colgroup><col className={"cmp-c-label"} />{cols.map(s => <col key={s.id} />)}{[...pend, ...failed].map(([id]) => <col key={id} />)}</colgroup>
                <thead><tr><th />{cols.map(sim => <th key={sim.id} className={!live && sim.id === focusSim.id ? 'on' : ''} onClick={() => pick(sim.id)}>
                  <ComparisonColButton type="button" className={"cmp-col"}><PlanRadio className={"plan-radio"} aria-hidden="true" />{sim.label}<ComparisonColSub className={"cmp-col-sub"}>{sim.preset?.label}</ComparisonColSub>{sim.total === minTotal && <Chip className={"chip green"}>최저</Chip>}{sim.sameAsA && <Chip className={"chip"} title="이 후보의 조건으로 풀어도 후보 A와 배치가 같습니다">A와 같음</Chip>}{tankSoftSides(sim).short.length > 0 && <Chip className={"chip amber"} title={`${TANK_SOFT_NOTE}: ${tankSoftSides(sim).short.join(' · ')}`}>안전 재고 부족</Chip>}{tankSoftSides(sim).over.length > 0 && <Chip className={"chip amber"} title={`${TANK_SOFT_NOTE}: ${tankSoftSides(sim).over.join(' · ')}`}>안전 재고 초과</Chip>}{recDone && rec.slot === sim.id && <>
                    <Chip className={"chip violet"} title="결정 보조용, 확정은 스케줄러">AI 추천</Chip>
                    {rec.confidenceText && <Chip className={`chip ${rec.confidence === 'HIGH' ? 'green' : rec.confidence === 'LOW' ? 'amber' : ''}`}>확신 {rec.confidenceText}</Chip>}
                  </>}</ComparisonColButton>
                  {result.running && !waitBC ? <CandidateStatus>계산 중</CandidateStatus> : riskOf(sim.id).state === 'running' && <CandidateStatus>리스크 계산 중</CandidateStatus>}
                </th>)}{pend.map(([id, sub], i) => <th key={id} className={live?.[0] === id ? 'on' : ''} onClick={() => setLiveId(id)}><ComparisonColButton type="button" className={"cmp-col"} title="실시간 계산을 배치 결과에 보기">{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonColButton>{i === 0 && !result.queued ? <CandidateStatus>계산 중</CandidateStatus> : <CandidateStatus waiting>계산 대기</CandidateStatus>}</th>)}{failed.map(([id, sub]) => <th key={id} className={"cmp-failed-h"}><ComparisonCol className={"cmp-col"}>{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonCol></th>)}</tr></thead>
                <tbody>
                  <tr><th>총 예상 체선료</th>{cols.map(sim => td(sim, <><ComparisonMoney className={`cmp-money ${dim}`}><CountMoney cents={sim.total} /></ComparisonMoney>
                      {cv && baseTotals[sim.id] != null && sim.total != null && <ComparisonVsBase className={`cmp-vs-base ${sim.total < baseTotals[sim.id] ? 'c-green' : sim.total > baseTotals[sim.id] ? 'c-red' : 'muted'}`}>
                        기준 대비 {sim.total === baseTotals[sim.id] ? '같음' : `${sim.total < baseTotals[sim.id] ? '−' : '+'}${money(Math.abs(sim.total - baseTotals[sim.id]))}`}</ComparisonVsBase>}</>, `num cmp-total ${flash[sim.id] ? 'flash' : ''}`))}{pendingCells}</tr>
                  <tr><th>최저안 대비</th>{cols.map(sim => td(sim, sim.total === minTotal ? '가장 낮음' : `+${money(sim.total - minTotal)} (${pctText(sim.total, minTotal)})`, `num ${dim} ${sim.total === minTotal ? 'c-green' : 'muted'}`))}{restCells}</tr>
                  <tr><th>체선 발생</th>{cols.map(sim => {
                  const d = demOf(sim);
                  return td(sim, <>{d.length ? <DemOpen type="button" title="체선 발생 선박 보기" onClick={() => setDemOpen(sim.id)}>{d.length}척</DemOpen> : '0척'} <span className={"muted small"}>· {hm(d.reduce((s, p) => s + p.dem.excessMin, 0))}</span></>, `num ${dim}`);
                })}{restCells}</tr>
                  <tr><th>고정한 배</th>{cols.map(sim => td(sim, `${sim.placements.filter(p => p.fixed).length}척`, `num ${dim}`))}{restCells}</tr>
                  <ComparisonRiskRow className={"cmp-risk-row"} data-tour="risks"><th>AI 리스크 요약</th>{cols.map(sim => td(sim, riskCell(sim)))}{pendWaitCells}</ComparisonRiskRow>
                  {/* 12-07 AI 추천 칸을 표의 한 줄로: 추천 후보는 추천 이유, 다른 후보는 「이럴 때는 이 후보」 조건 */}
                  {!rec?.hidden && <tr><th>AI 의견</th>{recFailed ? <td colSpan={cols.length} className={"small muted"}>{recStatus}</td> : cols.map(sim => td(sim, aiCell(sim)))}{pendWaitCells}{failed.map(([id]) => <td key={id} className={"muted"}>—</td>)}</tr>}
                </tbody>
              </CandidateTable>
            </Panel>
          {showReq && <ComparisonTopSide className={"cmp-top-side"}>
              <MailDecide scen={scen} mails={mails} decided={decidedIncs} decision={mailDecision} onDecide={decideMails} onUndo={undoMailDecision} onTry={enterConditionView} sel={condSel} onToggle={toggleCondition} isCached={condCached} shownIds={cv?.incIds ?? []} canEdit={isScheduler} running={reqLocked} />
          </ComparisonTopSide>}
        </ComparisonTop>

          {/* 계산 중인 후보를 골랐으면 그 후보의 실시간 계산. B · C는 차례로 푼다(앞 후보가 끝나야 다음) */}
          {live ? <Panel code="BERTH PLAN" title={`배치 결과 · ${live[0]}${live[1] ? ` (${live[1]})` : ''} · ${pend[0][0] === live[0] && !result.queued ? '실시간 계산 중' : '계산 대기'}`} bodyClass="pg-body" ref={ganttRef} bodyAs={GanttBody}>
              <LivePreview key={`${result.runId}-${live[0]}`} runId={result.runId} slot={live[0].slice(-1)} computing={pend[0][0] === live[0] && !result.queued} queued={result.queued} waitFor={pend[pend.findIndex(([id]) => id === live[0]) - 1]?.[0]} />
            </Panel> : <Panel code="BERTH PLAN" title={`배치 결과 · ${gSim.label}${gSim.preset ? ` (${gSim.preset.label})` : ''}${shownStale ? ' · 다시 계산 전 값' : ''}`} bodyClass="pg-body" data-tour="order" ref={ganttRef} bodyAs={GanttBody}>
            <GanttLegend keys={['bar', 'dem', 'wait', 'pin', 'night']} />
            <PlanGantt sim={gSim} sims={cols} refId={gRef.id} scen={scen} range={range} focus={focus} onFocus={onGanttFocus} loading={shownStale} risks={riskOf(gSim.id).data?.risks ?? []} />
          </Panel>}
          <DecideDialog isOpen={confirmOpen && !savedDecision} onClose={() => setConfirmOpen(false)} shouldReturnFocusOnClose={false}>
          <Panel code="PLAN-DECIDE" title="이 안으로 확정" pad>
            <div className={"risk-decision stack"}>
              <RiskAmount className={"risk-amount"}>
                <span className={"strong"}>{focusSim.label}, {focusSim.preset?.label}</span>
                <RiskTotal className={"risk-total num"}><CountMoney cents={focusSim.total} /></RiskTotal>
                <span className={"small muted"}>최저안 대비 <span className={`num ${focusSim.total === minTotal ? 'c-green' : ''}`}>{focusSim.total === minTotal ? '가장 낮음' : `+${money(focusSim.total - minTotal)}`}</span></span>
              </RiskAmount>
              <ComparisonChecks className={"cmp-checks"}>
                <ComparisonChecksHead className={"cmp-checks-head"}>
                  <b>확인할 리스크</b>
                  {!riskWait && (focusRisk.state === 'error' ? <span className={"c-red small"}>계산 못 함</span> : <span className={`small ${checkedN < checkTotal ? 'c-amber' : 'c-green'}`}><span className={"num"}>{checkTotal}</span>건 중 <span className={"num"}>{checkedN}</span>건 확인</span>)}
                </ComparisonChecksHead>
                {focusRisk.state === 'error' && <p className={"small c-red"}>{focusRisk.error}</p>}
                {focusRisk.state === 'done' && checkTotal === 0 && <p className={"small c-green"}>높음·중간 리스크가 없습니다.</p>}
                {toCheck.map(r => <Fragment key={r.id}><ComparisonCheck className={`cmp-check ${checks[checkKey(r.id)] ? 'done' : ''}`}>
                    <Checkbox checked={Boolean(checks[checkKey(r.id)])} disabled={!isScheduler} aria-label={`${riskLabel(r, vname)} 확인`} onChange={e => {
                const on = e.currentTarget.checked;
                setCheck(checkKey(r.id), on);
                logActivity('리스크', on ? '리스크 확인' : '확인 해제', `${focusSim.label}, ${KIND[r.kind] ?? r.kind}`, riskLabel(r, vname));
              }} />
                    <ComparisonCheckT type="button" className={"cmp-check-t"} title={r.title} onClick={() => {
                setConfirmOpen(false); // 창을 닫고 배치 그림에서 그 리스크를 보인다
                toGantt(riskShip(r), r, focusSim.id);
              }}>
                      <Sev className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</Sev>
                      <span>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
                    </ComparisonCheckT>
                  </ComparisonCheck>
                  {checkNotes[checkKey(r.id)] && <p className={`small ${checkNotes[checkKey(r.id)].kind === 'missing' ? 'muted' : 'c-red'}`}>{checkNotes[checkKey(r.id)].text}</p>}
                  </Fragment>)}
              </ComparisonChecks>
              <RiskReasonField className={"risk-reason-field"}>
                <label htmlFor="risk-reason">판단 근거</label>
                <TextArea id="risk-reason" fill rows={3} value={currentDraft.reason} disabled={!isScheduler} onChange={e => updateDraft({
              reason: e.currentTarget.value
            })} placeholder="어떤 조건과 비용 차이로 이 안을 골랐나요?" />
              </RiskReasonField>
              <RiskReasonField className={"risk-reason-field"}>
                <label htmlFor="competing-candidate">경합한 후보</label>
                <div className={"bp6-html-select"}><select id="competing-candidate" value={currentDraft.alternativeSlot} disabled={!isScheduler} onChange={e => updateDraft({
                alternativeSlot: e.currentTarget.value
              })}>
                  <option value="">선택 안 함</option>
                  {all.filter(s => s.id !== focusSim.id).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select></div>
              </RiskReasonField>
              <RiskReasonField className={"risk-reason-field"}>
                <label htmlFor="decision-recheck">재검토 조건</label>
                <TextArea id="decision-recheck" fill rows={2} value={currentDraft.recheck} disabled={!isScheduler} onChange={e => updateDraft({
              recheck: e.currentTarget.value
            })} placeholder="어떤 조건이 바뀌면 다시 비교하나요?" />
              </RiskReasonField>
              {decisionError && <p className={"small c-red"} role="alert">{decisionError}</p>}
              {result.stale && !result.running && <p className={"small c-amber"}>계획 조건이 바뀌어 다시 계산한 뒤에 확정할 수 있습니다.</p>}
              {asking && attempt.current?.scope === scope ? <RiskConfirmation className={"risk-confirmation"} intent="warning" icon="warning-sign">
                  <p className={"small"}><b>{[uncheckedRisks.length && `확인하지 않은 리스크 ${uncheckedRisks.length}건`, mails.length && `결정하지 않은 조건 변경 요청 ${mails.length}건`].filter(Boolean).join(' · ')}</b>이 확정 기록에 함께 남습니다.{mails.length > 0 && ' 결정하지 않은 요청은 반영하지 않은 것으로 남고 이 계획에 들어가지 않습니다.'}</p>
                  <RiskButtons className={"risk-buttons"}><Button size="small" onClick={() => setAsking(false)}>돌아가기</Button><Button size="small" intent="warning" onClick={() => fix(true)}>그래도 확정</Button></RiskButtons>
                </RiskConfirmation> : <Button intent="primary" icon="endorsed" fill disabled={!isScheduler || blocked || Boolean(chain) || incomplete || riskWait} onClick={() => fix(false)}>{chain ? '조건 반영 중…' : cv ? `조건 ${cv.incIds.length}건 반영하고 ${focusSim.label}로 확정` : `${focusSim.label}로 확정`}</Button>}
              {isScheduler && <DecisionHistory scenarioId={scenarioKey} />}
            </div>
          </Panel>
          </DecideDialog>
          {fixedNow && <Button icon="arrow-left" onClick={() => setShowCands(false)}>확정 화면으로</Button>}
      </div>

      <RiskDialog sim={all.find(s => s.id === riskOpen)} rk={riskOpen ? riskOf(riskOpen) : null} tab={riskTab} setTab={setRiskTab} vname={vname} onClose={() => setRiskOpen(null)} onPick={r => {
      const id = riskOpen;
      setRiskOpen(null);
      pickRisk(id, r);
    }} />
      <DemDialog sim={demSim} items={demSim ? demItems(demSim) : []} focusVid={focus.vid} onClose={() => setDemOpen(null)} onPick={vid => {
      setDemOpen(null);
      pick(demSim.id);
      toGantt(vid);
    }} />
    </Screen>;
}
export default CompareView;
const DecideDialog = styled(Dialog)`
  &.bp6-dialog {
    width: min(820px, calc(100vw - 40px));
    max-height: calc(100vh - 40px);
    padding-bottom: 0;
    overflow: auto;
  }
`;
const DemOpen = styled.button`
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent);
  font: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
`;
const ComparisonColButton = styled.button`
  flex-wrap: wrap;
  text-align: left;

  & {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    background: none;
    padding: 0;
    font: 600 calc(12px * var(--fs)) var(--sans);
    color: var(--fg);
    cursor: pointer;
  }
`;
const PlanRadio = styled.span`
  width: 11px;
  height: 11px;
  border: 1px solid var(--line-3);
  border-radius: 50%;
  flex: none;

  th.on & {
    border-color: var(--accent);
    background: radial-gradient(var(--accent) 40%, transparent 45%);
  }
`;
const ComparisonMoney = styled.span`
  display: block;
  font: 600 calc(19px * var(--fs))/1.2 var(--mono);
  letter-spacing: -0.01em;
`;
const ComparisonVsBase = styled.span`
  display: block;
  margin-top: 2px;
  font-size: calc(11.5px * var(--fs));
  font-weight: 600;
`;
const ComparisonRiskRow = styled.tr`
  & td {
    padding-top: 8px;
    padding-bottom: 8px;
  }
`;
const RiskAmount = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
`;
const RiskTotal = styled.span`
  font-size: calc(26px * var(--fs));
  font-weight: 500;
  line-height: 1.5;

  @media (max-width: 1340px) {
    & {
      font-size: calc(24px * var(--fs));
    }
  }
`;
const ComparisonChecks = styled.div`
  display: grid;
  gap: 2px;
  padding: 8px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
`;
const ComparisonChecksHead = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  font-size: calc(12px * var(--fs));
`;
const ComparisonCheck = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 2px;

  & .bp6-control {
    margin: 3px 0 0;
  }
  &.done .cmp-check-t {
    opacity: 0.55;
  }
  &.mail .cmp-check-t {
    cursor: default;
  }
  &.mail .cmp-check-t:hover {
    background: none;
  }
`;
const ComparisonCheckT = styled.button`
  display: flex;
  gap: 6px;
  align-items: flex-start;
  padding: 2px 4px;
  border: 0;
  background: none;
  color: var(--fg);
  text-align: left;
  font: calc(11.5px * var(--fs))/1.4 var(--sans);
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
  }
  & small {
    display: block;
    margin-top: 1px;
    color: var(--fg-3);
    font-size: calc(10.5px * var(--fs));
  }
`;
const RiskReasonField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  & label {
    color: var(--fg-2);
    font-size: calc(11.5px * var(--fs));
  }
  & textarea {
    resize: vertical;
    min-height: 86px;
    font-size: calc(12px * var(--fs));
    line-height: 1.6;
  }
`;
const RiskConfirmation = styled(Callout)`
  &.bp6-callout {
    padding: 9px 9px 9px 35px;
    border: 1px solid var(--amber);
    background: var(--amber-wash);
  }
  & .risk-buttons {
    margin-top: 9px;
  }
`;
const RiskButtons = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;

  & > .bp6-button {
    flex: 1;
  }
`;
