import RiskContextNote from "../timeline/primitives/RiskContextNote.jsx";
import RiskContextTick from "../timeline/primitives/RiskContextTick.jsx";
import RiskContextLimT from "../timeline/primitives/RiskContextLimT.jsx";
import RiskContextLimit from "../timeline/primitives/RiskContextLimit.jsx";
import RiskContextZone from "../timeline/primitives/RiskContextZone.jsx";
import RiskContextSvg from "../timeline/primitives/RiskContextSvg.jsx";
import styled from "@emotion/styled";
import { axis, W } from "../../utils/views/RiskContext.js";
import Ticks from "./Ticks.jsx";
import { fmt, money } from "../../utils/time.js";
import { hm } from "../../utils/views/PlanGantt.js";
function LaytimeChart({
  risk,
  sim,
  name
}) {
  const p = sim.placements.find(x => x.vid === risk.vessel_ids?.[0]);
  if (!p || p.le == null) return null;
  const eta = p.eta;
  const t0 = Math.max(Math.min(eta, p.ls ?? eta), p.etb - 30 * 60) - 60,
    t1 = Math.max(p.le, p.etu) + 4 * 60;
  const ax = axis(t0, t1, 8);
  const slack = p.le - p.hose;
  return <>
      <RiskContextSvg viewBox={`0 0 ${W} 78`} className={"rc-svg"} role="img" aria-label="정박시간">
        <Ticks ax={ax} y1={4} y2={56} />
        {eta < p.etb && <RiskContextWait x1={ax.x(eta)} x2={ax.x(p.etb)} y1={24} y2={24} className={"rc-wait"} />}
        <RiskContextBar x={ax.x(p.etb)} y={16} width={ax.x(p.etu) - ax.x(p.etb)} height={16} className={"rc-bar"} />
        <RiskContextWork x={ax.x(p.ws)} y={20} width={Math.max(1, ax.x(p.wf) - ax.x(p.ws))} height={8} className={"rc-work"} />
        {slack > 0 && <RiskContextSlack x={ax.x(p.hose)} y={12} width={ax.x(p.le) - ax.x(p.hose)} height={24} className={"rc-slack"} />}
        <RiskContextZone x={ax.x(p.le)} y={12} width={Math.max(0, W - 8 - ax.x(p.le))} height={24} className={"rc-zone"} />
        <RiskContextLimit x1={ax.x(p.le)} x2={ax.x(p.le)} y1={6} y2={42} className={"rc-limit"} />
        <RiskContextLimT x={ax.x(p.le) + 3} y={10} className={"rc-lim-t"}>허용 끝 {fmt(p.le).slice(-5)}</RiskContextLimT>
        <RiskContextHose x1={ax.x(p.hose)} x2={ax.x(p.hose)} y1={12} y2={36} className={"rc-hose"} />
        <RiskContextTick x={Math.max(8, ax.x(eta))} y={48} className={"rc-tick"}>{eta >= t0 ? `도착 ${fmt(eta).slice(-5)}` : ''}</RiskContextTick>
        <RiskContextBarT x={ax.x(p.etb) + 3} y={28} className={"rc-bar-t"}>{name(p.vid)}</RiskContextBarT>
      </RiskContextSvg>
      <RiskContextNote className={"rc-note"}>호스 분리 {fmt(p.hose)} → 허용 정박시간 끝 {fmt(p.le)}: 여유 {hm(Math.max(0, slack))}{slack <= 0 ? ' (이미 체선)' : ''} · 그 뒤(빨간 구간)부터 체선료{risk.cost_per_hour ? ` 시간당 ${money(Math.round(risk.cost_per_hour.amount * 100))}` : ''} · 점선 = 정박지 대기, 진한 막대 = 하역 작업</RiskContextNote>
    </>;
}
export default LaytimeChart;
const RiskContextWait = styled.line`
  stroke: var(--fg-3);
  stroke-width: 1.2;
  stroke-dasharray: 3 3;
`;
const RiskContextBar = styled.rect`
  fill: var(--bg-2);
  stroke: var(--fg-2);
  stroke-width: 1.2;
`;
const RiskContextWork = styled.rect`
  fill: var(--fg-2);
`;
const RiskContextSlack = styled.rect`
  fill: var(--green-wash);
  stroke: var(--green);
  stroke-width: 1;
`;
const RiskContextHose = styled.line`
  stroke: var(--fg);
  stroke-width: 1.5;
`;
const RiskContextBarT = styled.text`
  fill: var(--fg);
  font-size: 9.5px;
  font-family: var(--sans) !important;
`;
