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
import Screen from "../common/Screen.jsx";
import DecideButton from "./DecideButton.jsx";
import ComparisonTopSide from "./primitives/ComparisonTopSide.jsx";
/** A도 아직 없는 첫 계산 화면. 계산 뒤 화면과 같은 줄을 미리 두고, AI 줄은 칸마다 「대기 중」. side: 조건 변경 요청 칸 */
function CompareLoading({
  result,
  labels,
  isScheduler,
  side
}) {
  const [slot, setSlot] = useState('A'); // 처음엔 A부터 푼다
  // 12-04 대기 중(실행기가 아직 꺼내지 않음)이면 어느 후보도 계산 중이 아니다
  const queued = result.queued;
  const computing = result.running && !queued ? 'A' : null;
  const idleText = queued ? '대기 중' : '계산 대기';
  // 후보 고르기(계산 중 · 대기)는 화면 제목 줄, 확정하기 옆에. 계산 뒤 화면과 같은 글: 「A 계산 중」 · 「B 계산 대기」
  const pick = <SegmentedControl size="small" intent="primary" value={slot} onValueChange={setSlot} options={labels.map(([id]) => ({
    value: id.slice(-1),
    label: `${id.slice(-1)} ${id.slice(-1) === computing ? '계산 중' : '계산 대기'}`
  }))} />;
  return <Screen tab="compare" title="후보 비교·확정" actions={<>{pick}{isScheduler && <DecideButton disabled />}</>}><div className={"stack"}>
      <ComparisonTop className={`cmp-top ${side ? 'with-req' : ''}`}>
        <Panel code="CAND-REPORT" title="후보 비교">
          <CandidateTable className={"dt cmp-report"}>
            <colgroup><col className={"cmp-c-label"} />{labels.map(([id]) => <col key={id} />)}</colgroup>
            <thead><tr><th />{labels.map(([id, sub]) => <th key={id}><ComparisonCol className={"cmp-col"}>{id}<ComparisonColSub className={"cmp-col-sub"}>{sub}</ComparisonColSub></ComparisonCol>{id.slice(-1) === computing ? <CandidateStatus>계산 중</CandidateStatus> : <CandidateStatus waiting>{queued ? '대기 중' : '계산 대기'}</CandidateStatus>}</th>)}</tr></thead>
            <tbody>
              {['총 예상 체선료', '최저안 대비', '체선 발생', '고정한 배'].map(row => <tr key={row}><th>{row}</th>{labels.map(([id]) => <td key={id} className={"muted"}>—</td>)}</tr>)}
              {['AI 리스크 요약', 'AI 의견'].map(row => <tr key={row}><th>{row}</th>{labels.map(([id]) => <td key={id}><CandidateStatus waiting>대기 중</CandidateStatus></td>)}</tr>)}
            </tbody>
          </CandidateTable>
        </Panel>
        {side && <ComparisonTopSide className={"cmp-top-side"}>{side}</ComparisonTopSide>}
      </ComparisonTop>
      <Panel code="BERTH PLAN" title={`배치 결과 · 후보 ${slot} · ${slot === computing ? '실시간 계산 중' : idleText}`} bodyClass="pg-body" bodyAs={GanttBody}>
        <LivePreview key={`${result.runId}-${slot}`} runId={result.runId} slot={slot} computing={slot === computing} queued={queued} waitFor={labels[labels.findIndex(([id]) => id.endsWith(slot)) - 1]?.[0]} />
      </Panel>
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div></Screen>;
}
export default CompareLoading;
