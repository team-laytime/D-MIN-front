import VesselNotesEmpty from "./primitives/VesselNotesEmpty.jsx";
import VesselNotesMeta from "./primitives/VesselNotesMeta.jsx";
import styled from "@emotion/styled";
import { historyOf } from "../../stores/workspace.js";
import Panel from "../common/Panel.jsx";
import { Icon } from "@blueprintjs/core";
/** 변경 이력: 이 선박의 입력(ETA, 고정)이 언제 누구에 의해 어떻게 바뀌었는지. */
function VesselHistory({
  scenarioId,
  vessel
}) {
  const list = [...historyOf(scenarioId, vessel.id)].reverse();
  const etaCount = list.filter(h => h.field === 'eta').length;
  return <Panel code="HISTORY" title="변경 이력">
      {list.length ? <VesselHistoryElement className={"vessel-history"}>
          {list.map(h => <li key={h.id}>
              <VesselNotesMeta className={"vessel-notes-meta tiny"}><b>{h.label}</b><span className={"faint"}>{h.who}, <span className={"num"}>{h.at}</span></span></VesselNotesMeta>
              <p className={"small"}><span className={"muted"}>{h.from}</span> <Icon icon="arrow-right" size={11} className={"faint"} /> <span className={"c-blue strong"}>{h.to}</span></p>
            </li>)}
        </VesselHistoryElement> : <VesselNotesEmpty className={"small muted vessel-notes-empty"}>바뀐 입력이 없습니다.</VesselNotesEmpty>}
    </Panel>;
}
export default VesselHistory;
const VesselHistoryElement = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    padding: 9px 12px;
    border-bottom: 1px solid var(--line);
  }
  & li:last-child {
    border-bottom: 0;
  }
  & li p {
    margin-top: 3px;
    line-height: 1.6;
    white-space: pre-wrap;
  }
`;
