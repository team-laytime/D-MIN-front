import ownedStyles from "../precedents/precedents.module.css";
import { useWorkspace } from "../../stores/workspace.js";
import { useMemo } from "react";
import { decisionsFor } from "../../utils/precedentDecision.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
function DecisionHistory({
  scenarioId
}) {
  const cx = useCssClassNames([styles, styles1, ownedStyles]);
  const revision = useWorkspace();
  const reviews = useMemo(() => {
    try {
      return decisionsFor(globalThis.localStorage, scenarioId);
    } catch {
      return [];
    }
  }, [scenarioId, revision]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reviews.length) return null;
  return <details className={cx("sc-history")}>
    <summary>이 브라우저의 판단 기록 {reviews.length}건</summary>
    <ul>{reviews.map(record => <li key={record.id}>
      <b>{record.at} / v{record.planNo} / 후보 {record.selectedSlot}{record.cancelled && ' / 확정 취소'}</b>
      <p>{record.reason}</p>
      {record.reference && <p>참고 사례 {record.reference.asOf.slice(0, 10)} {record.reference.title}</p>}
    </li>)}</ul>
  </details>;
}
export default withStyles(DecisionHistory, [styles, styles1, ownedStyles]);
