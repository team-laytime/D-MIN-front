import RiskContextTick from "../timeline/primitives/RiskContextTick.jsx";
import styled from "@emotion/styled";
import { hourOf, fmt } from "../../utils/time.js";
const Ticks = ({
  ax,
  y1,
  y2
}) => {
  return ax.ticks.map(t => <g key={t}>
    <RiskContextDayRiskContextGrid x1={ax.x(t)} x2={ax.x(t)} y1={y1} y2={y2} className={hourOf(t) === 0 ? 'rc-day' : 'rc-grid'} />
    <RiskContextTick x={ax.x(t) + 2} y={y2 + 11} className={"rc-tick"}>{hourOf(t) === 0 ? fmt(t).slice(0, 5) : String(hourOf(t)).padStart(2, '0')}</RiskContextTick>
  </g>);
};
export default Ticks;
const RiskContextDayRiskContextGrid = styled.line`
  &:where(.rc-grid) {
    stroke: var(--line);
    stroke-width: 1;
  }
  &:where(.rc-day) {
    stroke: var(--line-3);
    stroke-width: 1;
  }
`;
