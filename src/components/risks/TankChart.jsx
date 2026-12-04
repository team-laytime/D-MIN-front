import RiskContextNote from "../timeline/primitives/RiskContextNote.jsx";
import RiskContextTick from "../timeline/primitives/RiskContextTick.jsx";
import RiskContextLimT from "../timeline/primitives/RiskContextLimT.jsx";
import RiskContextLimit from "../timeline/primitives/RiskContextLimit.jsx";
import RiskContextZone from "../timeline/primitives/RiskContextZone.jsx";
import RiskContextSvg from "../timeline/primitives/RiskContextSvg.jsx";
import styled from "@emotion/styled";
import { toMin } from "../../utils/time.js";
import { axis, W } from "../../utils/views/RiskContext.js";
import Ticks from "./Ticks.jsx";
import { tanksOverSafe, TANK_SOFT_NOTE } from "../../utils/risk.js";
function TankChart({
  risk,
  sim,
  scen,
  name
}) {
  const t = sim.tanks?.find(x => x.tank === risk.tank);
  if (!t?.levels_t?.length) return null;
  const step = t.step_min ?? 60,
    s0 = toMin(t.start),
    s1 = s0 + step * (t.levels_t.length - 1);
  const H = 130,
    top = 8,
    bot = 104;
  const ax = axis(s0, s1, 34);
  const y = pct => bot - Math.max(0, Math.min(100, pct)) / 100 * (bot - top);
  const pct = t.levels_t.map(lv => lv / t.capacity_t * 100);
  const line = pct.map((p, i) => `${i ? 'L' : 'M'}${ax.x(s0 + i * step).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const r0 = toMin(risk.start),
    r1 = toMin(risk.end);
  const e = risk.evidence ?? {};
  const wi = pct.reduce((b, p, i) => {
    const tt = s0 + i * step;
    if (tt < r0 || tt > r1) return b;
    return b == null || (e.side === 'OVER' ? p > pct[b] : p < pct[b]) ? i : b;
  }, null);
  const lo = t.safe_min_t / t.capacity_t * 100,
    hi = t.safe_max_t / t.capacity_t * 100;
  const vById = Object.fromEntries(scen.vessels.map(v => [v.id, v]));
  // 관련 선박은 리스크 구간에 작업이 가장 가까운 5척만 (나머지는 '외 n척')
  const near = p => p.wf < r0 ? r0 - p.wf : p.ws > r1 ? p.ws - r1 : 0;
  const all = (risk.vessel_ids ?? []).map(vid => ({
    vid,
    p: sim.placements.find(p => p.vid === vid),
    v: vById[vid]
  })).filter(x => x.p);
  const ships = [...all].sort((x, y) => near(x.p) - near(y.p)).slice(0, 5).sort((x, y) => x.p.ws - y.p.ws);
  return <>
      <RiskContextSvg viewBox={`0 0 ${W} ${H + ships.length * 14}`} className={"rc-svg"} role="img" aria-label={`${t.tank} 재고 곡선`}>
        <RiskContextZone x={ax.x(r0)} y={top} width={Math.max(2, ax.x(r1) - ax.x(r0))} height={bot - top} className={"rc-zone"} />
        <RiskContextBand x={34} y={y(hi)} width={W - 42} height={y(lo) - y(hi)} className={"rc-band"} />
        <Ticks ax={ax} y1={top} y2={bot} />
        {[20, 80].map(p => <g key={p}><RiskContextLimit x1={34} x2={W - 8} y1={y(p)} y2={y(p)} className={"rc-limit"} /><RiskContextLimT x={2} y={y(p) + 3} className={"rc-lim-t"}>{p}%</RiskContextLimT></g>)}
        <RiskContextTick x={2} y={y(50) + 3} className={"rc-tick"}>50%</RiskContextTick>
        <RiskContextLine d={line} className={"rc-line"} />
        {wi != null && <g><RiskContextPt cx={ax.x(s0 + wi * step)} cy={y(pct[wi])} r={3.5} className={"rc-pt"} />
          <RiskContextPtT x={ax.x(s0 + wi * step) + 6} y={y(pct[wi]) + (e.side === 'OVER' ? -5 : 12)} className={"rc-pt-t"}>{pct[wi].toFixed(1)}%</RiskContextPtT></g>}
        {ships.map(({
        vid,
        p,
        v
      }, i) => <g key={vid}>
            <RiskContextInRiskContextOut x={ax.x(p.ws)} y={H + i * 14} width={Math.max(2, ax.x(p.wf) - ax.x(p.ws))} height={9} className={v?.in ? 'rc-in' : 'rc-out'} />
            <RiskContextTick x={Math.min(ax.x(p.wf) + 4, W - 120)} y={H + i * 14 + 8} className={"rc-tick"}>{name(vid)} {v?.in ? '반입' : '반출'}</RiskContextTick>
          </g>)}
      </RiskContextSvg>
      {tanksOverSafe(sim).includes(t.tank) && <RiskContextNote className={"rc-note rc-soft"}>{TANK_SOFT_NOTE}입니다. 이 묶음 재고가 계획 안전 범위({Math.round(lo)}~{Math.round(hi)}%)를 벗어나는 구간은 다른 배치로도 피할 수 없어, 벗어나는 양이 가장 적은 배치를 골랐습니다.</RiskContextNote>}
      <RiskContextNote className={"rc-note"}>빨간 점선 = 마지노선 20/80% · 옅은 띠 = 계획 안전 범위 {Math.round(lo)}~{Math.round(hi)}% · 주황 = 리스크 구간{ships.length ? ` · 아래 막대 = 관련 선박 작업(파랑 반입, 주황 반출)${all.length > ships.length ? `, 외 ${all.length - ships.length}척` : ''}` : ''}</RiskContextNote>
    </>;
}
export default TankChart;
const RiskContextBand = styled.rect`
  fill: var(--green-wash);
`;
const RiskContextLine = styled.path`
  fill: none;
  stroke: var(--fg);
  stroke-width: 1.6;
`;
const RiskContextPt = styled.circle`
  fill: var(--amber);
  stroke: var(--bg-2);
  stroke-width: 1.5;
`;
const RiskContextPtT = styled.text`
  fill: var(--amber);
  font-size: 10px;
  font-weight: 600;
`;
const RiskContextInRiskContextOut = styled.rect`
  &:where(.rc-in) {
    fill: var(--blue);
    opacity: 0.75;
  }
  &:where(.rc-out) {
    fill: var(--amber);
    opacity: 0.75;
  }
`;
