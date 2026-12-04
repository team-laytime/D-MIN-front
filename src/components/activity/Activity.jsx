import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import ReportTools from "../reports/primitives/ReportTools.jsx";
import InboxPage from "../inbox/primitives/InboxPage.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useState, useMemo } from "react";
import { ws } from "../../stores/workspace.js";
import { csvCell, KINDS, KIND_TONE } from "../../utils/views/Activity.js";
import Screen from "../common/Screen.jsx";
import Stats from "../common/Stats.jsx";
import Panel from "../common/Panel.jsx";
import { InputGroup, Button, NonIdealState } from "@blueprintjs/core";
function Activity() {
  const {
    wsRev
  } = useApp();
  const [kind, setKind] = useState('전체');
  const [q, setQ] = useState('');
  const rows = useMemo(() => [...ws.log].sort((a, b) => b.ts - a.ts), [wsRev]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.filter(r => (kind === '전체' || r.kind === kind) && (!q || `${r.action} ${r.target} ${r.detail} ${r.who}`.includes(q)));
  function exportCsv() {
    const lines = [['시각', '사용자', '역할', '구분', '내용', '대상', '상세'].map(csvCell).join(',')];
    for (const r of shown) lines.push([r.at, r.who, r.roleTitle, r.kind, r.action, r.target, r.detail].map(csvCell).join(','));
    const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '활동기록.csv';
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const by = k => rows.filter(r => r.kind === k).length;
  return <Screen tab="activity" title="활동 기록" desc="모든 조작을 누가 언제 했는지 남깁니다. 기록은 추가만 되고 고칠 수 없습니다." bodyClass="inbox-page" bodyAs={InboxPage}>
      <Stats items={[{
      label: '전체 기록',
      value: rows.length
    }, {
      label: '입력 수정',
      value: by('입력'),
      tone: 'blue'
    }, {
      label: '확정·취소',
      value: by('확정'),
      tone: 'green'
    }, {
      label: '보고서·메일',
      value: by('보고서') + by('메일'),
      tone: 'accent'
    }, {
      label: '마지막 기록',
      value: <ActProse className={"act-prose"}>{rows[0]?.at ?? '-'}</ActProse>,
      sub: rows[0] ? `${rows[0].who} · ${rows[0].action}` : ''
    }]} />
      <Panel code="AUDIT-LOG" title="기록" desc={`${shown.length}건 · 최신순`} data-tour="activity-log" actions={<ReportTools className={"rpt-tools"}>
          <ActSearch size="small" leftIcon="search" placeholder="내용·대상·사용자 검색" value={q} onChange={e => setQ(e.target.value)} className={"act-search"} />
          <Button size="small" icon="export" disabled={!shown.length} onClick={exportCsv}>CSV 내보내기</Button>
        </ReportTools>}>
        <ActKinds className={"act-kinds"}>
          {KINDS.map(k => <ActKind key={k} type="button" className={`act-kind ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
              {k}{k !== '전체' && <span className={"num faint"}> {by(k)}</span>}
            </ActKind>)}
        </ActKinds>
        {shown.length === 0 ? <InboxEmpty className={"inbox-empty"} icon="history" title="기록이 없습니다" description="입력을 고치거나 후보를 확정하면 여기에 남습니다." /> : <ActTable className={"dt act-table"}>
            <thead><tr><th>시각</th><th>사용자</th><th>구분</th><th>내용</th><th>대상</th><th>상세</th></tr></thead>
            <tbody>
              {shown.map(r => <tr key={r.id}>
                  <ActTime className={"num act-time"}>{r.at}</ActTime>
                  <td><span className={"strong"}>{r.who}</span><span className={"tiny muted"}> · {r.roleTitle}</span></td>
                  <td><Chip className={`chip ${KIND_TONE[r.kind] ?? ''}`}>{r.kind}</Chip></td>
                  <td className={"strong"}>{r.action}</td>
                  <td>{r.target}</td>
                  <ActDetail className={"muted act-detail"}>{r.detail}</ActDetail>
                </tr>)}
            </tbody>
          </ActTable>}
      </Panel>
    </Screen>;
}
export default Activity;
const ActProse = styled.span`
  font-family: var(--sans);
  font-size: calc(14px * var(--fs));
`;
const ActSearch = styled(InputGroup)`
  width: 220px;
`;
const ActKinds = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
`;
const ActKind = styled.button`
  height: 24px;
  padding: 0 10px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);
  color: var(--fg-2);
  font-size: calc(12px * var(--fs));
  cursor: pointer;

  &:hover {
    border-color: var(--line-3);
    color: var(--fg);
  }
  &.on {
    border-color: var(--accent);
    background: var(--accent-wash);
    color: var(--fg);
  }
`;
const InboxEmpty = styled(NonIdealState)`
  padding: 48px 0;
`;
const ActTable = styled(DataTable)`
  & .chip {
    font-family: var(--sans);
  }
`;
const ActTime = styled.td`
  white-space: nowrap;
`;
const ActDetail = styled.td`
  max-width: 520px;
  line-height: 1.5;
`;
