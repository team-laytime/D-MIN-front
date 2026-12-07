import PinDef from "./primitives/PinDef.jsx";
import PinK from "./primitives/PinK.jsx";
import PinLabel from "./primitives/PinLabel.jsx";
import VtUndo from "./primitives/VtUndo.jsx";
import PinU from "./primitives/PinU.jsx";
import PlanInputPlanStack from "./primitives/PlanInputPlanStack.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import { useState } from "react";
import { Button, Spinner, Icon, Callout } from "@blueprintjs/core";
import MailChanges from "./MailChanges.jsx";
import TabIcon from "./TabIcon.jsx";
import VesselTab from "./VesselTab.jsx";
import BerthTab from "./BerthTab.jsx";
import TankPlan from "./TankPlan.jsx";
import ParamInput from "./ParamInput.jsx";
import Occupied from "./Occupied.jsx";
import NightPilot from "./NightPilot.jsx";
import { fmt } from "../../utils/time.js";
import { WIND_GROUPS } from "../../utils/scenDiff.js";
import NumField from "./NumField.jsx";
import WindChart from "./WindChart.jsx";
function ScenarioInputView({
  addBlock,
  berthById,
  blocksOf,
  calcState,
  canRecalc,
  decideMails,
  editBlock,
  errors,
  etaDesc,
  fieldOf,
  go,
  mailPick,
  maxWind,
  mine,
  pendingIncs,
  piTab,
  piers,
  planWind,
  pv,
  query,
  rawOf,
  recalc,
  removeBlock,
  resetParam,
  result,
  running,
  scen,
  setBlockTime,
  setEta,
  setEtaDesc,
  setMailPick,
  setParam,
  setPiTab,
  setQuery,
  setShift,
  setWind,
  shiftDef,
  shiftOf,
  tanks,
  vessels,
  wind,
  windCur,
  windDef
}) {
  // 12-05 계산 단추는 「계산하기」 하나. 남은 조건 변경 메일은 체크한 것 반영 · 나머지 반영 안 함으로 정하고 후보 비교로 가서 계산한다.
  //   메일 결정이 끝날 때까지 다시 누르지 못한다(결정마다 서버가 계산을 접수해 연타하면 계산이 쌓였다)
  const [deciding, setDeciding] = useState(false);
  //   12-07 계획 조건이 바뀐 상태(stale)면 새로 계산(recalc, fresh)을 접수한다. 남은 메일이 있으면 결정이 먼저이고, 결정에서 서버가 재계산을
  //   접수하지 않았을 때만 이어서 recalc를 부른다(recalcAfter, 계산이 둘 쌓이지 않게). stale이 아니면 지금처럼 후보 비교로 이동만
  const calculate = async () => {
    if (deciding) return;
    const stale = Boolean(result.stale);
    if (!pendingIncs.length) {
      // recalc를 먼저 불러 접수 중 표시를 세운 뒤 이동한다(후보 비교 진입의 ensureRun이 따로 접수하지 않게)
      if (stale) recalc().catch(() => null);
      go('compare');
      return;
    }
    setDeciding(true);
    const picked = pendingIncs.filter(i => mailPick[i.id]).map(i => i.id);
    setMailPick({});
    go('compare');
    try {
      await decideMails(picked, {
        recalcAfter: stale
      });
    } finally {
      setDeciding(false);
    }
  };
  const calcTitle = pendingIncs.length ? '체크한 메일은 반영, 나머지는 반영 안 함으로 정하고 후보 비교에서 계산합니다' : '후보 비교로 가서 지금 조건으로 계산합니다';
  return <Screen tab="input" title="계획 조건" step={1} bodyClass="plan-input plan-stack" actions={<>
        <Button intent="primary" icon={running || deciding ? <Spinner size={14} /> : 'calculator'} endIcon="arrow-right" disabled={!scen?.server || errors.length > 0 || deciding} title={result.stale ? calcTitle : '계산된 후보를 후보 비교에서 봅니다'} onClick={calculate}>
          {deciding ? '메일 반영 중' : running ? '계산 중' : '계산하기'}
        </Button>
      </>} bodyAs={PlanInputPlanStack}>

      {calcState !== 'ok' && <PiCalc className={`pi-calc ${calcState}`} data-tour="recalc">
        {calcState === 'run' ? <><Spinner size={14} /><b>계산 중, 약 1분</b><span className={"muted"}>후보 {scen.presets.length}개를 동시에 계산합니다.</span></> : calcState === 'bad' ? <><Icon icon="error" size={14} /><b>다시 계산하지 못했습니다</b><span>{result.calcError}</span></> : calcState === 'warn' ? <><Icon icon="warning-sign" size={14} /><b>계획 조건이 바뀌었습니다</b><span>현재 후보는 바뀌기 전 조건으로 계산한 것입니다. 「계산하기」를 누르면 바뀐 조건으로 계산합니다.</span></> : null}
        {(calcState === 'warn' || calcState === 'bad') && <Button size="small" intent="warning" icon="calculator" disabled={!canRecalc || deciding} title={calcTitle} onClick={calculate}>계산하기</Button>}
      </PiCalc>}

      <MailChanges scen={scen} pick={mailPick} setPick={setMailPick} calcState={calcState} />

      {errors.length > 0 && <PlanErrors intent="danger" icon="error" title={`입력 오류 ${errors.length}건, 고쳐야 다시 계산할 수 있습니다`} className={"plan-errors"}>
          <ul>{errors.map(e => <li key={e}>{e}</li>)}</ul>
        </PlanErrors>}

      {/* 11-25 계획 조건을 묶음별 탭으로 나눈다: 선박 / 부두(선석) / 엔진 조절값 / 기상. 탭마다 선 그림 아이콘 */}
      <PiTabs className={"pi-tabs"} role="tablist" aria-label="계획 조건 묶음">
        {[{
        id: 'vessel',
        label: '선박',
        meta: `${scen.vessels.length}척`
      }, {
        id: 'berth',
        label: '부두(선석)',
        meta: `${scen.berths.length}곳${scen.blocks.length ? `, 사용 불가 ${scen.blocks.length}` : ''}`
      }, {
        id: 'weather',
        label: '운영 여건',
        meta: '생산계획, 날씨 등'
      }].map(t => <button key={t.id} type="button" role="tab" aria-selected={piTab === t.id} className={piTab === t.id ? 'on' : ''} onClick={() => setPiTab(t.id)}>
            <TabIcon kind={t.id} /><b>{t.label}</b><span>{t.meta}</span>
          </button>)}
      </PiTabs>

      {/* 11-25 선박 탭: 목록에는 고칠 수 있는 값(ETA)만 둔다. 제원, 화물, 계약 조건은 배를 누르면 오른쪽에,
          두 척을 고르면 나란히 비교로 보여 준다. */}
      {piTab === 'vessel' && <VesselTab scen={scen} vessels={vessels} query={query} setQuery={setQuery} etaDesc={etaDesc} setEtaDesc={setEtaDesc} setEta={setEta} rawOf={rawOf} berthById={berthById} />}

      {/* 11-25 부두 탭: 목록(선석, 사용 불가) + 오른쪽 상세(제원, 취급 제품, 사용 불가 구간 편집) */}
      {piTab === 'berth' && <BerthTab scen={scen} piers={piers} blocksOf={blocksOf} addBlock={addBlock} editBlock={editBlock} removeBlock={removeBlock} setBlockTime={setBlockTime} shift={{
      of: shiftOf,
      def: shiftDef,
      set: setShift
    }} />}

      {/* 11-25 운영 여건: 생산계획과 탱크 재고(최적화 팀 후보정 값), 관측 풍속. 모두 계획 입력이라 고치지 않는다 */}
      {piTab === 'weather' && <Env className={"env"} data-tour="env">
          <TankPlan tanks={tanks} basis={mine ? `확정 계획 v${mine.no}대로` : '기존 계획대로'} win={scen.window} safe={[pv(fieldOf('tank.safe_min_pct')), pv(fieldOf('tank.safe_max_pct'))]} inputs={<><ParamInput f={fieldOf('tank.safe_min_pct')} scen={scen} setParam={setParam} resetParam={resetParam} /><ParamInput f={fieldOf('tank.safe_max_pct')} scen={scen} setParam={setParam} resetParam={resetParam} /></>} />
          <Env2 className={"env-2"}>
            <Occupied list={scen.occupied ?? []} berthById={berthById} />
            <NightPilot rule={scen.nightPilot} vessels={scen.vessels} />
          </Env2>
          <Wx className={"wx"}>
            <WxHead className={"wx-head"}>
              <h3>풍속</h3>
              <div><span>최대 풍속</span><b className={maxWind && maxWind.ms >= planWind ? 'c-red' : ''}>{maxWind ? <>{maxWind.ms.toFixed(1)} m/s <WxAt className={"wx-at"}>{fmt(maxWind.t)}</WxAt></> : '-'}</b></div>
              <WxPlan className={"wx-plan"}>
                <span>계획용 하역 중단 풍속</span>
                <WxInputs className={"wx-inputs"}>
                  {WIND_GROUPS.map(g => {
                const def = windDef[g.key][0],
                  cur = windCur[g.key][0];
                return <PinLabel key={g.key} className={`pin ${cur !== def ? 'changed' : ''}`}>
                        <PinK className={"pin-k"}>{g.label}</PinK>
                        <NumField value={cur} label={`${g.label} 계획용 하역 중단 풍속`} onCommit={v => v > def ? `계획용 풍속 기준은 하역 중단 기준 ${def} m/s보다 높게 잡을 수 없습니다.` : v < 5 ? '계획용 풍속 기준은 5 m/s 이상이어야 합니다.' : (setWind(g.key, v), null)} />
                        <PinU className={"pin-u"}>m/s</PinU>
                        {cur !== def ? <VtUndo type="button" className={"vt-undo"} title={`기준 ${def} m/s로`} aria-label={`${g.label} 기준값으로`} onClick={() => setWind(g.key, def)}><Icon icon="undo" size={13} /></VtUndo> : <PinDef className={"pin-def"}>기준</PinDef>}
                      </PinLabel>;
              })}
                </WxInputs>
              </WxPlan>
            </WxHead>
            <WxChart className={"wx-chart"}><WindChart wind={wind} win={scen.window} plan={planWind} stop={windDef['#3~7'][0]} groups={WIND_GROUPS.map(g => ({
            ...g,
            stop: windDef[g.key][0],
            leave: windDef[g.key][1]
          }))} /></WxChart>
          </Wx>
        </Env>}
    </Screen>;
}
export default ScenarioInputView;
const PiCalc = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 7px 12px;
  border: 1px solid var(--line-2);
  border-left-width: 3px;
  background: var(--bg-2);
  font-size: calc(12px * var(--fs));

  & > .bp6-button {
    margin-left: auto;
  }
  &.ok {
    border-left-color: var(--green);
  }
  &.ok > .bp6-icon {
    color: var(--green);
  }
  &.warn {
    border-color: var(--amber);
    background: var(--amber-wash);
  }
  &.warn > .bp6-icon {
    color: var(--amber);
  }
  &.warn b {
    color: var(--amber);
  }
  &.bad {
    border-color: var(--red);
    background: var(--red-wash);
  }
  &.bad > .bp6-icon {
    color: var(--red);
  }
  &.bad b {
    color: var(--red);
  }
  &.run {
    border-left-color: var(--accent);
  }
