import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import { useState } from "react";
import { PAGE } from "../../utils/views/ClaimDashboard.js";
import { Button } from "@blueprintjs/core";
function PagedTable({
  head,
  rows,
  empty,
  className = ''
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, at * PAGE + PAGE);
  return <>
      <ClaimBoardClaimFixed className={`dt dm-board dm-fixed ${className}`}>
        <thead><tr>{head.map(([h, r]) => <th key={h} className={r ? 'r' : ''}>{h}</th>)}</tr></thead>
        <tbody>
          {shown.map(row => row)}
          {Array.from({
          length: PAGE - shown.length
        }, (_, i) => <ClaimPadRow key={`pad${i}`} className={"dm-pad-row"} aria-hidden><td colSpan={head.length}>{!rows.length && i === 0 ? <span className={"faint"}>{empty}</span> : ''}</td></ClaimPadRow>)}
        </tbody>
      </ClaimBoardClaimFixed>
      <ClaimPager className={"dm-pager"}>
        <span className={"faint tiny"}>{rows.length ? `${at * PAGE + 1}–${at * PAGE + shown.length} / ${rows.length}건` : '0건'}</span>
        <Button size="small" variant="minimal" icon="chevron-left" aria-label="이전 쪽" disabled={at === 0} onClick={() => setPage(at - 1)} />
        <span className={"tiny num"}>{at + 1} / {pages}</span>
        <Button size="small" variant="minimal" icon="chevron-right" aria-label="다음 쪽" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} />
      </ClaimPager>
    </>;
}
export default PagedTable;
const ClaimBoardClaimFixed = styled(DataTable)`
  & td {
    white-space: nowrap;
  }
  & th {
    white-space: nowrap;
  }
  & tr.click {
    cursor: pointer;
  }
  & tr.click:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  & {
    table-layout: fixed;
    width: 100%;
  }
  & tbody tr {
    height: 37px;
  }
  & td {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & th:not(:first-child) {
    width: 30%;
  }
  & td:not(:first-child) {
    width: 30%;
  }
  & th:nth-child(2) {
    width: 80px;
  }
  & td:nth-child(2) {
    width: 80px;
  }
  &.dm-tall tbody tr {
    height: 48px;
  }
  &.dm-tall th {
    width: auto;
  }
  &.dm-tall td {
    width: auto;
  }
  &.dm-tall th:first-child {
    width: 22%;
  }
  &.dm-tall th:nth-child(2) {
    width: 20%;
  }
`;
const ClaimPadRow = styled.tr`
  & td {
    border-bottom-color: transparent;
  }
`;
const ClaimPager = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  padding: 4px 8px;
  border-top: 1px solid var(--line);
  min-height: 34px;

  & > .faint {
    margin-right: auto;
  }
`;
