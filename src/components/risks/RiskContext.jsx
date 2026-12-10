import GanttClose from "../timeline/primitives/GanttClose.jsx";
import RiskContextNote from "../timeline/primitives/RiskContextNote.jsx";
import Sev from "../precedents/primitives/Sev.jsx";
import styled from "@emotion/styled";
import TankChart from "./TankChart.jsx";
import WorkGapChart from "./WorkGapChart.jsx";
import LaytimeChart from "./LaytimeChart.jsx";
import { SEV, KIND, riskLabel, delayAssumption } from "../../utils/risk.js";
import { fmt, toMin } from "../../utils/time.js";
function RiskContext({
  risk,
  sim,
  scen,
  name,
  onClose
}) {
  const chart = risk.kind === 'TANK' ? <TankChart risk={risk} sim={sim} scen={scen} name={name} /> : risk.kind === 'WORK_GAP' ? <WorkGapChart risk={risk} sim={sim} scen={scen} name={name} /> : risk.kind === 'LAYTIME' ? <LaytimeChart risk={risk} sim={sim} name={name} /> : null;
  return <RiskContextElement className={"rc"}>
      <RiskContextHead className={"rc-head"}>
        <Sev className={`sev ${SEV[risk.severity].tone}`}>{SEV[risk.severity].text}</Sev>
        <b>{KIND[risk.kind] ?? risk.kind} 리스크 · {sim.label}</b>
        {onClose && <GanttClose type="button" className={"pg-close"} aria-label="닫기" onClick={onClose}>×</GanttClose>}
      </RiskContextHead>
      <RiskContextTitle className={"rc-title"}>{riskLabel(risk, name)}</RiskContextTitle>
      <RiskContextTime className={"rc-time"}>{fmt(toMin(risk.start))} ~ {fmt(toMin(risk.end))}</RiskContextTime>
      {chart ?? <RiskContextNote className={"rc-note"}>{risk.kind === 'DELAY' ? delayAssumption(risk.evidence ?? {}) : risk.title}</RiskContextNote>}
    </RiskContextElement>;
}
export default RiskContext;
const RiskContextElement = styled.section`
  margin: 0 0 10px;
  padding: 0 0 10px;
  border-bottom: 1px solid var(--line-2);
`;
const RiskContextHead = styled.header`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: calc(13px * var(--fs));

  & .pg-close {
    margin-left: auto;
    font-size: calc(15px * var(--fs));
  }
`;
const RiskContextTitle = styled.p`
  margin: 6px 0 2px;
  font-size: calc(12.5px * var(--fs));
  line-height: 1.45;
`;
const RiskContextTime = styled.p`
  margin: 0 0 6px;
  font: calc(11px * var(--fs)) var(--mono);
  color: var(--fg-3);
`;