`;
const PlanErrors = styled(Callout)`
  &.bp6-callout {
    margin: 10px;
    width: auto;
    border: 1px solid var(--red);
    border-radius: 0;
  }
  & ul {
    margin: 3px 0 0;
    padding-left: 18px;
  }
`;
const PiTabs = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;

  & button {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto auto;
    column-gap: 10px;
    align-items: center;
    padding: 10px 14px;
    border: 1px solid var(--line-2);
    border-radius: 6px;
    background: var(--bg-2);
    color: var(--fg-2);
    text-align: left;
    font: inherit;
    cursor: pointer;
  }
  & button .bp6-icon {
    grid-row: 1 / span 2;
    color: var(--fg-3);
  }
  & button b {
    font-size: calc(13px * var(--fs));
    color: var(--fg);
  }
  & button span {
    font-size: calc(11px * var(--fs));
    color: var(--fg-3);
    font-family: var(--mono);
  }
  & button:hover {
    border-color: var(--line-3);
  }
  & button.on {
    border-color: var(--accent);
    background: var(--accent-wash);
  }
  & button.on .bp6-icon {
    color: var(--accent);
  }
  & button.on b {
    color: var(--accent);
  }
  & {
    display: flex;
    gap: 0;
    border-bottom: 1px solid var(--line-2);
  }
  & button {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 10px 22px 11px;
    margin-bottom: -1px;
    border: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: none;
  }
  & button .bp6-icon {
    display: none;
  }
  & button b {
    font-size: calc(15px * var(--fs));
    font-weight: 600;
    color: var(--fg-2);
  }
  & button span {
    font-family: var(--sans);
    font-size: calc(12.5px * var(--fs));
    color: var(--fg-3);
    font-variant-numeric: tabular-nums;
  }
  & button:hover {
    border-color: transparent;
    background: none;
  }
  & button:hover b {
    color: var(--fg);
  }
  & button.on {
    border-color: transparent;
    border-bottom-color: var(--accent);
    background: none;
  }
  & button.on b {
    color: var(--fg);
  }
  & button.on span {
    color: var(--fg-2);
  }
  & button {
    align-items: center;
  }
  & button:hover .pi-ico {
    color: var(--fg-2);
  }
  & button.on .pi-ico {
    color: var(--accent);
  }
  & button:focus {
    outline: none;
  }
  & button:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: -3px;
  }
`;
const Env = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;
const Env2 = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;

  @media (max-width: 1300px) {
    & {
      grid-template-columns: 1fr;
    }
  }
