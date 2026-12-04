import RiskContextNote from "../timeline/primitives/RiskContextNote.jsx";
import RiskContextSvg from "../timeline/primitives/RiskContextSvg.jsx";
import styled from "@emotion/styled";
import { axis, W } from "../../utils/views/RiskContext.js";
import Ticks from "./Ticks.jsx";
import { money } from "../../utils/time.js";
function WorkGapChart({
  risk,
  sim,
  scen,
  name
}) {
  const e = risk.evidence ?? {};
  const ids = risk.vessel_ids ?? [];
  // 줄 선 배: 계획한 배는 엔진 배치, 기준 시각에 작업 중인 배는 선석 점유(occupied)
  const occ = (scen.occupied ?? []).filter(o => o.bid === risk.berth);
  const ships = ids.map(vid => {
    const p = sim.placements.find(x => x.vid === vid);
    if (p) return {
      vid,
      etb: p.etb,
      etu: p.etu,
      working: false
    };
    const o = occ[0]; // 작업 중인 배는 줄 맨 앞 한 척뿐 (선석 점유 기록엔 선박 ID가 없다)
    return o ? {
      vid,
      etb: o.etb,
      etu: o.etu,
      working: true
    } : null;
  });
  if (ships.some(s => !s)) return null;
  const sw = (e.switching_h ?? 0) * 60;
  const gaps = (e.gaps_h ?? []).map(g => g * 60);
  const LATE = 60; // 첫 배가 1시간 늦으면: 사이 여유만큼 흡수하고 남는 만큼 다음 배가 밀린다
  const shifts = [LATE];
  gaps.forEach((g, i) => shifts.push(Math.max(0, shifts[i] - g)));
  const t0 = ships[0].etb - 60,
    t1 = ships.at(-1).etu + LATE + 60;
  const ax = axis(t0, t1, 64);
  const row = (y, label, late) => <g>
      <RiskContextRowT x={2} y={y + 13} className={"rc-row-t"}>{label}</RiskContextRowT>
      {ships.map((s, i) => {
      const d = late ? shifts[i] : 0;
      return <g key={s.vid}>
            <RiskContextBarRiskContextPushed x={ax.x(s.etb + d)} y={y + 2} width={Math.max(2, ax.x(s.etu + d) - ax.x(s.etb + d) - 1)} height={16} className={`rc-bar ${d > 0 && i > 0 ? 'rc-pushed' : ''}`} />
            {i < ships.length - 1 && <RiskContextSw x={ax.x(s.etu + d)} y={y + 6} width={Math.max(1, ax.x(s.etu + d + sw) - ax.x(s.etu + d))} height={8} className={"rc-sw"} />}
          </g>;
    })}
    </g>;
  const pushed = shifts.slice(1).filter(d => d > 0).length;
  return <>
      <RiskContextSvg viewBox={`0 0 ${W} 92`} className={"rc-svg"} role="img" aria-label="연속 접안">
        <Ticks ax={ax} y1={4} y2={70} />
        {row(8, '계획', false)}
        {row(38, '첫 배 1h 늦으면', true)}
      </RiskContextSvg>
      <RiskContextNote className={"rc-note"}>{ships.map(s => `${name(s.vid)}${s.working ? '(작업 중)' : ''}`).join(' → ')} · 부두 전환({e.switching_h}h, 회색)만 하고 바로 이어 댐 · 첫 배가 1시간 늦으면 뒤 {pushed}척이 밀림{risk.cost_per_hour ? ` · 밀리면 체선료 시간당 ${money(Math.round(risk.cost_per_hour.amount * 100))}` : ''}</RiskContextNote>
    </>;
}
export default WorkGapChart;
const RiskContextRowT = styled.text`
  fill: var(--fg-2);
  font-size: 9.5px;
  font-family: var(--sans) !important;
`;
const RiskContextBarRiskContextPushed = styled.rect`
  fill: var(--bg-2);
  stroke: var(--fg-2);
  stroke-width: 1.2;

  &:where(.rc-pushed) {
    stroke: var(--red);
    stroke-dasharray: 4 2;
  }
`;
const RiskContextSw = styled.rect`
  fill: var(--line-3);
`;
