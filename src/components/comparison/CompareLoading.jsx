import ownedStyles1 from "../timeline/gantt.module.css";
import ownedStyles from "./comparison.module.css";
import { useState } from "react";
import Panel from "../common/Panel.jsx";
import CandidateStatus from "./CandidateStatus.jsx";
import { SegmentedControl } from "@blueprintjs/core";
import LivePreview from "./LivePreview.jsx";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function CompareLoading({
  result,
  labels
}) {
  const cx = useCssClassNames([ownedStyles, ownedStyles1]);
  const [slot, setSlot] = useState('A'); // 처음엔 A부터 푼다
  const computing = result.running ? 'A' : null;
  return <div className={cx("stack")}>
      <div className={cx("cmp-top")}>
        <Panel code="CAND-REPORT" title="후보 비교">
          <table className={cx("dt cmp-report")}>
            <colgroup><col className={cx("cmp-c-label")} />{labels.map(([id]) => <col key={id} />)}</colgroup>
            <thead><tr><th />{labels.map(([id, sub]) => <th key={id}><span className={cx("cmp-col")}>{id}<span className={cx("cmp-col-sub")}>{sub}</span></span><CandidateStatus>계산 중</CandidateStatus></th>)}</tr></thead>
            <tbody>
              {['총 예상 체선료', '최저안 대비', '체선 발생', '고정한 배', '리스크'].map(row => <tr key={row}><th>{row}</th>{labels.map(([id]) => <td key={id} className={cx("muted")}>—</td>)}</tr>)}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel code="BERTH PLAN" title={`배치 결과 · 후보 ${slot} · ${slot === computing ? '실시간 계산 중' : '계산 대기'}`} bodyClass="pg-body" actions={<SegmentedControl size="small" value={slot} onValueChange={setSlot} options={labels.map(([id]) => ({
      value: id.slice(-1),
      label: `${id} · ${id.slice(-1) === computing ? '계산 중' : '대기'}`
    }))} />}>
        <LivePreview key={`${result.runId}-${slot}`} runId={result.runId} slot={slot} computing={slot === computing} waitFor={labels[labels.findIndex(([id]) => id.endsWith(slot)) - 1]?.[0]} />
      </Panel>
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div>;
}
export default withStyles(CompareLoading, [ownedStyles, ownedStyles1]);