`;
const Wx = styled.section`
  border: 1px solid var(--line-2);
  background: var(--bg-2);
`;
const WxHead = styled.header`
  display: flex;
  border-bottom: 1px solid var(--line-2);

  & > div {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 14px 22px;
    border-right: 1px solid var(--line);
  }
  & span {
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
  }
  & b {
    font-size: calc(20px * var(--fs));
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--fg);
  }
  & b.c-red {
    color: var(--red);
  }
  & h3 {
    margin: 0;
    padding: 14px 22px;
    align-self: center;
    font-size: calc(15px * var(--fs));
    font-weight: 700;
    color: var(--fg);
    border-right: 1px solid var(--line);
    min-width: 150px;
  }
  & {
    flex-wrap: wrap;
  }
`;
const WxAt = styled.small`
  margin-left: 8px;
  font-size: calc(14px * var(--fs));
  font-weight: 600;
  color: var(--fg-2);
`;
const WxPlan = styled.div`
  flex: 1;
  border-right: 0 !important;
`;
const WxInputs = styled.div`
  display: flex;
  gap: 22px;
  flex-wrap: wrap;
  margin-top: 2px;
`;
const WxChart = styled.div`
  padding: 16px 18px 12px;

  & .pi-wind-tick {
    font-size: calc(11px * var(--fs));
    font-family: var(--sans);
  }
  & .pi-wind-line {
    stroke-width: 2;
  }
`;
