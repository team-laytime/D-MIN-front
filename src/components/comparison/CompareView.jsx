import ownedStyles from "../timeline/gantt.module.css";
import Screen from "../common/Screen.jsx";
import ConditionBar from "./ConditionBar.jsx";
import { Callout, SegmentedControl, Checkbox, TextArea, Button } from "@blueprintjs/core";
import RunOnce from "./RunOnce.jsx";
import { EMPTY_DECISION, pctText, shortBerth } from "../../utils/views/Compare.js";
import Panel from "../common/Panel.jsx";
import { tanksOverSafe, TANK_SOFT_NOTE, riskLabel, KIND, riskShip, SEV } from "../../utils/risk.js";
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
import { logActivity } from "../../stores/workspace.js";
import DecisionHistory from "./DecisionHistory.jsx";
import RiskDialog from "./RiskDialog.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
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
  reference,
  restCells,
  result,
  riskCell,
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
  const cx = useCssClassNames([styles, styles1, ownedStyles]);
  return <Screen tab="compare" title="후보 비교·확정" bodyClass="plan-stack">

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
      <div className={cx("stack")}>
        <div className={cx(`cmp-top ${showReq ? 'with-req' : ''}`)}>
            <Panel code="CAND-REPORT" title="후보 비교" data-tour="cards">
              <table className={cx("dt cmp-report")}>
                <colgroup><col className={cx("cmp-c-label")} />{cols.map(s => <col key={s.id} />)}{[...pend, ...failed].map(([id]) => <col key={id} />)}</colgroup>
                <thead><tr><th />{cols.map(sim => <th key={sim.id} className={cx(sim.id === focusSim.id ? 'on' : '')} onClick={() => pick(sim.id)}>
                  <button type="button" className={cx("cmp-col")}><span className={cx("plan-radio")} aria-hidden="true" />{sim.label}<span className={cx("cmp-col-sub")}>{sim.preset?.label}</span>{sim.total === minTotal && <span className={cx("chip green")}>최저</span>}{sim.sameAsA && <span className={cx("chip")} title="이 후보의 조건으로 풀어도 후보 A와 배치가 같습니다">A와 같음</span>}{tanksOverSafe(sim).length > 0 && <span className={cx("chip amber")} title={`${TANK_SOFT_NOTE}: ${tanksOverSafe(sim).join(' · ')}`}>안전 범위 최소 초과</span>}</button>
                  {result.running && !waitBC ? <CandidateStatus>계산 중</CandidateStatus> : riskOf(sim.id).state === 'running' && <CandidateStatus>리스크 계산 중</CandidateStatus>}
                </th>)}{pend.map(([id, sub]) => <th key={id}><span className={cx("cmp-col")}>{id}<span className={cx("cmp-col-sub")}>{sub}</span></span><CandidateStatus>계산 중</CandidateStatus></th>)}{failed.map(([id, sub]) => <th key={id} className={cx("cmp-failed-h")}><span className={cx("cmp-col")}>{id}<span className={cx("cmp-col-sub")}>{sub}</span></span></th>)}</tr></thead>
                <tbody>
                  <tr><th>총 예상 체선료</th>{cols.map(sim => td(sim, <><span className={cx(`cmp-money ${dim}`)}><CountMoney cents={sim.total} /></span>
                      {cv && baseTotals[sim.id] != null && sim.total != null && <span className={cx(`cmp-vs-base ${sim.total < baseTotals[sim.id] ? 'c-green' : sim.total > baseTotals[sim.id] ? 'c-red' : 'muted'}`)}>
                        기준 대비 {sim.total === baseTotals[sim.id] ? '같음' : `${sim.total < baseTotals[sim.id] ? '−' : '+'}${money(Math.abs(sim.total - baseTotals[sim.id]))}`}</span>}</>, `num cmp-total ${flash[sim.id] ? 'flash' : ''}`))}{pendingCells}</tr>
                  <tr><th>최저안 대비</th>{cols.map(sim => td(sim, sim.total === minTotal ? '가장 낮음' : `+${money(sim.total - minTotal)} (${pctText(sim.total, minTotal)})`, `num ${dim} ${sim.total === minTotal ? 'c-green' : 'muted'}`))}{restCells}</tr>
                  <tr><th>체선 발생</th>{cols.map(sim => {
                  const d = demOf(sim);
                  return td(sim, <>{d.length}척 <span className={cx("muted small")}>· {hm(d.reduce((s, p) => s + p.dem.excessMin, 0))}</span></>, `num ${dim}`);
                })}{restCells}</tr>
                  <tr><th>고정한 배</th>{cols.map(sim => td(sim, `${sim.placements.filter(p => p.fixed).length}척`, `num ${dim}`))}{restCells}</tr>
                  <tr className={cx("cmp-risk-row")}><th>리스크</th>{cols.map(sim => td(sim, riskCell(sim)))}{restCells}</tr>
                </tbody>
              </table>
            </Panel>
          {showReq && <div className={cx("cmp-top-side")}>
              <MailDecide scen={scen} mails={mails} decided={decidedIncs} decision={mailDecision} onDecide={decideMails} onUndo={undoMailDecision} onTry={enterConditionView} sel={condSel} onToggle={toggleCondition} isCached={condCached} shownIds={cv?.incIds ?? []} canEdit={isScheduler} running={result.running || waitBC || Boolean(chain)} />
          </div>}
        </div>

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
            </>}>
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
          {isScheduler && !incomplete && <SimilarCases key={scope} context={context} reference={reference} blocked={blocked} onReference={record => updateDraft({
        reference: record ? {
          ...record,
          scope
        } : null
      })} />}

          <Panel code="PLAN-DECIDE" title="이 안으로 확정" data-tour="decide" pad actions={<SegmentedControl size="small" intent="primary" value={focusSim.id} options={all.map(s => ({
        value: s.id,
        label: s.id
      }))} onValueChange={pick} />}>
            <div className={cx("risk-decision stack")}>
              <div className={cx("risk-amount")}>
                <span className={cx("strong")}>{focusSim.label}, {focusSim.preset?.label}</span>
                <span className={cx("risk-total num")}><CountMoney cents={focusSim.total} /></span>
                <span className={cx("small muted")}>최저안 대비 <span className={cx(`num ${focusSim.total === minTotal ? 'c-green' : ''}`)}>{focusSim.total === minTotal ? '가장 낮음' : `+${money(focusSim.total - minTotal)}`}</span></span>
              </div>
              <div className={cx("cmp-checks")} data-tour="risks">
                <div className={cx("cmp-checks-head")}>
                  <b>확인할 리스크</b>
                  {!riskWait && (focusRisk.state === 'error' ? <span className={cx("c-red small")}>계산 못 함</span> : <span className={cx(`small ${checkedN < checkTotal ? 'c-amber' : 'c-green'}`)}><span className={cx("num")}>{checkTotal}</span>건 중 <span className={cx("num")}>{checkedN}</span>건 확인</span>)}
                </div>
                {focusRisk.state === 'error' && <p className={cx("small c-red")}>{focusRisk.error}</p>}
                {focusRisk.state === 'done' && checkTotal === 0 && <p className={cx("small c-green")}>높음·중간 리스크가 없습니다.</p>}
                {toCheck.map(r => <div key={r.id} className={cx(`cmp-check ${checks[checkKey(r.id)] ? 'done' : ''}`)}>
                    <Checkbox checked={Boolean(checks[checkKey(r.id)])} disabled={!isScheduler} aria-label={`${riskLabel(r, vname)} 확인`} onChange={e => {
                const on = e.currentTarget.checked;
                setCheck(checkKey(r.id), on);
                logActivity('리스크', on ? '리스크 확인' : '확인 해제', `${focusSim.label}, ${KIND[r.kind] ?? r.kind}`, riskLabel(r, vname));
              }} />
                    <button type="button" className={cx("cmp-check-t")} title={r.title} onClick={() => toGantt(riskShip(r), r, focusSim.id)}>
                      <span className={cx(`sev ${SEV[r.severity].tone}`)}>{SEV[r.severity].text}</span>
                      <span>{riskLabel(r, vname)}<small>{KIND[r.kind] ?? r.kind} · {fmt(toMin(r.start))} ~ {fmt(toMin(r.end))}</small></span>
                    </button>
                  </div>)}
              </div>
              <div className={cx("risk-reason-field")}>
                <label htmlFor="risk-reason">판단 근거</label>
                <TextArea id="risk-reason" fill rows={3} value={currentDraft.reason} disabled={!isScheduler} onChange={e => updateDraft({
              reason: e.currentTarget.value
            })} placeholder="어떤 조건과 비용 차이로 이 안을 골랐나요?" />
              </div>
              <div className={cx("risk-reason-field")}>
                <label htmlFor="competing-candidate">경합한 후보</label>
                <div className={cx("bp6-html-select")}><select id="competing-candidate" value={currentDraft.alternativeSlot} disabled={!isScheduler} onChange={e => updateDraft({
                alternativeSlot: e.currentTarget.value
              })}>
                  <option value="">선택 안 함</option>
                  {all.filter(s => s.id !== focusSim.id).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select></div>
              </div>
              <div className={cx("risk-reason-field")}>
                <label htmlFor="decision-recheck">재검토 조건</label>
                <TextArea id="decision-recheck" fill rows={2} value={currentDraft.recheck} disabled={!isScheduler} onChange={e => updateDraft({
              recheck: e.currentTarget.value
            })} placeholder="어떤 조건이 바뀌면 다시 비교하나요?" />
              </div>
              {reference && <p className={cx("small")}>참고 사례 {reference.asOf.slice(0, 10)} {reference.title}</p>}
              {decisionError && <p className={cx("small c-red")} role="alert">{decisionError}</p>}
              {result.stale && !result.running && <p className={cx("small c-amber")}>계획 조건이 바뀌어 다시 계산한 뒤에 확정할 수 있습니다.</p>}
              {asking && attempt.current?.scope === scope ? <Callout className={cx("risk-confirmation")} intent="warning" icon="warning-sign">
                  <p className={cx("small")}><b>{[uncheckedRisks.length && `확인하지 않은 리스크 ${uncheckedRisks.length}건`, mails.length && `결정하지 않은 조건 변경 요청 ${mails.length}건`].filter(Boolean).join(' · ')}</b>이 확정 기록에 함께 남습니다.{mails.length > 0 && ' 결정하지 않은 요청은 반영하지 않은 것으로 남고 이 계획에 들어가지 않습니다.'}</p>
                  <div className={cx("risk-buttons")}><Button size="small" onClick={() => setAsking(false)}>돌아가기</Button><Button size="small" intent="warning" onClick={() => fix(true)}>그래도 확정</Button></div>
                </Callout> : <Button intent="primary" icon="endorsed" fill disabled={!isScheduler || blocked || Boolean(chain) || incomplete || riskWait} onClick={() => fix(false)}>{chain ? '조건 반영 중…' : cv ? `조건 ${cv.incIds.length}건 반영하고 ${focusSim.label}로 확정` : `${focusSim.label}로 확정`}</Button>}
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
export default withStyles(CompareView, [styles, styles1, ownedStyles]);
