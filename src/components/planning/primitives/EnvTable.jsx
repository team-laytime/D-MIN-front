import styled from "@emotion/styled";
const EnvTable = styled.table`
  width: 100%;
  border-collapse: collapse;

  & thead th {
    height: 36px;
    padding: 0 16px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    text-align: left;
  }
  & th.r {
    text-align: right;
  }
  & td.r {
    text-align: right;
  }
  & tbody th {
    height: 42px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody td {
    height: 42px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody th {
    font-weight: 600;
    color: var(--fg);
    white-space: nowrap;
  }
  & tbody tr:last-child th {
    border-bottom: 0;
  }
  & tbody tr:last-child td {
    border-bottom: 0;
  }
  & td.num {
    font-family: var(--sans);
    font-variant-numeric: tabular-nums;
  }
`;
export default EnvTable;
