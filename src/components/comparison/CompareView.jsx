import Chip from "../common/Chip.jsx";
import ComparisonColSub from "./primitives/ComparisonColSub.jsx";
import ComparisonCol from "./primitives/ComparisonCol.jsx";
import CandidateTable from "./primitives/CandidateTable.jsx";
import ComparisonTop from "./primitives/ComparisonTop.jsx";
import Sev from "../precedents/primitives/Sev.jsx";
import PlanStack from "../planning/primitives/PlanStack.jsx";
import GanttBody from "../timeline/primitives/GanttBody.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import ConditionBar from "./ConditionBar.jsx";
import { Callout, SegmentedControl, Checkbox, TextArea, Button } from "@blueprintjs/core";
import RunOnce from "./RunOnce.jsx";
import { EMPTY_DECISION, pctText, shortBerth } from "../../utils/views/Compare.js";
import Panel from "../common/Panel.jsx";
import { tankSoftSides, TANK_SOFT_NOTE, riskLabel, KIND, riskShip, SEV } from "../../utils/risk.js";
import CandidateStatus from "./CandidateStatus.jsx";
import CountMoney from "./CountMoney.jsx";
import { money, fmt, toMin } from "../../utils/time.js";
import { hm } from "../../utils/views/PlanGantt.js";
import MailDecide from "./MailDecide.jsx";
import LivePreview from "./LivePreview.jsx";
import GanttLegend from "./GanttLegend.jsx";
import PlanGantt from "../timeline/PlanGantt.jsx";
import DemList from "./DemList.jsx";
import SimilarCases from "../precedents/SimilarCases.jsx";
import Recommendation from "./Recommendation.jsx";
import { logActivity } from "../../stores/workspace.js";
import DecisionHistory from "./DecisionHistory.jsx";
import RiskDialog from "./RiskDialog.jsx";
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
  checks,
  cols,
  computingSlot,
  condCached,
  condSel,
  context,
  currentDraft,
  cv,
  decideMails,
  decidedIncs,
  decisionError,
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
  leaveConditionView,
  liveOn,
  liveSlot,
  liveTabs,
  mailDecision,
  mails,
  minTotal,
  onGanttFocus,
  openVessel,
  pend,
  pendingCells,
  pick,
  pickRisk,
  range,
  rec,
  recRef,
  reference,
  riskText,
  setSeenCase,
  cardsRef,
  restCells,
  result,
  riskCell,
  riskSummaryPending,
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
  setLiveSlot,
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
  const appliedIncs = decidedIncs.filter(d => d.status === 'applied');
  const appliedNames = appliedIncs.map(({
    inc
  }) => inc.kind).join(' · ');
  return <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack" bodyAs={PlanStack}>

      {/* 12-03 「계획 조건이 바뀌었습니다 · 다시 계산」 안내는 띄우지 않는다(저장된 결과를 불러오는 사이에도 떠서). 다시 계산은 계획 조건 화면에서 */}
      {cv && <ConditionBar scen={scen} cv={cv} onBack={leaveConditionView} />}
      {result.calcError && <Callout intent="danger" icon="error" title="다시 계산하지 못했습니다">{result.calcError}</Callout>}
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
            <Panel code="CAND-REPORT" title="후보 비교" data-tour="cards" ref={cardsRef}>
              {/* 12-07 조건 변경 요청이 이 후보에 들어갔는지 한 줄로(오른쪽 목록만으로는 후보에 반영됐는지 알기 어려움) */}
              {(cv || appliedIncs.length > 0) && <CandidateBasis className={`small ${cv ? 'try' : shownStale ? 'stale' : 'on'}`} role="note">
                  {cv ? <>체크한 조건 변경 <b>{cv.incIds.length}건</b>을 넣어 <b>미리 계산한 후보</b>입니다. 계획 조건에는 확정할 때 반영합니다.</>
                : shownStale ? <>조건 변경 <b>{appliedIncs.length}건</b>({appliedNames})이 계획 조건에 들어갔지만, 지금 후보는 그 전 조건으로 계산한 것입니다. 다시 계산하면 반영됩니다.</>
                : <>메일로 요청받은 조건 변경 <b>{appliedIncs.length}건</b>({appliedNames})을 <b>반영해 계산한 후보</b>입니다.</>}
                </CandidateBasis>}
              <CandidateTable className={"dt cmp-report"}>
                <colgroup><col className={"cmp-c-label"} />{cols.map(s => <col key={s.id} />)}{[...pend, ...failed].map(([id]) => <col key={id} />)}</colgroup>
                <thead><tr><th />{cols.map(sim => <th key={sim.id} className={sim.id === focusSim.id ? 'on' : ''} onClick={() => pick(sim.id)}>
                  <ComparisonColButton type="button" className={"cmp-col"}><PlanRadio className={"plan-radio"} aria-hidden="true" />{sim.label}<ComparisonColSub className={"cmp-col-sub"}>{sim.preset?.label}</ComparisonColSub>{sim.total === minTotal && <Chip className={"chip green"}>최저</Chip>}{sim.sameAsA && <Chip className={"chip"} title="이 후보의 조건으로 풀어도 후보 A와 배치가 같습니다">A와 같음</Chip>}{tankSoftSides(sim).short.length > 0 && <Chip className={"chip amber"} title={`${TANK_SOFT_NOTE}: ${tankSoftSides(sim).short.join(' · ')}`}>안전 재고 부족</Chip>}{tankSoftSides(sim).over.length > 0 && <Chip className={"chip amber"} title={`${TANK_SOFT_NOTE}: ${tankSoftSides(sim).over.join(' · ')}`}>안전 재고 초과</Chip>}{rec?.slot === sim.id && <RecJump className={"chip violet"} title="눌러서 AI 추천 근거 보기 · 결정 보조용, 확정은 스케줄러" onClick={() => recRef.current?.scrollIntoView({
                    block: 'start',
                    behavior: 'smooth'
                  })}>AI 추천</RecJump>}</ComparisonColButton>
                  {result.running && !waitBC ? <CandidateStatus>계산 중</CandidateStatus> : riskOf(sim.id).state === 'running' && <CandidateStatus>리스크 계산 중</CandidateStatus>}
                </th>)}{pend.map(([id, sub]) => <th key={id}><ComparisonCol className={"cmp-col"}>{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonCol><CandidateStatus>계산 중</CandidateStatus></th>)}{failed.map(([id, sub]) => <th key={id} className={"cmp-failed-h"}><ComparisonCol className={"cmp-col"}>{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonCol></th>)}</tr></thead>
                <tbody>
                  <tr><th>총 예상 체선료</th>{cols.map(sim => td(sim, <><ComparisonMoney className={`cmp-money ${dim}`}><CountMoney cents={sim.total} /></ComparisonMoney>
                      {cv && baseTotals[sim.id] != null && sim.total != null && <ComparisonVsBase className={`cmp-vs-base ${sim.total < baseTotals[sim.id] ? 'c-green' : sim.total > baseTotals[sim.id] ? 'c-red' : 'muted'}`}>
                        기준 대비 {sim.total === baseTotals[sim.id] ? '같음' : `${sim.total < baseTotals[sim.id] ? '−' : '+'}${money(Math.abs(sim.total - baseTotals[sim.id]))}`}</ComparisonVsBase>}</>, `num cmp-total ${flash[sim.id] ? 'flash' : ''}`))}{pendingCells}</tr>
                  <tr><th>최저안 대비</th>{cols.map(sim => td(sim, sim.total === minTotal ? '가장 낮음' : `+${money(sim.total - minTotal)} (${pctText(sim.total, minTotal)})`, `num ${dim} ${sim.total === minTotal ? 'c-green' : 'muted'}`))}{restCells}</tr>
                  <tr><th>체선 발생</th>{cols.map(sim => {
                  const d = demOf(sim);
                  return td(sim, <>{d.length}척 <span className={"muted small"}>· {hm(d.reduce((s, p) => s + p.dem.excessMin, 0))}</span></>, `num ${dim}`);
                })}{restCells}</tr>
                  <tr><th>고정한 배</th>{cols.map(sim => td(sim, `${sim.placements.filter(p => p.fixed).length}척`, `num ${dim}`))}{restCells}</tr>
                  {riskSummaryPending && <SummaryLoadingRow className="cmp-risk-loading-row">
                    <th rowSpan={2}>AI 리스크 요약</th>
                    <td colSpan={cols.length + pend.length + failed.length}>
                      <div role="status">후보별 핵심 위험과 영향을 요약하고 있습니다.</div>
                      <small>완성되면 이 자리에 표시됩니다. 원본 리스크는 아래에서 바로 확인할 수 있습니다.</small>
                    </td>
                  </SummaryLoadingRow>}
                  <ComparisonRiskRow className={"cmp-risk-row"}>{!riskSummaryPending && <th>AI 리스크 요약</th>}{cols.map(sim => td(sim, riskCell(sim)))}{restCells}</ComparisonRiskRow>
                </tbody>
              </CandidateTable>
            </Panel>
          {showReq && <ComparisonTopSide className={"cmp-top-side"}>
              <MailDecide scen={scen} mails={mails} decided={decidedIncs} decision={mailDecision} onDecide={decideMails} onUndo={undoMailDecision} onTry={enterConditionView} sel={condSel} onToggle={toggleCondition} isCached={condCached} shownIds={cv?.incIds ?? []} canEdit={isScheduler} running={result.running || waitBC || Boolean(chain)} />
          </ComparisonTopSide>}
        </ComparisonTop>

          <Panel code="BERTH PLAN" title={liveOn ? `배치 결과 · 후보 ${liveSlot} · ${liveSlot === computingSlot ? '실시간 계산 중' : '계산 대기'}` : `배치 결과 · ${gSim.label}${gSim.preset ? ` (${gSim.preset.label})` : ''}${shownStale ? ' · 다시 계산 전 값' : ''}`} bodyClass="pg-body" data-tour="order" ref={ganttRef} actions={<>
              <SegmentedControl size="small" value={liveOn ? `live:${liveSlot}` : gSim.id} options={[...cols.map(s => ({
          value: s.id,
          label: s.label
        })), ...liveTabs.map(({
          value,
          label
        }) => ({
          value,
          label
        }))]} onValueChange={v => v.startsWith('live:') ? setLiveSlot(v.slice(5)) : pick(v)} />
            </>} bodyAs={GanttBody}>
            {liveOn ? <LivePreview key={`${result.runId}-${liveSlot}`} runId={result.runId} slot={liveSlot} computing={liveSlot === computingSlot} waitFor={liveTabs.find(t => t.value === `live:${liveSlot}`)?.prev} /> : <>
                <GanttLegend keys={['bar', 'dem', 'wait', 'pin', 'night']} />
                <PlanGantt sim={gSim} sims={cols} refId={gRef.id} scen={scen} range={range} focus={focus} onFocus={onGanttFocus} loading={shownStale} risks={riskOf(gSim.id).data?.risks ?? []} onOpenCard={vid => openVessel(focusSim.id, vid, {
            mode: 'evidence'
          })} />
              </>}
          </Panel>

          <DemList title={`${focusSim.label} 체선 발생 선박`} focusVid={focus.vid} onPick={toGantt} items={demOf(focusSim).sort((a, b) => b.dem.cents - a.dem.cents).map(p => ({
        vid: p.vid,
        name: vname(p.vid),
        berth: shortBerth(bById[p.bid], p.bid),
        etb: p.etb,
        cents: p.dem.cents,
        min: p.dem.excessMin
      }))} />
          {isScheduler && !incomplete && <SimilarCases key={scope} context={context} blocked={blocked} onMatch={record => setSeenCase(record ? {
        ...record,
        scope
      } : null)} />}
          {/* 후보 추천(결정 보조). 확정 바로 위에 둔다. 없으면(NONE) 흐린 한 줄, 기능을 꺼 두었으면 아무것도 */}
          {rec && <div ref={recRef}><Recommendation rec={rec} riskText={riskText} stale={result.stale} whatIf={Boolean(cv)} onPick={slot => {
          pick(slot);
          cardsRef.current?.scrollIntoView({
            block: 'start',
            behavior: 'smooth'
          });
        }} /></div>}

          <Panel code="PLAN-DECIDE" title="이 안으로 확정" data-tour="decide" pad actions={<SegmentedControl size="small" intent="primary" value={focusSim.id} options={all.map(s => ({
        value: s.id,
        label: s.id
      }))} onValueChange={pick} />}>
            <div className={"risk-decision stack"}>
              <RiskAmount className={"risk-amount"}>
                <span className={"strong"}>{focusSim.label}, {focusSim.preset?.label}</span>
                <RiskTotal className={"risk-total num"}><CountMoney cents={focusSim.total} /></RiskTotal>
                <span className={"small muted"}>최저안 대비 <span className={`num ${focusSim.total === minTotal ? 'c-green' : ''}`}>{focusSim.total === minTotal ? '가장 낮음' : `+${money(focusSim.total - minTotal)}`}</span></span>
              </RiskAmount>
              <ComparisonChecks className={"cmp-checks"} data-tour="risks">
                <ComparisonChecksHead className={"cmp-checks-head"}>
                  <b>확인할 리스크</b>
                  {!riskWait && (focusRisk.state === 'error' ? <span className={"c-red small"}>계산 못 함</span> : <span className={`small ${checkedN < checkTotal ? 'c-amber' : 'c-green'}`}><span className={"num"}>{checkTotal}</span>건 중 <span className={"num"}>{checkedN}</span>건 확인</span>)}
                </ComparisonChecksHead>
                {focusRisk.state === 'error' && <p className={"small c-red"}>{focusRisk.error}</p>}
                {focusRisk.state === 'done' && checkTotal === 0 && <p className={"small c-green"}>높음·중간 리스크가 없습니다.</p>}
                {toCheck.map(r => <ComparisonCheck key={r.id} className={`cmp-check ${checks[checkKey(r.id)] ? 'done' : ''}`}>
                    <Checkbox checked={Boolean(checks[checkKey(r.id)])} disabled={!isScheduler} aria-label={`${riskLabel(r, vname)} 확인`} onChange={e => {
                const on = e.currentTarget.checked;
                setCheck(checkKey(r.id), on);
                logActivity('리스크', on ? '리스크 확인' : '확인 해제', `${focusSim.label}, ${KIND[r.kind] ?? r.kind}`, riskLabel(r, vname));
              }} />
                    <ComparisonCheckT type="button" className={"cmp-check-t"} title={r.title} onClick={() => toGantt(riskShip(r), r, focusSim.id)}>
                      <Sev className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</Sev>
                      <span>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
                    </ComparisonCheckT>
                  </ComparisonCheck>)}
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
              {reference && <p className={"small"}>함께 본 유사 사례 {reference.asOf.slice(0, 10)} {reference.title} · 확정하면 기록에 남음</p>}
              {decisionError && <p className={"small c-red"} role="alert">{decisionError}</p>}
              {result.stale && !result.running && <p className={"small c-amber"}>계획 조건이 바뀌어 다시 계산한 뒤에 확정할 수 있습니다.</p>}
              {asking && attempt.current?.scope === scope ? <RiskConfirmation className={"risk-confirmation"} intent="warning" icon="warning-sign">
                  <p className={"small"}><b>{[uncheckedRisks.length && `확인하지 않은 리스크 ${uncheckedRisks.length}건`, mails.length && `결정하지 않은 조건 변경 요청 ${mails.length}건`].filter(Boolean).join(' · ')}</b>이 확정 기록에 함께 남습니다.{mails.length > 0 && ' 결정하지 않은 요청은 반영하지 않은 것으로 남고 이 계획에 들어가지 않습니다.'}</p>
                  <RiskButtons className={"risk-buttons"}><Button size="small" onClick={() => setAsking(false)}>돌아가기</Button><Button size="small" intent="warning" onClick={() => fix(true)}>그래도 확정</Button></RiskButtons>
                </RiskConfirmation> : <Button intent="primary" icon="endorsed" fill disabled={!isScheduler || blocked || Boolean(chain) || incomplete || riskWait} onClick={() => fix(false)}>{chain ? '조건 반영 중…' : cv ? `조건 ${cv.incIds.length}건 반영하고 ${focusSim.label}로 확정` : `${focusSim.label}로 확정`}</Button>}
              {isScheduler && <DecisionHistory scenarioId={scenarioKey} />}
            </div>
          </Panel>
          {fixedNow && <Button icon="arrow-left" onClick={() => setShowCands(false)}>확정 화면으로</Button>}
      </div>

      <RiskDialog sim={all.find(s => s.id === riskOpen)} rk={riskOpen ? riskOf(riskOpen) : null} tab={riskTab} setTab={setRiskTab} vname={vname} onClose={() => setRiskOpen(null)} onPick={r => {
      const id = riskOpen;
      setRiskOpen(null);
      pickRisk(id, r);
    }} />
    </Screen>;
}
export default CompareView;
const RecJump = styled(Chip)`
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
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
const SummaryLoadingRow = styled.tr`
  & > td {
    cursor: default;
    color: var(--fg-2);
    padding: 12px 10px 6px;
    font-size: calc(11.5px * var(--fs));
    line-height: 1.6;
  }
  & > td:hover { background: transparent; }
  & small {
    display: block;
    margin-top: 3px;
    color: var(--fg-3);
    font-size: calc(10.5px * var(--fs));
  }
`;
const ComparisonTopSide = styled.div`
  position: relative;
  min-height: 240px;

  & > .panel {
    position: absolute;
    inset: 0;
  }
  & > .panel > .panel-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  @media (max-width: 1180px) {
    & {
      position: static;
      min-height: 0;
    }
  }
  @media (max-width: 1180px) {
    & > .panel {
      position: static;
      max-height: 360px;
    }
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
const CandidateBasis = styled.p`
  margin: 0 0 8px;
  padding: 6px 10px;
  border-left: 3px solid var(--green);
  background: color-mix(in srgb, var(--green) 7%, transparent);

  &.try {
    border-left-color: var(--accent);
    background: var(--accent-wash);
  }
  &.stale {
    border-left-color: var(--amber);
    background: color-mix(in srgb, var(--amber) 8%, transparent);
  }
`;
