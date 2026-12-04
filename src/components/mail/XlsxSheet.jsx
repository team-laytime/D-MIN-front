import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import { useMemo, useState } from "react";
import { scheduleSheets } from "../../utils/mailGroups.js";
import { buildXlsx } from "../../utils/xlsx.js";
import { logActivity } from "../../stores/workspace.js";
import { Button } from "@blueprintjs/core";
// 전체확정일정.xlsx 미리보기: 엑셀처럼 시트 탭 + 표
function XlsxSheet({
  file,
  plan
}) {
  const sheets = useMemo(() => scheduleSheets(plan), [plan]);
  const [i, setI] = useState(0);
  const s = sheets[Math.min(i, sheets.length - 1)];
  const download = () => {
    const url = URL.createObjectURL(buildXlsx(sheets));
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logActivity('메일', '첨부 내려받기', file.name);
  };
  return <MailXlsx className={"ml-xlsx"}>
      <MailXlsxBar className={"ml-xlsx-bar"}><span className={"tiny muted"}>전 부두 상세 일정, 시트 {sheets.length}장 (전체, 부두별, 안내)</span><Button size="small" icon="download" onClick={download}>내려받기 (.xlsx)</Button></MailXlsxBar>
      <MailXlsxGrid className={"ml-xlsx-grid"}>
        <MailSheet className={"dt ml-sheet"}>
          <thead><tr><th className={"c faint"}></th>{s.rows[0].map((h, c) => <th key={c}>{h}</th>)}</tr></thead>
          <tbody>{s.rows.slice(1).map((r, ri) => <tr key={ri}><td className={"c num faint"}>{ri + 2}</td>{r.map((v, c) => <td key={c} className={typeof v === 'number' ? 'num r' : ''}>{typeof v === 'number' ? v.toLocaleString() : v}</td>)}</tr>)}</tbody>
        </MailSheet>
      </MailXlsxGrid>
      <MailXlsxTabs className={"ml-xlsx-tabs"}>{sheets.map((x, k) => <button type="button" key={x.name} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{x.name}</button>)}</MailXlsxTabs>
    </MailXlsx>;
}

/** 첨부 파일 단추들. 누르면 onOpen(file) */
export default XlsxSheet;
const MailXlsx = styled.div`
  display: grid;
  gap: 6px;
`;
const MailXlsxBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;
const MailXlsxGrid = styled.div`
  overflow: auto;
  max-height: 52vh;
  border: 1px solid var(--line-2);
`;
const MailSheet = styled(DataTable)`
  & td {
    white-space: nowrap;
  }
  & th {
    white-space: nowrap;
  }
`;
const MailXlsxTabs = styled.div`
  display: flex;
  gap: 2px;
  border-top: 1px solid var(--line-2);

  & button {
    height: 26px;
    padding: 0 12px;
    border: 1px solid var(--line-2);
    border-top: 0;
    background: var(--bg-3);
    color: var(--fg-2);
    font-size: calc(12px * var(--fs));
    cursor: pointer;
  }
  & button.on {
    background: var(--bg-1);
    color: var(--accent);
    font-weight: 600;
    box-shadow: inset 0 2px 0 var(--accent);
  }
  & button.on {
    box-shadow: none;
    color: var(--fg);
  }
`;
