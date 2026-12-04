import { Panel } from '../../ui/kit.jsx'
import CandidateStatus from './CandidateStatus.jsx'

export default function CompareLoading({ labels }) {
  return (
    <div className="stack">
      <div className="cmp-top">
        <Panel code="CAND-REPORT" title="후보 비교">
          <table className="dt cmp-report">
            <colgroup><col className="cmp-c-label" />{labels.map(([id]) => <col key={id} />)}</colgroup>
            <thead><tr><th />{labels.map(([id, sub]) => <th key={id}><span className="cmp-col">{id}<span className="cmp-col-sub">{sub}</span></span><CandidateStatus>계산 중</CandidateStatus></th>)}</tr></thead>
            <tbody>
              {['총 예상 체선료', '최저안 대비', '체선 발생', '고정한 배', '리스크'].map((row) => (
                <tr key={row}><th>{row}</th>{labels.map(([id]) => <td key={id} className="muted">—</td>)}</tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
      <Panel code="BERTH PLAN" title="배치 결과" />
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div>
  )
}
