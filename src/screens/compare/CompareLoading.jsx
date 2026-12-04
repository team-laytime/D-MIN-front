import { useState } from 'react'
import { SegmentedControl } from '@blueprintjs/core'
import { Panel } from '../../ui/kit.jsx'
import CandidateStatus from './CandidateStatus.jsx'
import LivePreview from '../LivePreview.jsx'

export default function CompareLoading({ result, labels }) {
  const [slot, setSlot] = useState('A') // 처음엔 A부터 푼다
  const computing = result.running ? 'A' : null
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
      <Panel code="BERTH PLAN" title={`배치 결과 · 후보 ${slot} · ${slot === computing ? '실시간 계산 중' : '계산 대기'}`} bodyClass="pg-body"
        actions={<SegmentedControl size="small" value={slot} onValueChange={setSlot}
          options={labels.map(([id]) => ({ value: id.slice(-1), label: `${id} · ${id.slice(-1) === computing ? '계산 중' : '대기'}` }))} />}>
        <LivePreview key={`${result.runId}-${slot}`} runId={result.runId} slot={slot} computing={slot === computing}
          waitFor={labels[labels.findIndex(([id]) => id.endsWith(slot)) - 1]?.[0]} />
      </Panel>
      <Panel code="PLAN-DECIDE" title="이 안으로 확정" />
    </div>
  )
}
