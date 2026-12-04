import styled from "@emotion/styled";
import { useWorkspace } from "../../stores/workspace.js";
import { useMemo } from "react";
import { decisionsFor } from "../../utils/precedentDecision.js";
function DecisionHistory({
  scenarioId
}) {
  const revision = useWorkspace();
  const reviews = useMemo(() => {
    try {
      return decisionsFor(globalThis.localStorage, scenarioId);
    } catch {
      return [];
    }
  }, [scenarioId, revision]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reviews.length) return null;
  return <ScHistory className={"sc-history"}>
    <summary>이 브라우저의 판단 기록 {reviews.length}건</summary>
    <ul>{reviews.map(record => <li key={record.id}>
      <b>{record.at} / v{record.planNo} / 후보 {record.selectedSlot}{record.cancelled && ' / 확정 취소'}</b>
      <p>{record.reason}</p>
      {record.reference && <p>함께 본 유사 사례 {record.reference.asOf.slice(0, 10)} {record.reference.title}</p>}
    </li>)}</ul>
  </ScHistory>;
}
export default DecisionHistory;
const ScHistory = styled.details`
  margin-top: 8px;
  color: var(--fg-2);
  font-size: calc(11.5px * var(--fs));

  & summary {
    cursor: pointer;
  }
  & ul {
    padding-left: 18px;
  }
  & p {
    margin: 2px 0 6px;
  }
`;
