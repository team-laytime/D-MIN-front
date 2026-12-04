import styled from '@emotion/styled';
const DataTable=styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: calc(12.5px * var(--fs));

  & th {
    position: sticky;
    top: 0;
    z-index: 1;
    height: 30px;
    padding: 0 10px;
    background: var(--bg-3);
    color: var(--fg-3);
    font-size: calc(11px * var(--fs));
    font-weight: 500;
    letter-spacing: 0.03em;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--line-2);
  }
  & td {
    height: 32px;
    padding: 4px 10px;
    border-bottom: 1px solid var(--line);
    color: var(--fg);
    vertical-align: middle;
  }
  & tr:last-child td {
    border-bottom: 0;
  }
  & th.r {
    text-align: right;
  }
  & td.r {
    text-align: right;
  }
  & th.c {
    text-align: center;
  }
  & td.c {
    text-align: center;
  }
  & td.num {
    font-family: var(--mono);
    font-size: calc(12px * var(--fs));
  }
  & td .num {
    font-family: var(--mono);
    font-size: calc(12px * var(--fs));
  }
  & tbody tr.click {
    cursor: pointer;
  }
  & tbody tr.click:hover td {
    background: var(--bg-4);
  }
  & tbody tr.on td {
    background: var(--accent-wash);
  }
  & tbody tr.on td:first-child {
    box-shadow: inset 2px 0 0 var(--accent);
  }
  & tr.on td {
    background: var(--accent-wash);
  }
`;
export default DataTable;
