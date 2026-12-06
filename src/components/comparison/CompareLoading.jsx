import ComparisonColSub from "./primitives/ComparisonColSub.jsx";
import ComparisonCol from "./primitives/ComparisonCol.jsx";
import CandidateTable from "./primitives/CandidateTable.jsx";
import ComparisonTop from "./primitives/ComparisonTop.jsx";
import GanttBody from "../timeline/primitives/GanttBody.jsx";
import { useState } from "react";
import Panel from "../common/Panel.jsx";
import CandidateStatus from "./CandidateStatus.jsx";
import { SegmentedControl } from "@blueprintjs/core";
import LivePreview from "./LivePreview.jsx";
function CompareLoading({
  result,
  labels
}) {
  const [slot, setSlot] = useState('A'); // 처음엔 A부터 푼다
  // 12-04 대기 중(실행기가 아직 꺼내지 않음)이면 어느 후보도 계산 중이 아니다
  const queued = result.queued;
  const computing = result.running && !queued ? 'A' : null;
  const idleText = queued ? '대기 중' : '계산 대기';
  return <div className={"stack"}>
      <ComparisonTop className={"cmp-top"}>
        <Panel code="CAND-REPORT" title="후보 비교">
          <CandidateTable className={"dt cmp-report"}>
            <colgroup><col className={"cmp-c-label"} />{labels.map(([id]) => <col key={id} />)}</colgroup>
            <thead><tr><th />{labels.map(([id, sub]) => <th key={id}><ComparisonCol className={"cmp-col"}>{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonCol><CandidateStatus>{queued ? '대기 중' : '계산 중'}</CandidateStatus></th>)}</tr></thead>
            <tbody>
              {['총 예상 체선료', '최저안 대비', '체선 발생', '고정한 배', '리스크'].map(row => <tr key={row}><th>{row}</th>{labels.map(([id]) => <td key={id} className={"muted"}>—</td>)}</tr>)}
            </tbody>
          </CandidateTable>
        </Panel>
      </ComparisonTop>
      <Panel code="BERTH PLAN" title={`배치 결과 · 후보 ${slot} · ${slot === computing ? '실시간 계산 중' : idleText}`} bodyClass="pg-body" actions={<SegmentedControl size="small" value={slot} onValueChange={setSlot} options={labels.map(([id]) => ({
      value: id.slice(-1),
      label: `${id} · ${id.slice(-1) === computing ? '계산 중' : '대기'}`
    }))} />} bodyAs={GanttBody}>
        <LivePreview key={`${result.runId}-${slot}`} runId={result.runId} slot={slot} computing={slot === computing} queued={queued} waitFor={labels[labels.findIndex(([id]) => id.endsWith(slot)) - 1]?.[0]} />
      </Panel>
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div>;
}
export default CompareLoading;
