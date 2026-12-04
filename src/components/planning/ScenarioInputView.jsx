import Screen from "../common/Screen.jsx";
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
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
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
  const cx = useCssClassNames([styles]);
  return <Screen tab="input" title="계획 조건" step={1} bodyClass="plan-input plan-stack" actions={<>
        <Button intent={result.stale ? 'warning' : 'none'} icon={running ? <Spinner size={14} /> : 'refresh'} disabled={!canRecalc} onClick={() => recalc()}>
          {running ? '계산 중, 약 1분' : '다시 계산'}
        </Button>
        <Button intent="primary" endIcon="arrow-right" disabled={!result.candidates.length && !pendingIncs.length} title={pendingIncs.length ? '체크한 메일은 반영, 나머지는 반영 안 함으로 정하고 후보 비교로 갑니다' : undefined} onClick={() => {
      if (pendingIncs.length) {
        decideMails(pendingIncs.filter(i => mailPick[i.id]).map(i => i.id));
        setMailPick({});
      }
      go('compare');
    }}>후보 비교</Button>
      </>}>

      {calcState !== 'ok' && <div className={cx(`pi-calc ${calcState}`)} data-tour="recalc">
        {calcState === 'run' ? <><Spinner size={14} /><b>계산 중, 약 1분</b><span className={cx("muted")}>후보 {scen.presets.length}개를 동시에 계산합니다.</span></> : calcState === 'bad' ? <><Icon icon="error" size={14} /><b>다시 계산하지 못했습니다</b><span>{result.calcError}</span></> : calcState === 'warn' ? <><Icon icon="warning-sign" size={14} /><b>계획 조건이 바뀌었습니다</b><span>현재 후보는 바뀌기 전 조건으로 계산한 것입니다. 「다시 계산」을 눌러야 반영됩니다.</span></> : null}
        {(calcState === 'warn' || calcState === 'bad') && <Button size="small" intent="warning" icon="refresh" disabled={!canRecalc} onClick={() => recalc()}>다시 계산</Button>}
      </div>}

      <MailChanges scen={scen} pick={mailPick} setPick={setMailPick} />

      {errors.length > 0 && <Callout intent="danger" icon="error" title={`입력 오류 ${errors.length}건, 고쳐야 다시 계산할 수 있습니다`} className={cx("plan-errors")}>
          <ul>{errors.map(e => <li key={e}>{e}</li>)}</ul>
        </Callout>}

      {/* 11-25 계획 조건을 묶음별 탭으로 나눈다: 선박 / 부두(선석) / 엔진 조절값 / 기상. 탭마다 선 그림 아이콘 */}
      <div className={cx("pi-tabs")} role="tablist" aria-label="계획 조건 묶음">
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
      }].map(t => <button key={t.id} type="button" role="tab" aria-selected={piTab === t.id} className={cx(piTab === t.id ? 'on' : '')} onClick={() => setPiTab(t.id)}>
            <TabIcon kind={t.id} /><b>{t.label}</b><span>{t.meta}</span>
          </button>)}
      </div>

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
      {piTab === 'weather' && <div className={cx("env")} data-tour="env">
          <TankPlan tanks={tanks} basis={mine ? `확정 계획 v${mine.no}대로` : '기존 계획대로'} win={scen.window} safe={[pv(fieldOf('tank.safe_min_pct')), pv(fieldOf('tank.safe_max_pct'))]} inputs={<><ParamInput f={fieldOf('tank.safe_min_pct')} scen={scen} setParam={setParam} resetParam={resetParam} /><ParamInput f={fieldOf('tank.safe_max_pct')} scen={scen} setParam={setParam} resetParam={resetParam} /></>} />
          <div className={cx("env-2")}>
            <Occupied list={scen.occupied ?? []} berthById={berthById} />
            <NightPilot rule={scen.nightPilot} vessels={scen.vessels} />
          </div>
          <section className={cx("wx")}>
            <header className={cx("wx-head")}>
              <h3>풍속</h3>
              <div><span>최대 풍속</span><b className={cx(maxWind && maxWind.ms >= planWind ? 'c-red' : '')}>{maxWind ? <>{maxWind.ms.toFixed(1)} m/s <small className={cx("wx-at")}>{fmt(maxWind.t)}</small></> : '-'}</b></div>
              <div className={cx("wx-plan")}>
                <span>계획용 하역 중단 풍속</span>
                <div className={cx("wx-inputs")}>
                  {WIND_GROUPS.map(g => {
                const def = windDef[g.key][0],
                  cur = windCur[g.key][0];
                return <label key={g.key} className={cx(`pin ${cur !== def ? 'changed' : ''}`)}>
                        <span className={cx("pin-k")}>{g.label}</span>
                        <NumField value={cur} label={`${g.label} 계획용 하역 중단 풍속`} onCommit={v => v > def ? `계획용 풍속 기준은 하역 중단 기준 ${def} m/s보다 높게 잡을 수 없습니다.` : v < 5 ? '계획용 풍속 기준은 5 m/s 이상이어야 합니다.' : (setWind(g.key, v), null)} />
                        <span className={cx("pin-u")}>m/s</span>
                        {cur !== def ? <button type="button" className={cx("vt-undo")} title={`기준 ${def} m/s로`} aria-label={`${g.label} 기준값으로`} onClick={() => setWind(g.key, def)}><Icon icon="undo" size={13} /></button> : <span className={cx("pin-def")}>기준</span>}
                      </label>;
              })}
                </div>
              </div>
            </header>
            <div className={cx("wx-chart")}><WindChart wind={wind} win={scen.window} plan={planWind} stop={windDef['#3~7'][0]} groups={WIND_GROUPS.map(g => ({
            ...g,
            stop: windDef[g.key][0],
            leave: windDef[g.key][1]
          }))} /></div>
          </section>
        </div>}
    </Screen>;
}
export default withStyles(ScenarioInputView, [styles]);
