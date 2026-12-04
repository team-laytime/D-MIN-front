import { useApp } from "../../stores/AppProvider.jsx";
import { useState, useMemo } from "react";
import { activePlan } from "../../stores/workspace.js";
import Screen from "../common/Screen.jsx";
import { Callout } from "@blueprintjs/core";
import StackSkeleton from "../skeleton/StackSkeleton.jsx";
import { berthsText, WIND_LIMIT } from "../../utils/views/ScenarioInput.js";
import { getIn, PARAM_FIELDS, WIND_GROUPS, TANK_RULE, SHIFT_DEFAULT, SHIFT_MAX_H } from "../../utils/scenDiff.js";
import { fromInput } from "../../utils/time.js";
import { vesselIdOf } from "../../utils/dataset.js";
import ScenarioInputView from "./ScenarioInputView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
function ScenarioInput() {
  const {
    scenInput: scen,
    editScen,
    version,
    result,
    recalc,
    go,
    pendingIncs,
    decideMails,
    current
  } = useApp();
  // 11-26 받은 메일 조건 변경 체크(반영할 것). 상단 「후보 비교」를 누를 때 한꺼번에 결정한다
  const [mailPick, setMailPick] = useState({});
  const [query, setQuery] = useState('');
  const [etaDesc, setEtaDesc] = useState(false);
  const [piTab, setPiTab] = useState('vessel');

  // 11-26 탱크 재고 흐름: 확정 전에는 실제 기록(= 이전 확정 계획), 이 기준 시각에서 확정한 뒤에는 확정 계획의 작업 시각대로
  const confirmed = current ? activePlan() : null;
  // 12-02 서버가 이 입력의 탱크를 확정 계획 기준으로 줬으면(tanksBasis CONFIRMED) 그 확정이다
  const mine = confirmed && scen && (confirmed.scenName === scen.name || scen.tanksBasis?.basis === 'CONFIRMED' && scen.tanksBasis.planNo === confirmed.no) ? confirmed : null;
  const tanks = useMemo(() => {
    if (!scen) return [];
    // 12-02 탱크 재고 흐름은 서버가 준다: 확정 전에는 실제 기록, 이 입력의 확정이 적용 중이면 확정 계획 작업 시각(tanksBasis CONFIRMED)
    return scen.tanks ?? [];
  }, [scen, mine]);
  const berthById = useMemo(() => Object.fromEntries((scen?.berths ?? []).map(b => [b.id, b])), [scen?.berths]);
  const vessels = useMemo(() => {
    if (!scen) return [];
    const q = query.trim().toLowerCase();
    const list = q ? scen.vessels.filter(v => [v.callSign, v.name, v.cargo, v.product, v.cls, v.dir].some(s => String(s ?? '').toLowerCase().includes(q))) : [...scen.vessels];
    return list.sort((a, b) => ((a.eta ?? Infinity) - (b.eta ?? Infinity)) * (etaDesc ? -1 : 1));
  }, [scen, query, etaDesc]);
  if (!scen) {
    return <Screen tab="input" title="계획 조건" step={1} bodyClass="plan-input plan-stack">
        {result.error && !result.loading ? <Callout intent="danger" icon="error" title="데이터셋을 불러오지 못했습니다">{result.error}</Callout> : <StackSkeleton panels={[['선박', 12, 7]]} />}
      </Screen>;
  }

  // ── 검증 ─────────────────────────────────────────────────────────
  const errors = [];
  for (const v of scen.vessels) {
    if (v.eta == null) errors.push(`${v.name}: ETA가 비어 있습니다`);
    // 첫 계산 전에는 서버에 하역 속도가 아직 없다(계산이 끝나면 채워짐)
    if (scen.ratesReady !== false && !v.compat.length) errors.push(`${v.name}: 갈 수 있는 부두가 없습니다`);
  }
  scen.blocks.forEach((b, i) => {
    if (!(b.end > b.start)) errors.push(`사용 불가 ${i + 1}번(${berthsText(b, berthById)}): 종료가 시작보다 늦어야 합니다`);
  });
  const pv = f => getIn(scen.params, f.path) ?? f.def;
  const fieldOf = path => PARAM_FIELDS.find(f => f.path.join('.') === path);
  // 계획용 풍속 기준: 엔진은 thresholds_ms를 통째로 바꾸므로 두 그룹을 함께 보낸다
  const windDef = scen.windDefault ?? {
    '#1~2·GAS': [18, 20],
    '#3~7': [WIND_LIMIT, 21]
  };
  const windCur = scen.params.weather?.thresholds_ms ?? windDef;
  const setWind = (key, v) => {
    const def = windDef[key][0];
    if (!Number.isFinite(v) || v < 5 || v > def || v === windCur[key][0]) return;
    editScen(d => {
      const next = {
        ...structuredClone(windDef),
        ...structuredClone(d.params.weather?.thresholds_ms ?? {})
      };
      next[key] = [v, next[key][1]];
      const same = WIND_GROUPS.every(g => next[g.key][0] === windDef[g.key][0]);
      if (same) {
        if (d.params.weather) {
          delete d.params.weather.thresholds_ms;
          if (!Object.keys(d.params.weather).length) delete d.params.weather;
        }
        return;
      }
      ;
      (d.params.weather ??= {}).thresholds_ms = next;
    });
  };
  const planWind = windCur['#3~7'][0];
  if (pv(PARAM_FIELDS[0]) >= pv(PARAM_FIELDS[1])) errors.push('안전재고 하한이 상한보다 작아야 합니다');
  if (pv(PARAM_FIELDS[0]) < TANK_RULE.min || pv(PARAM_FIELDS[1]) > TANK_RULE.max) errors.push(`안전재고는 ${TANK_RULE.min}% 미만, ${TANK_RULE.max}% 초과로 정할 수 없습니다`);

  // ── 편집 ─────────────────────────────────────────────────────────
  const setEta = (vid, value) => {
    const t = fromInput(value);
    const cur = scen.vessels.find(v => v.id === vid);
    if (t === null || t === cur.eta) return;
    editScen(d => {
      d.vessels.find(v => v.id === vid).eta = t;
    });
  };
  const setParam = (f, value) => {
    if (!Number.isFinite(value) || value < f.min || value > f.max || value === getIn(scen.params, f.path)) return;
    editScen(d => {
      const [g, k] = f.path;
      (d.params[g] ??= {})[k] = value;
    });
  };
  // 11-26 부두 그룹별 Switching · Direction (idx 0 · 1). 기본값과 같아지면 계획 조건에서 뺀다
  const shiftDef = {
    ...SHIFT_DEFAULT,
    ...(scen.shiftDefault ?? {})
  };
  const shiftOf = g => scen.params.shifting?.hours?.[g] ?? shiftDef[g] ?? [0, 0];
  const setShift = (g, idx, v) => {
    const def = shiftDef[g] ?? [0, 0];
    if (v < def[idx]) return `기본값 ${def[idx]}h 미만으로는 설정할 수 없습니다.`;
    if (v > SHIFT_MAX_H) return `${SHIFT_MAX_H}h 이하로 입력해 주세요.`;
    // 엔진은 shifting.hours를 통째로 바꾼다(그룹 하나만 보내면 나머지 그룹이 없어 계산이 실패) → 항상 표 전체를 보낸다
    editScen(d => {
      const hrs = {
        ...structuredClone(shiftDef),
        ...structuredClone(d.params.shifting?.hours ?? {})
      };
      hrs[g] = [...hrs[g]];
      hrs[g][idx] = v;
      const same = Object.keys(shiftDef).every(k => hrs[k][0] === shiftDef[k][0] && hrs[k][1] === shiftDef[k][1]);
      if (same) {
        if (d.params.shifting) {
          delete d.params.shifting.hours;
          if (!Object.keys(d.params.shifting).length) delete d.params.shifting;
        }
      } else (d.params.shifting ??= {}).hours = hrs;
    });
    return null;
  };
  const resetParam = f => editScen(d => {
    const [g, k] = f.path;
    if (!d.params[g]) return;
    delete d.params[g][k];
    if (!Object.keys(d.params[g]).length) delete d.params[g];
  });
  const addBlock = bid => editScen(d => {
    const start = Math.max(0, d.window.start);
    d.blocks.push({
      id: `blk-${Date.now()}`,
      berths: [bid ?? d.berths[0].id],
      start,
      end: start + 6 * 60,
      kind: 'CONSTRUCTION',
      source: '스케줄러 입력'
    });
  });
  const editBlock = (i, fn) => editScen(d => fn(d.blocks[i]));
  const removeBlock = i => editScen(d => {
    d.blocks.splice(i, 1);
  });
  const setBlockTime = (i, field, value) => {
    const t = fromInput(value);
    if (t !== null && t !== scen.blocks[i][field]) editBlock(i, b => {
      b[field] = t;
    });
  };
  const blocksOf = bid => scen.blocks.filter(b => !b.berths || b.berths.includes(bid));

  // 부두를 부두(pier)별로 묶는다
  const piers = [];
  for (const b of scen.berths) {
    const g = piers.at(-1);
    if (g && g.pier === b.pier) g.list.push(b);else piers.push({
      pier: b.pier,
      name: b.pierName,
      list: [b]
    });
  }

  // 기상: 계획 기간 안 관측(부이) 풍속
  const wind = scen.wind.filter(w => w.t >= scen.window.start && w.t <= scen.window.end);
  const maxWind = wind.reduce((m, w) => w.ms > (m?.ms ?? -1) ? w : m, null);
  const canRecalc = result.stale && !result.running && errors.length === 0;
  const best = result.candidates[0];
  // 계약 칸 중 데이터에 비어 있으면 화면 모델이 기본값으로 채우는 것(NOR 뒤 개시, 기상 공제)은 원본 요청에서 본다
  const rawById = Object.fromEntries((scen.request?.vessels ?? []).map(x => [vesselIdOf(x), x]));
  const rawOf = v => rawById[v.id];
  // 11-26 기준 시각을 새로 열 때의 첫 후보 계산(result.boot)은 뒤에서 도는 것이라 여기서는 계산 중이라고 알리지 않는다
  const running = result.running && !result.boot;
  const calcState = running ? 'run' : result.calcError ? 'bad' : result.stale ? 'warn' : 'ok';
  return <ScenarioInputView addBlock={addBlock} berthById={berthById} blocksOf={blocksOf} calcState={calcState} canRecalc={canRecalc} decideMails={decideMails} editBlock={editBlock} errors={errors} etaDesc={etaDesc} fieldOf={fieldOf} go={go} mailPick={mailPick} maxWind={maxWind} mine={mine} pendingIncs={pendingIncs} piTab={piTab} piers={piers} planWind={planWind} pv={pv} query={query} rawOf={rawOf} recalc={recalc} removeBlock={removeBlock} resetParam={resetParam} result={result} running={running} scen={scen} setBlockTime={setBlockTime} setEta={setEta} setEtaDesc={setEtaDesc} setMailPick={setMailPick} setParam={setParam} setPiTab={setPiTab} setQuery={setQuery} setShift={setShift} setWind={setWind} shiftDef={shiftDef} shiftOf={shiftOf} tanks={tanks} vessels={vessels} wind={wind} windCur={windCur} windDef={windDef} />;
}
export default withStyles(ScenarioInput, [styles]);
